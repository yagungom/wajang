// 카메라 + 몸 인식. 사람마다 관절 33개(0~1 비율)를 계속 넘겨줌
// 개인정보: 카메라 영상은 이 기기의 메모리 안에서만 처리되고, 저장·전송되지 않습니다.

const abs = (p) => new URL(p, document.baseURI).href;
const CFG = {
  bundleUrl: abs('vendor/mediapipe/vision_bundle.mjs'),
  wasmBase: abs('vendor/mediapipe/wasm'),
  model: abs('models/pose_landmarker_lite.task'),
  maxPeople: 4,
  masks: true,
};
const FW = 640, FH = 360; // 인식에 보내는 프레임 크기 (16:9)

export class Camera {
  constructor({ onStatus } = {}) {
    this.onStatus = onStatus || (() => {});
    this.video = document.createElement('video');
    this.video.muted = true; this.video.playsInline = true; this.video.setAttribute('playsinline', '');
    this.people = [];       // 최근 결과: Float32Array(99) 목록
    this.peopleAt = 0;      // 결과가 들어온 시각
    this.fps = 0;
    this.mask = null;       // 사람 모양 (이걸로 오려서 하늘 배경 위에 세움)
    this.wantMask = localStorage.getItem('wajang.cut') !== '0';
    this.maskOff = false;   // 기기가 느려서 스스로 끈 상태
    this.slowN = 0;
    this.on = false; this.ready = false;
    this.facing = localStorage.getItem('wajang.facing') || 'user';
    const q = new URLSearchParams(location.search);
    this.fake = q.has('fake') ? Math.min(4, Math.max(1, +q.get('fake') || 1)) : 0; // 시험용: 가짜 사람 수
    this.fakePose = null;   // 가짜 사람의 손을 어디로 움직일지 (game.js)
  }

  get mirror() { return this.facing === 'user'; }
  get aspect() { return this.fake ? 16 / 9 : (this.video.videoWidth / this.video.videoHeight) || 16 / 9; }

  async start() {
    if (this.on) return;
    this.on = true;
    if (this.fake) { this.ready = true; this._fakeLoop(); return; }
    this.onStatus('카메라 켜는 중…');
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera'), { name: 'NotFoundError' });
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: this.facing, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
    });
    this.video.srcObject = this.stream;
    await this.video.play().catch(() => {});
    if (!this.worker) await this._initWorker();
    this.ready = true;
    this.onStatus('');
    this._loop();
  }

  _initWorker() {
    return new Promise((resolve, reject) => {
      // 보통(classic) 워커: MediaPipe 가 안에서 importScripts 를 써서 module 워커에서는 안 돌아요
      this.worker = new Worker(new URL('./pose-worker.js', import.meta.url));
      this.busy = false;
      this.worker.onmessage = (e) => {
        const m = e.data;
        if (m.type === 'progress') this.onStatus(m.msg);
        else if (m.type === 'ready') resolve();
        else if (m.type === 'error') { this.worker.terminate(); this.worker = null; reject(new Error(m.message)); }
        else if (m.type === 'result') {
          this.busy = false;
          const now = performance.now();
          if (this.peopleAt) this.fps = this.fps * 0.85 + (1000 / Math.max(1, now - this.peopleAt)) * 0.15;
          this.people = m.people; this.peopleAt = now;
          if (m.mask) { this.mask?.close?.(); this.mask = m.mask; this.maskAt = now; }
          this._checkSpeed();
        }
      };
      this.worker.onerror = (e) => reject(e);
      this.worker.postMessage({ type: 'init', cfg: { ...CFG, masks: this.wantMask } });
    });
  }

  async _loop() {
    if (!this.on) return;
    const v = this.video;
    if (!this.busy && this.worker && v.readyState >= 2 && v.videoWidth) {
      this.busy = true;
      try {
        const bitmap = await createImageBitmap(v, { resizeWidth: FW, resizeHeight: Math.round(FW / this.aspect), resizeQuality: 'low' });
        this.worker.postMessage({ type: 'frame', bitmap, t: performance.now() }, [bitmap]);
      } catch { this.busy = false; }
    }
    if (this.on) (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(() => this._loop()) : setTimeout(() => this._loop(), 30));
  }

  stop() {
    this.on = false; this.ready = false;
    clearInterval(this._fakeTimer);
    if (this.stream) { this.stream.getTracks().forEach((t) => t.stop()); this.stream = null; }
    this.video.srcObject = null;
    this.people = []; this.mask?.close?.(); this.mask = null;
  }

  async flip() {
    this.facing = this.facing === 'user' ? 'environment' : 'user';
    localStorage.setItem('wajang.facing', this.facing);
    if (this.on && !this.fake) { this.stop(); await this.start(); }
  }

  // 인식이 초당 9번도 안 되면 사람 오리기를 끄고 카메라 화면을 그대로 비침
  _checkSpeed() {
    if (!this.wantMask || this.maskOff) return;
    this.slowN = this.fps > 0 && this.fps < 9 ? this.slowN + 1 : 0;
    if (this.slowN > 40) { this.maskOff = true; this.worker?.postMessage({ type: 'masks', on: false }); }
  }

  get cutting() { return this.wantMask && !this.maskOff && this.mask && performance.now() - this.maskAt < 1500; }

  setCut(on) {
    this.wantMask = on; this.maskOff = false; this.slowN = 0;
    localStorage.setItem('wajang.cut', on ? '1' : '0');
    this.worker?.postMessage({ type: 'masks', on });
  }

  // 시험용(?fake=사람 수): 카메라 없이 가짜 사람이 블록을 들어 쌓음
  _fakeLoop() {
    const n = this.fake, cur = Array.from({ length: n }, () => null);
    const tick = this.fakeTick = () => {
      const t = performance.now() / 1000;
      this.people = cur.map((_, i) => {
        const cx = (i + 0.5) / n, want = this.fakePose?.(i) || {};
        const lean = (want.lean || 0) * 0.05;
        const rest = { lx: cx + 0.07, ly: 0.75, rx: cx - 0.07, ry: 0.75 };
        const g = { lx: want.lx ?? rest.lx, ly: want.ly ?? rest.ly, rx: want.rx ?? rest.rx, ry: want.ry ?? rest.ry };
        const c = (cur[i] ||= rest);
        for (const k in g) { const s = want.fast ? 0.7 : 0.16; c[k] += (g[k] - c[k]) * s; }
        const a = new Float32Array(99);
        const set = (j, x, y) => { a[j * 3] = x; a[j * 3 + 1] = y; a[j * 3 + 2] = 0.99; };
        const bob = Math.sin(t * 2 + i) * 0.004;
        set(0, cx + lean * 1.4, 0.3 + bob); set(11, cx + 0.045 + lean, 0.45 + bob); set(12, cx - 0.045 + lean, 0.45 + bob);
        set(23, cx + 0.035, 0.78); set(24, cx - 0.035, 0.78);
        set(13, (c.lx + cx + 0.045) / 2 + 0.02, (c.ly + 0.5) / 2 + 0.03); set(14, (c.rx + cx - 0.045) / 2 - 0.02, (c.ry + 0.5) / 2 + 0.03);
        for (const j of [15, 17, 19]) set(j, c.lx, c.ly);
        for (const j of [16, 18, 20]) set(j, c.rx, c.ry);
        return a;
      });
      this.peopleAt = performance.now(); this.fps = 30;
    };
    this._fakeTimer = setInterval(tick, 33);
  }
}
