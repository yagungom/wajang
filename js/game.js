// 와장창! 블록 탑 — 놀이 흐름·탑·손·그리기
//  쌓기: 차례인 사람 앞으로 탑이 오고, 블록이 낙하산을 타고 내려와요. 손으로 받아 탑 위로 옮겨 가만히 있으면 툭!
//  흔들흔들: 삐뚤게 쌓일수록 탑이 흔들림 → 다 같이 몸을 반대쪽으로 기울여(폰은 기우는 쪽을 눌러) 잡기
//  와장창: 목표(구름·비행기·달)에 닿으면 다 같이 팔을 휘둘러(폰은 두드려) 무너뜨림 — smash.js 물리
//  길이 단위 u = 블록 하나 높이쯤. 탑의 자리·크기는 모두 u 로 적고 그릴 때 픽셀로 바꿈
import { sfx } from './audio.js';
import { speech } from './speech.js';
import { ART } from './sprites.js';
import { nextBlock, roofBlock, drawBlock, rr, INK } from './blocks.js';
import { drawSky, drawGoal } from './sky.js';
import { Smash } from './smash.js';

export const SEATS = [{ c: '#ff6b5a', n: '빨강' }, { c: '#3a9ef5', n: '파랑' }, { c: '#ffbf2e', n: '노랑' }, { c: '#43c46f', n: '초록' }];
export const GOALS = { cloud: { n: 8, name: '구름' }, plane: { n: 14, name: '비행기' }, moon: { n: 20, name: '달' } };
const RULES = {
  cart: 1.5,             // 수레 높이(u)
  perfect: 0.11,         // 블록 폭의 이만큼 안쪽이면 '딱!'
  fall: 0.62,            // 두 블록 반폭 합의 이만큼 넘게 벗어나면 미끄러짐
  dwell: 0.5, dwellKid: 0.3, // 탑 위에서 가만히 있는 시간(초) → 놓기
  smashSec: 14,          // 와장창 시간
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);
const damp = (v, to, k, dt) => v + (to - v) * (1 - Math.exp(-k * dt));
const FONT = 'Pretendard, system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

export class Game {
  constructor(canvas, { camera, onEvent }) {
    this.cv = canvas; this.cx = canvas.getContext('2d');
    this.camera = camera; this.onEvent = onEvent || (() => {});
    this.state = 'idle'; this.t = 0; this.input = 'touch'; this.zones = [{ kid: false }];
    this.hands = new Map(); this.touches = new Map(); this.bodies = [];
    this._clear(); this.resize();
    addEventListener('resize', () => { this.resize(); if (this.state === 'attract') this.attract(); });
    canvas.addEventListener('pointerdown', (e) => this._down(e));
    canvas.addEventListener('pointermove', (e) => this._move(e));
    for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, (e) => this._up(e));
    if (camera) camera.fakePose = (i) => this._fakePose(i);
    this._last = performance.now();
    const loop = (now) => { this._frame(now); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  _clear() {
    this.blocks = []; this.total = 0; this.slots = []; this.tumbles = []; this.parts = []; this.texts = []; this.confetti = [];
    this.sway = { x: 0, v: 0 }; this.lean = null; this.wob = 0; this.camU = 0; this.view = 1; this.tx = null; this._txv = 0;
    this.squash = 0; this.shake = 0; this.flash = 0; this.stop = 0; this.goalK = 0; this.smash = null; this.zoom = 1;
    this.perfects = 0; this.streak = 0; this.bestStreak = 0; this.crashes = 0; this.playMs = 0; this.slips = 0;
    this.banner = null; this.warn = null; this._warnAt = -9; this.turn = 0; this.side = 1; this._said = new Set(); this.stateT = 0;
  }

  resize() {
    const r = this.cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    this.W = r.width || innerWidth; this.H = r.height || innerHeight; this.dpr = dpr;
    this.cv.width = Math.round(this.W * dpr); this.cv.height = Math.round(this.H * dpr);
    const W = this.W, H = this.H, n = this.zones.length;
    this.groundY = H * 0.9;
    this.topY = H * (this.input === 'camera' ? 0.58 : 0.5);
    this.u = this.input === 'camera' ? Math.min(H * (n > 3 ? 0.085 : 0.1), W / n * 0.2) : Math.min(H * 0.105, W * 0.165);
    this.tx = null;
    for (const s of this.slots) s.placed = false;
  }

  // ───────── 판 준비 ─────────
  setup({ input, zones, goal }) {
    this.input = input; this.zones = zones.length ? zones : [{ kid: false }]; this.goal = goal || 'cloud'; this.goalN = GOALS[this.goal].n;
    this.allKid = this.zones.every((z) => z.kid);
    this._clear(); this.resize(); this.hands.clear(); this.touches.clear();
  }
  set(state) { this.state = state; this.stateT = 0; }
  lobby() { this.set('lobby'); this._raise = 0; this.raiseK = 0; }
  countdown() { this.set('count'); this._beep = -1; }
  pause(on) { this.paused = on; this._last = performance.now(); }
  idle() { this.set('idle'); speech.stop(); }

  // 첫 화면: 블록이 와르르 쏟아져 쌓이고, 톡 누르면 튀어 오름
  attract() {
    this.setup({ input: 'touch', zones: [{ kid: true }], goal: 'cloud' });
    this.set('attract');
    this.smash = new Smash({ x0: 0, x1: this.W, floor: this.groundY + this.H * 0.03, H: this.H, quiet: true });
    this._rain = 0; this._rainN = 0;
  }
  _attract(dt) {
    const max = clamp(Math.round(this.W / this.u * 0.85), 7, 15);
    this._rain -= dt;
    if (this._rain <= 0 && this._rainN < max) {
      this._rain = 0.22; this._rainN++;
      const b = this._rainN === max ? roofBlock() : nextBlock(), side = this._rainN % 2 ? rand(0.06, 0.3) : rand(0.7, 0.94);
      this.smash.add(b, this.W * side, -this.u, b.w * this.u, b.h * this.u, rand(-0.5, 0.5));
    }
    // 가끔 저절로 들썩
    if (this.stateT > 9) { this.stateT = 0; this.smash.hit(this.W * rand(0.1, 0.9), this.groundY + this.u, this.W * 0.35, 1); }
  }

  // ───────── 탑 자리 계산 ─────────
  seatX(i) { return this.W * (i + 0.5) / this.zones.length; }
  zoneAt(x) { return clamp(Math.floor(x / this.W * this.zones.length), 0, this.zones.length - 1); }
  get px() { return this.u * this.view; }                   // u → 픽셀
  yOf(h) { return this.groundY - (RULES.cart + h - this.camU) * this.px; }
  bendAt(h) { return this._bend() * Math.pow(clamp(h / Math.max(5, this.total), 0, 1.2), 1.6); }
  _bend() { // 탑 꼭대기가 옆으로 밀린 정도(u)
    const big = clamp(this.total / 6, 0.25, 1);
    return this.sway.x + Math.sin(this.t * 1.7) * (this.allKid ? 0.05 : 0.07 + 0.3 * this.wob) * big + (this.lean ? this.lean.a * 1.5 * big : 0);
  }
  xAt(off, h) { return this.tx + (off + this.bendAt(h)) * this.px; }
  topBlock() { return this.blocks[this.blocks.length - 1] || { off: 0, w: 2.6, h: 0, base: 0 }; }
  topPos() { const b = this.topBlock(); return { x: this.xAt(b.off, this.total), y: this.yOf(this.total), w: b.w, off: b.off }; }

  // ───────── 차례 ─────────
  _begin() {
    this.turn = 0;
    const s = this._nextSeat(-1);
    this.slots = [this._slot(s)];
    this._startTurn();
  }
  _nextSeat(from) {
    const n = this.zones.length;
    if (n === 1 || this.input !== 'camera') return 0;
    for (let i = 1; i <= n; i++) { const s = (from + i) % n; if (this._bodyFor(s)) return s; } // 자리에 사람이 있는 쪽 먼저
    return (from + 1) % n;
  }
  _slot(seat, b = null) {
    const last = this.blocks.length + this.slots.length >= this.goalN - 1 && !this.blocks.some((x) => x.kind === 'roof');
    this.side = -this.side;
    return { seat, b: b || (last ? roofBlock() : nextBlock()), side: this.side, st: 'come', t: 0, x: 0, y: 0, placed: false, rot: 0, dwell: 0, grip: [], px: 0, py: 0, still: 0 };
  }
  _startTurn() {
    const s = this.slots[0]; this.set('turn'); s.active = true; s.dwell = 0;
    const kid = this.zones[s.seat].kid;
    if (!this._said.has('how')) { this._said.add('how'); speech.say(this.input === 'camera' ? 'how' : 'howPhone', { force: true }); }
    else if (s.b.kind === 'roof') speech.say('last', { force: true });
    else if (this.zones.length > 1) speech.say(`turn${s.seat}`);
    this.kidTurn = kid;
    // 다음 사람은 미리 블록을 받아 둠
    if (this.input === 'camera' && this.zones.length > 1 && s.b.kind !== 'roof' && this.blocks.length + 1 < this.goalN) this.slots[1] = this._slot(this._nextSeat(s.seat));
  }
  _home(s) { // 블록이 내려와 기다리는 자리
    const w = s.b.w * this.u;
    if (this.input !== 'camera') return { x: clamp(this.W / 2 + s.side * Math.max(2.6 * this.u, this.W * 0.2), w / 2 + 6, this.W - w / 2 - 6), y: this.H * 0.8 };
    const n = this.zones.length, half = this.W / n / 2, bd = this._bodyFor(s.seat);
    const y = bd ? clamp(bd.cy + bd.sw * 0.1, this.H * 0.3, this.H * 0.56) : this.H * 0.45;
    return { x: this.seatX(s.seat) + s.side * Math.min(half - w * 0.45, 2.75 * this.u), y };
  }

  _updateSlot(s, dt) {
    const u = this.u, w = s.b.w * u, h = s.b.h * u, top = this.topPos(), home = this._home(s), kid = this.zones[s.seat].kid;
    s.t += dt; s.px = s.x; s.py = s.y;
    if (!s.placed) { s.x = home.x; s.y = s.st === 'come' ? -h * 2 : home.y; s.placed = true; }
    if (s.st === 'come') {
      s.y += (home.y + h - s.y) * (1 - Math.exp(-dt * 3.2)); s.x = home.x + Math.sin(s.t * 3.5) * u * 0.18; s.rot = Math.sin(s.t * 3.5 + 1) * 0.12;
      if (s.y >= home.y) { s.st = 'wait'; }
    } else if (s.st === 'wait') {
      s.x = damp(s.x, home.x, 3, dt); s.y = damp(s.y, home.y + Math.sin(this.t * 2.6) * u * 0.08, 5, dt); s.rot = damp(s.rot, 0, 6, dt);
    }
    if (s.st === 'come' || s.st === 'wait' || s.st === 'held') this._grip(s, dt, w, h);
    if (s.st === 'held') {
      // 손(손가락)이 블록을 받치고 있음
      const g = s.grip.map((k) => (this.input === 'camera' ? this.hands.get(k) : this.touches.get(k))).filter(Boolean);
      if (g.length) {
        let gx = 0, gy = 0; for (const p of g) { gx += p.x / g.length; gy += p.y / g.length; }
        gy -= h * 0.5 + (this.input === 'camera' ? g[0].r * 0.25 : u * 0.35);
        const over = s.active && Math.abs(gx - top.x) < (top.w * u + w) * 0.5;
        if (over) gy = Math.min(gy, top.y - h * 0.5 - u * 0.22);         // 탑을 뚫고 들어가지 않게 위로 올려 줌
        s.x = damp(s.x, gx, this.input === 'camera' ? 16 : 40, dt); s.y = damp(s.y, gy, this.input === 'camera' ? 16 : 40, dt);
        s.rot = damp(s.rot, clamp((s.x - s.px) / Math.max(dt, 0.001) / this.H * 0.25, -0.3, 0.3), 8, dt);
      }
      s.x = clamp(s.x, w * 0.4, this.W - w * 0.4);
      s.aim = false;
      if (s.active && this.state === 'turn') {
        const dx = s.x - top.x, reach = kid || this.input !== 'camera' ? 0.95 : 0.62, near = Math.abs(dx) < (top.w * u + w) * 0.5 * reach + (kid ? u * 0.3 : 0) && s.y < top.y - h * 0.3;
        const spd = Math.hypot(s.x - s.px, s.y - s.py) / Math.max(dt, 0.001) / this.H;
        s.aim = near;
        const settled = Math.abs(this.tx - this._txTo()) < u * 0.5;
        if (this.input === 'camera') {
          if (near && settled && spd < (kid ? 0.6 : 0.28)) s.dwell += dt; else s.dwell = Math.max(0, s.dwell - dt * 2);
          if (s.dwell > (kid ? RULES.dwellKid : RULES.dwell) || (near && settled && s.spread)) this._release(s, kid);
        }
        if (this.input !== 'camera' && !g.length) { if (near) this._release(s, kid); else s.st = 'wait'; }
      } else if (this.input !== 'camera' && !g.length) s.st = 'wait';
      if (this.input === 'camera' && !g.length) { s.lost = (s.lost || 0) + dt; if (s.lost > 0.8) { s.st = 'wait'; s.lost = 0; } } else s.lost = 0;
      s.spread = false;
    }
    if (s.st === 'fall') {
      s.vy += this.H * 5.5 * dt; s.y += s.vy * dt; s.rot = damp(s.rot, 0, 14, dt);
      if (kid) s.x = damp(s.x, top.x, 22, dt);
      if (s.y >= top.y - h * 0.5) this._land(s, top);
    }
  }

  // 손이 블록에 닿으면 받친 것. 두 손으로 들다가 활짝 벌려도 놓기
  _grip(s, dt, w, h) {
    if (this.input !== 'camera') {
      for (const [id, p] of this.touches) {
        if (p.used && p.used !== s) continue;
        if (s.st !== 'held' && !p.used && Math.abs(p.x - s.x) < w * 0.5 + this.u * 0.5 && Math.abs(p.y - s.y) < h * 0.5 + this.u * 0.6) { p.used = s; s.st = 'held'; s.grip = [id]; sfx.grab(); }
      }
      return;
    }
    const mine = [...this.hands.entries()].filter(([, a]) => a.seat === s.seat);
    const near = mine.filter(([, a]) => Math.abs(a.x - s.x) < w * 0.5 + a.r * 0.7 && Math.abs(a.y - s.y) < h * 0.5 + a.r * 0.9);
    if (s.st !== 'held') {
      if (near.length) { s.st = 'held'; s.grip = near.map(([k]) => k); sfx.grab(); for (const [, a] of near) a.popT = this.t; }
      return;
    }
    const before = s.grip.length;
    if (before === 2) {
      const [a, b] = s.grip.map((k) => this.hands.get(k));
      if (a && b && Math.abs(a.x - b.x) > w * 1.15 + (a.r + b.r) * 0.6) s.spread = true;
    }
    s.grip = s.grip.filter((k) => this.hands.has(k));
    if (s.grip.length === 2 && s.spread) { // 한 손만 멀어졌으면 가까운 손이 계속 받침
      s.grip.sort((p, q) => Math.abs(this.hands.get(p).x - s.x) - Math.abs(this.hands.get(q).x - s.x)); s.grip.length = 1;
    }
    for (const [k] of near) if (!s.grip.includes(k) && s.grip.length < 2) s.grip.push(k);
  }

  _release(s, kid) { s.st = 'fall'; s.vy = this.H * 0.12; s.grip = []; s.dwell = 0; sfx.drop(); if (kid) s.kid = true; }

  _land(s, top) {
    const u = this.u, b = s.b, dx = s.kid ? 0 : (s.x - top.x) / u, half = (top.w + b.w) / 2;
    if (Math.abs(dx) > half * RULES.fall) { // 너무 삐뚤어 미끄러짐
      this.slips++; this.streak = 0; this.wob = Math.min(1, this.wob + 0.12);
      this.tumbles.push({ b, x: s.x, y: s.y, vx: Math.sign(dx) * this.H * 0.45, vy: -this.H * 0.35, r: 0, vr: Math.sign(dx) * 7, t: 0 });
      this._text2(s.x, s.y - u, '어이쿠!', '#ff6b5a'); sfx.slip(); speech.say('slip', { force: true });
      this.sway.v += Math.sign(dx) * 1.6;
      this.slots[0] = { ...this._slot(s.seat, b), active: true };
      return;
    }
    const perfect = Math.abs(dx) < b.w * RULES.perfect, tight = !perfect && Math.abs(dx) > half * RULES.fall * 0.62;
    const nb = { ...b, off: clamp(top.off + (perfect ? 0 : dx), -1.4, 1.4), base: this.total, born: this.t, happy: this.t + 1.2 };
    this.blocks.push(nb); this.total += nb.h;
    this.slots.shift();
    const n = this.blocks.length;
    this.squash = 1; this.shake = perfect ? 0.22 : 0.14; this.stop = perfect ? 0.07 : 0.035;
    this.sway.v += clamp(dx, -1, 1) * 2.2 + rand(-0.3, 0.3);
    sfx.land(n);
    const x = this.xAt(nb.off, nb.base), y = this.yOf(nb.base);
    for (let i = 0; i < 12; i++) { const d = i % 2 ? 1 : -1; this.parts.push({ x: x + d * nb.w * u * rand(0.3, 0.5), y, vx: d * rand(0.1, 0.4) * this.H, vy: -rand(0.02, 0.15) * this.H, t: 0, life: rand(0.35, 0.6), k: 'dust', s: rand(0.6, 1.2) }); }
    if (perfect) {
      this.perfects++; this.streak++; this.bestStreak = Math.max(this.bestStreak, this.streak); this.wob = Math.max(0, this.wob - 0.2);
      sfx.perfect(this.streak); this._text2(x, y - nb.h * u * 1.7, this.streak > 1 ? `딱! ×${this.streak}` : '딱!', '#ffb400', 1.35);
      for (let i = 0; i < 12; i++) { const a = rand(0, 6.28), v = rand(0.25, 0.6) * this.H; this.parts.push({ x, y: y - nb.h * u / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: rand(0.5, 0.8), k: 'star', s: rand(0.7, 1.4) }); }
      if (!s.kid || this.streak % 3 === 0) speech.say(this.streak > 1 ? 'perfect2' : 'perfect');
    } else {
      this.streak = 0; this.wob = Math.min(1, this.wob + 0.1 + Math.abs(dx) / half * 0.42);
      this._text2(x, y - nb.h * u * 1.7, tight ? '아슬아슬!' : '척!', tight ? '#ff6b5a' : '#2f8fdd');
      if (tight) { sfx.creak(); speech.say('close'); }
    }
    if (s.kid) this.wob = Math.min(1, this.wob + 0.17);
    this.lastSeat = s.seat;
    this.set('settle');
  }

  _afterSettle() {
    const n = this.blocks.length;
    if (n >= this.goalN) { this._arrive(); return; }
    for (const [k, at] of [['cloud', 8], ['plane', 14]]) if (n === at && this.goalN > at) { this._mile(GOALS[k].name + '까지 왔어요!', k); }
    if (n === Math.floor(this.goalN / 2) && n !== 8 && n !== 14) this._mile('절반 왔어요!', 'half');
    if (this.wob > 0.8 && n >= 4 && this.goalN - n > 1) { this._startLean(); return; }
    this._advance();
  }
  _advance() {
    if (!this.slots.length) this.slots = [this._slot(this._nextSeat(this.lastSeat ?? -1))];
    this.slots.length = 1;
    // 남은 게 하나면 지붕으로
    if (this.blocks.length === this.goalN - 1 && this.slots[0].b.kind !== 'roof') this.slots[0].b = roofBlock();
    this._startTurn();
  }
  _mile(msg, voice) { this.banner = { big: `${this.blocks.length}층!`, small: msg, t: 0 }; sfx.level(); this._party(40); speech.say(voice, { force: true }); }

  // ───────── 흔들흔들 ─────────
  _startLean() {
    const dir = Math.sign(this.topBlock().off + rand(-0.4, 0.4)) || 1;
    this.lean = { dir, a: 0.12 * dir, ok: 0, t: 0, L: 0, seats: [] };
    this.set('lean'); sfx.wobble(); speech.say(this.input === 'camera' ? 'sway' : 'swayPhone', { force: true });
  }
  _leanInput() { // -1(왼쪽) ~ 1(오른쪽). 사람마다 몸 기울기를 재서 평균
    const L = this.lean; L.seats = [];
    if (this.input !== 'camera') {
      let v = 0; for (const p of this.touches.values()) v += p.x > this.tx ? -1 : 1;
      return clamp(v, -1, 1);
    }
    if (!this.bodies.length) return 0;
    let sum = 0;
    for (const b of this.bodies) {
      L.base ||= new Map();
      const key = b.seat; if (!L.base.has(key)) L.base.set(key, b.cx);
      const shift = (b.cx - L.base.get(key)) / b.sw * 0.7, a = Math.abs(b.lean) > Math.abs(shift) ? b.lean : shift;
      const v = Math.abs(a) < 0.12 ? 0 : clamp(a / 0.4, -1, 1);
      sum += v; if (v * L.dir < -0.3) L.seats.push(b.seat);
    }
    return clamp(sum / this.bodies.length * 1.3, -1, 1);
  }
  _updateLean(dt) {
    const L = this.lean; L.t += dt; L.L = damp(L.L, this._leanInput(), 12, dt);
    if (L.t < 1.0) return;
    const nobody = this.input === 'camera' && !this.bodies.length;
    if (nobody || (this.allKid && L.t > 6)) L.a = damp(L.a, 0, 2, dt);
    else L.a += (L.dir * ((this.allKid ? 0.09 : 0.14) + 0.12 * Math.abs(L.a)) + L.L * 0.95) * dt;
    L.a = L.dir > 0 ? clamp(L.a, -0.15, this.allKid ? 0.75 : 1) : clamp(L.a, this.allKid ? -0.75 : -1, 0.15);
    if (Math.random() < dt * 5 * Math.abs(L.a)) sfx.creak();
    L.ok = L.a * L.dir < 0.08 ? L.ok + dt : 0;
    if (L.ok > 0.35) {
      this.wob = 0.1; this._endLean(); this.banner = { big: '잡았다!', small: '탑이 똑바로 섰어요', t: 0 }; sfx.cheer(); this._party(40); speech.say('held', { force: true });
    } else if (L.a * L.dir >= 1) this._topple();
  }
  _endLean() { this.sway.x += this.lean.a * 1.2 * clamp(this.total / 6, 0.25, 1); this.lean = null; this.set('rest'); }
  _topple() { // 위의 두 개만 떨어짐. 탑 전체는 무너지지 않음
    const dir = this.lean.dir, k = Math.min(this.blocks.length - 2, 2);
    for (let i = 0; i < k; i++) {
      const b = this.blocks.pop(); this.total -= b.h;
      this.tumbles.push({ b, x: this.xAt(b.off, b.base) + dir * this.u * 0.4, y: this.yOf(b.base + b.h / 2), vx: dir * this.H * rand(0.3, 0.6), vy: -this.H * rand(0.1, 0.35), r: 0, vr: dir * rand(3, 7), t: 0 });
    }
    this.wob = 0.15; this.streak = 0; this.shake = 0.4; sfx.crash(); this._endLean(); this.sway.v = -dir * 4;
    if (this.slots[0]?.b.kind === 'roof') this.slots = [];
    this.banner = { big: '우당탕!', small: '괜찮아요, 다시 쌓아요', t: 0 }; speech.say('topple', { force: true });
  }

  // ───────── 도착 → 와장창 ─────────
  _arrive() {
    this.slots = []; this.set('arrive'); this.wob = 0; sfx.cheer(); this._party(110);
    this.banner = { big: this.goal === 'moon' ? '달 도착!' : `${GOALS[this.goal].name} 도착!`, small: '친구가 기다리고 있었어요', t: 0 };
    speech.say(this.goal, { force: true });
  }
  _startSmash() {
    const S = this.view, u = this.u * S;
    this.zMax = clamp(0.62 / S, 1, 1.9);
    this.smash = new Smash({ x0: this.W / 2 - this.W / 2 / this.zMax, x1: this.W / 2 + this.W / 2 / this.zMax, floor: this.groundY, H: this.H * Math.max(0.55, S) });
    // 수레는 치우고 블록만 바닥부터
    for (const b of this.blocks) this.smash.add(b, this.xAt(b.off, b.base), this.groundY - (b.base + b.h / 2) * u, b.w * u, b.h * u);
    this.set('smash'); this.crashes = 0; this.broken = false; this._extra = 0; this._lastWhack = new Map(); sfx.beep(true);
    // 화면이 블록으로 꽉 차지 않을 만큼만 더 쏟아지게
    this._more = clamp(Math.round(this.W * this.H / this.zMax ** 2 * 0.3 / (2 * u * u)) - this.blocks.length, 3, 14);
  }
  _whack(x, y, dx, dy, key, big = false) { // 화면 자리에서 팡
    if (this.state !== 'smash') return;
    if (this.t - (this._lastWhack.get(key) ?? -9) < 0.16) return;
    const z = this.zoom, wx = this.W / 2 + (x - this.W / 2) / z, wy = this.groundY + (y - this.groundY) / z, H = this.H;
    const first = !this.broken;
    // 첫 한 방은 어디서 휘둘러도 탑까지 닿게
    if (first) {
      const s = this.smash, side = Math.sign(this.W / 2 - wx) || (Math.random() < 0.5 ? 1 : -1);
      for (const it of s.items) { const h = (this.groundY - it.body.position.y) / H; s.hit(it.body.position.x - side * 5, it.body.position.y, 12, 0.35 + h * 0.9, side * rand(0.4, 0.9), -0.2); }
      this.broken = true; this.stop = 0.12; this.shake = 0.7; this.flash = 0.35; sfx.crash(); speech.say('crash', { force: true });
      this.banner = { big: '와장창!', small: this.input === 'camera' ? '계속 휘둘러요!' : '계속 두드려요!', t: 0, crash: true }; this._party(60);
    } else {
      const n = this.smash.hit(wx, wy, H * (big ? 0.3 : 0.24) / z, big ? 1.25 : 1, dx, dy);
      if (!n) return;
      sfx.whack(); this.shake = Math.max(this.shake, 0.2);
    }
    this._lastWhack.set(key, this.t);
    this.crashes++;
    this.parts.push({ x, y, vx: 0, vy: 0, t: 0, life: 0.28, k: 'burst', s: 1 });
    for (let i = 0; i < 6; i++) { const a = rand(0, 6.28), v = rand(0.3, 0.6) * H; this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.5, k: 'star', s: rand(0.6, 1.1) }); }
  }

  stats() { return { goal: this.goal, blocks: this.blocks.length, perfects: this.perfects, streak: this.bestStreak, crashes: this.crashes, seconds: Math.round(this.playMs / 1000), done: this.blocks.length >= this.goalN, allKid: this.allKid }; }

  // ───────── 입력: 손가락 ─────────
  _pt(e) { const r = this.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  _down(e) {
    if (this.paused) return;
    const p = this._pt(e);
    if (this.state === 'attract') { if (this.smash.hit(p.x, p.y + this.u * 0.3, this.H * 0.22, 1)) sfx.whack(); return; }
    if (this.state === 'smash') { this.touches.set(e.pointerId, { ...p, sx: p.x, sy: p.y }); this._whack(p.x, p.y, 0, 0, `d${e.pointerId}`); return; }
    if (this.input !== 'camera') { this.touches.set(e.pointerId, p); try { this.cv.setPointerCapture(e.pointerId); } catch { /* noop */ } }
  }
  _move(e) {
    const o = this.touches.get(e.pointerId); if (!o) return;
    const p = this._pt(e);
    if (this.state === 'smash') {
      const dx = p.x - o.sx, dy = p.y - o.sy, d = Math.hypot(dx, dy);
      if (d > this.H * 0.07) { this._whack(p.x, p.y, dx / d, dy / d, `m${e.pointerId}`); o.sx = p.x; o.sy = p.y; }
    }
    o.x = p.x; o.y = p.y;
  }
  _up(e) { this.touches.delete(e.pointerId); }

  // ───────── 입력: 카메라 ─────────
  _videoRect() {
    const A = this.camera?.aspect || 16 / 9; let w = this.W, h = w / A;
    if (h < this.H) { h = this.H; w = h * A; }
    return { x: (this.W - w) / 2, y: (this.H - h) / 2, w, h };
  }
  _bodyFor(seat) {
    if (this.zones.length === 1) return this.bodies.reduce((a, b) => (!a || b.sw > a.sw ? b : a), null);
    return this.bodies.filter((b) => b.seat === seat).sort((a, b) => Math.abs(a.cx - this.seatX(seat)) - Math.abs(b.cx - this.seatX(seat)))[0] || null;
  }
  _updateHands(dt) {
    const cam = this.camera; if (!cam || this.input !== 'camera') return;
    const vr = this._videoRect(), mir = cam.mirror;
    const P = (lm, i) => ({ x: vr.x + (mir ? 1 - lm[i * 3] : lm[i * 3]) * vr.w, y: vr.y + lm[i * 3 + 1] * vr.h, v: lm[i * 3 + 2] });
    const bodies = [];
    for (const lm of performance.now() - cam.peopleAt < 600 ? cam.people : []) {
      const a = P(lm, 11), b = P(lm, 12); if (a.v < 0.35 || b.v < 0.35) continue;
      const ha = P(lm, 23), hb = P(lm, 24), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      const sw = Math.max(this.H * 0.04, Math.hypot(a.x - b.x, a.y - b.y), P(lm, 0).v > 0.4 ? Math.abs(cy - P(lm, 0).y) * 0.8 : 0);
      const lean = ha.v > 0.4 && hb.v > 0.4 ? (cx - (ha.x + hb.x) / 2) / sw : 0;
      bodies.push({ lm, cx, cy, sw, lean, seat: this.zones.length === 1 ? 0 : this.zoneAt(cx) });
    }
    bodies.sort((p, q) => p.cx - q.cx); this.bodies = bodies;
    const main = this.zones.length === 1 && this.state !== 'smash' ? this._bodyFor(0) : null; // 혼자면 가장 가까운 한 사람만
    const seen = new Set();
    bodies.forEach((bd, pi) => {
      if (main && bd !== main) return;
      for (const [s, w, el, ix, pk] of [['L', 15, 13, 19, 17], ['R', 16, 14, 20, 18]]) {
        const A = P(bd.lm, w), E = P(bd.lm, el), I = P(bd.lm, ix), K = P(bd.lm, pk);
        if (A.v < 0.4) continue;
        let x = (A.x + I.x + K.x) / 3, y = (A.y + I.y + K.y) / 3; // 손바닥 가운데
        if (E.v > 0.3) { x += (x - E.x) * 0.2; y += (y - E.y) * 0.2; }
        const key = (main ? 'm' : pi) + s; seen.add(key);
        let h = this.hands.get(key);
        if (!h) { h = { x, y, vx: 0, vy: 0, a: 0 }; this.hands.set(key, h); }
        h.tx = x; h.ty = y; h.r = clamp(bd.sw * 0.4, this.H * 0.04, this.H * 0.085); h.seat = bd.seat; h.sw = bd.sw; h.seen = this.t;
      }
    });
    for (const [k, h] of this.hands) {
      if (!seen.has(k) && this.t - h.seen > 0.4) { this.hands.delete(k); continue; }
      const ox = h.x, oy = h.y; h.x = damp(h.x, h.tx, 20, dt); h.y = damp(h.y, h.ty, 20, dt);
      h.vx = damp(h.vx, (h.x - ox) / Math.max(dt, 0.001), 25, dt); h.vy = damp(h.vy, (h.y - oy) / Math.max(dt, 0.001), 25, dt);
      h.a = Math.min(1, h.a + dt * 5);
      // 와장창: 휙 휘두르면 팡 (어깨 폭 단위라 아이도 어른도 같은 기준)
      if (this.state === 'smash') {
        const v = Math.hypot(h.vx, h.vy), kid = this.zones[h.seat]?.kid;
        if (v / h.sw > (kid ? 2.6 : 3.6)) this._whack(h.x, h.y, h.vx / v, h.vy / v, k, true);
      }
    }
    // 옆 사람과 너무 가까우면 알려 주기
    this.close = false;
    for (let i = 1; i < bodies.length; i++) {
      const a = bodies[i - 1], b = bodies[i];
      if (b.cx - a.cx < Math.max(a.sw, b.sw) * (this.state === 'ready' || this.state === 'smash' ? 2.3 : 1.8)) {
        this.close = true;
        if (this.t - this._warnAt > 6 && ['lobby', 'turn', 'ready', 'smash'].includes(this.state)) { this._warnAt = this.t; this.warn = { t: 0 }; speech.say('space', { force: this.state === 'ready' }); }
      }
    }
  }

  // 시험용 가짜 사람(?fake): 블록을 집어 탑 위로 옮기고, 기울이고, 휘두름
  _fakePose(i) {
    const n = this.camera.fake, seat = Math.min(this.zones.length - 1, Math.floor((n - 1 - i) * this.zones.length / n)); // 거울 화면이라 왼쪽·오른쪽이 반대
    const N = (x, y) => ({ rx: 1 - x / this.W, ry: y / this.H });
    if (this.state === 'lobby' && this.stateT > 2.5) return { lx: (i + 0.5) / n + 0.05, ly: 0.12, rx: (i + 0.5) / n - 0.05, ry: 0.12 };
    if (this.state === 'lean' && this.lean.t > 1.4 && !this._noLean) return { lean: this.lean.dir };
    if (this.state === 'smash') { const s = Math.sin(this.t * 9 + i * 2); return { rx: (i + 0.5) / n - s * 0.1, ry: 0.6 + Math.cos(this.t * 7 + i) * 0.22, fast: true }; }
    const s = this.slots.find((q) => q.seat === seat);
    if (!s || !['wait', 'held'].includes(s.st)) return {};
    const lift = s.b.h * this.u * 0.5 + this.H * 0.02;
    if (s.st === 'wait') return N(s.x, s.y + lift);
    if (!s.active) return N(this._home(s).x, this._home(s).y);
    const top = this.topPos(); return N(top.x + (this._aimErr ?? 0) * this.u, top.y - this.u * 1.4 + lift);
  }

  // ───────── 한 프레임 ─────────
  _frame(now) {
    let dt = Math.min(0.05, (now - this._last) / 1000); this._last = now;
    if (this.manual) return; // 시험용: 밖에서 step()·_draw() 를 직접 부름
    if (!this.paused && dt > 0) this.step(dt);
    this._draw();
  }
  step(dt) {
    this.t += dt;
    if (this.stop > 0) { this.stop -= dt; dt *= 0.08; } // 맞는 순간 멈칫
    this.stateT += dt; const T = this.stateT, st = this.state;
    if (['turn', 'settle', 'lean', 'rest'].includes(st)) this.playMs += dt * 1000;
    this._updateHands(dt);

    if (st === 'attract') this._attract(dt);
    if (st === 'lobby') {
      const up = this.bodies.some((b) => { const y = (j) => b.lm[j * 3 + 1], v = (j) => b.lm[j * 3 + 2]; return v(15) > 0.5 && v(16) > 0.5 && y(15) < b.lm[1] && y(16) < b.lm[1]; });
      this._raise = up ? this._raise + dt : Math.max(0, this._raise - dt * 2); this.raiseK = Math.min(1, this._raise / 0.9);
      if (this._raise > 0.9) { this._raise = 0; this.onEvent('raise'); }
    }
    if (st === 'count' || st === 'ready') {
      const lead = st === 'ready' ? 2.6 : 0;
      if (st === 'ready' && T > lead - 0.1 && T < lead && this.close && this._hold < 6) { this._hold += dt; this.stateT = lead - 0.1; } // 가까우면 잠깐 기다려 줌
      const n = Math.floor(T - lead);
      if (n >= 0 && n !== this._beep && n <= 3) { this._beep = n; sfx.beep(n === 3); if (n < 3) speech.say(['three', 'two', 'one'][n], { force: true }); }
      if (T - lead >= 3.05) { if (st === 'count') this._begin(); else this._startSmash(); }
    }
    if (st === 'settle' && T > 0.75) this._afterSettle();
    if (st === 'rest' && T > 1.5) this._advance();
    if (st === 'lean') this._updateLean(dt);
    if (st === 'arrive') { this.goalK = Math.min(1, this.goalK + dt / 1.1); if (T > 4.2) { this.set('zoom'); sfx.whoosh(); } }
    if (st === 'zoom') { // 멀리서 탑 전체 보기
      const k = Math.min(1, T / 1.8), e = k * k * (3 - 2 * k), fit = Math.min(1, (this.groundY - this.H * 0.2) / ((this.total + 1.2) * this.u));
      this._cam0 ??= this.camU; this.view = 1 + (fit - 1) * e; this.camU = this._cam0 + (RULES.cart - this._cam0) * e;
      if (k >= 1) { this._cam0 = null; this.set('ready'); this._beep = -1; this._hold = 0; speech.say(this.input === 'camera' ? 'ready' : 'readyPhone', { force: true }); }
    }
    if (st === 'smash') {
      if (!this.broken && T > 5) this._whack(this.W * 0.1, this.H * 0.5, 1, 0, 'auto'); // 아무도 안 치면 바람이
      const h = Math.max(this.groundY - this.smash.top(), this.H * 0.1);
      this.zoom = damp(this.zoom, this.broken ? clamp((this.groundY - this.H * 0.12) / h, 1, this.zMax) : 1, 2, dt);
      // 하늘에서 블록이 더 쏟아짐
      if (this.broken && this._extra < this._more && T > 2.5 + this._extra * 0.6) {
        this._extra++; const b = nextBlock(), S = this.u * this.view * 1.15;
        this.smash.add(b, rand(this.smash.x0 + S * 1.5, this.smash.x1 - S * 1.5), this.groundY - this.H * 1.05 / this.zoom, b.w * S, b.h * S, rand(-1, 1));
      }
      if (T > RULES.smashSec) { this.set('done'); sfx.cheer(); this._party(120); this.banner = { big: '참 잘했어요!', small: '', t: 0 }; }
    }
    if (st === 'done' && T > 1.8) { this.set('over'); this.onEvent('over', this.stats()); }
    this.smash?.update(dt);

    if (['turn', 'settle', 'lean', 'rest', 'arrive', 'count', 'lobby', 'zoom', 'ready'].includes(st)) this._updateTower(dt);
    if (st === 'turn' || st === 'settle' || st === 'rest') for (const s of [...this.slots]) this._updateSlot(s, dt);
    if (st === 'turn' && this.zones.length > 1 && this.input === 'camera') { // 자리를 비웠으면 다음 사람으로
      const s = this.slots[0]; this._away = s && s.st === 'wait' && !this._bodyFor(s.seat) && this.bodies.length ? (this._away || 0) + dt : 0;
      if (this._away > 5) { this._away = 0; const b = s.b; this.slots = [this._slot(this._nextSeat(s.seat), b)]; this._startTurn(); }
    }
    this._updateFx(dt);
  }

  _txTo() { // 탑이 가 있을 곳: 차례인 사람 앞
    if (['zoom', 'ready', 'arrive'].includes(this.state) || !this.slots[0] && this.state !== 'settle') return this.W / 2;
    const seat = this.state === 'settle' ? this.lastSeat : this.slots[0].seat;
    const top = this.topBlock().off * this.u * 0.7;
    if (this.zones.length === 1 || this.input !== 'camera') return this.W / 2 - top;
    const bd = this._bodyFor(seat), half = this.W / this.zones.length / 2, c = this.seatX(seat);
    return clamp(bd ? bd.cx : c, c - half * 0.3, c + half * 0.3) - top;
  }
  _updateTower(dt) {
    const to = this._txTo();
    if (this.tx == null) this.tx = to;
    const ox = this.tx, ov = this._txv;
    this.tx = damp(this.tx, to, 4.2, dt); this._txv = (this.tx - ox) / Math.max(dt, 0.001) / this.u;
    const s = this.sway; s.v += (-s.x * 38 - s.v * (this.allKid ? 4.5 : 3)) * dt - clamp(this._txv - ov, -3, 3) * 0.12; s.x = clamp(s.x + s.v * dt, -0.9, 0.9);
    this.squash = Math.max(0, this.squash - dt * 2.6);
    if (this.state !== 'zoom' && this.state !== 'ready') this.camU = damp(this.camU, Math.max(0, RULES.cart + this.total - (this.groundY - this.topY) / this.u) + (this.state === 'arrive' ? 1.1 : 0), 3.2, dt);
  }

  _updateFx(dt) {
    const H = this.H;
    for (const p of this.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.k !== 'burst') p.vy += H * (p.k === 'star' ? 0.9 : 0.1) * dt; p.vx *= Math.exp(-dt * 2.5); }
    this.parts = this.parts.filter((p) => p.t < p.life);
    for (const p of this.tumbles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += H * 2.2 * dt; p.r += p.vr * dt; }
    this.tumbles = this.tumbles.filter((p) => p.y < H * 1.3);
    for (const s of this.texts) s.t += dt; this.texts = this.texts.filter((s) => s.t < 1);
    for (const c of this.confetti) { c.t += dt; c.x += (c.vx + Math.sin(c.t * 3 + c.r) * 30) * dt; c.y += c.vy * dt; c.r += c.vr * dt; }
    this.confetti = this.confetti.filter((c) => c.y < H + 20);
    if (this.banner && (this.banner.t += dt) > 2) this.banner = null;
    if (this.warn && (this.warn.t += dt) > 2.6) this.warn = null;
    this.shake = Math.max(0, this.shake - dt); this.flash = Math.max(0, this.flash - dt);
  }
  _text2(x, y, s, c, k = 1) { this.texts.push({ x, y, s, c, k, t: 0 }); }
  _party(n) { const cs = ['#ff5148', '#ffc928', '#3aa0ff', '#3fcb6c', '#ffffff', '#ff9434']; for (let i = 0; i < n; i++) this.confetti.push({ x: rand(0, this.W), y: rand(-this.H * 0.4, -10), vx: rand(-40, 40), vy: rand(0.18, 0.4) * this.H, r: rand(0, 6), vr: rand(-8, 8), w: this.H * rand(0.009, 0.017), c: cs[(Math.random() * 6) | 0], t: 0 }); }

  // ───────── 그리기 ─────────
  _draw() {
    const g = this.cx, W = this.W, H = this.H, st = this.state;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.save();
    if (this.shake > 0) g.translate(rand(-1, 1) * this.shake * H * 0.03, rand(-1, 1) * this.shake * H * 0.022);
    if (this.tx == null) this.tx = W / 2;
    const base = st === 'zoom' || st === 'ready' ? (this.camU - RULES.cart * clamp((1 - this.view) * 3, 0, 1)) : this.camU;
    const scroll = Math.max(0, base) * this.px, alt = this.smash ? 0 : scroll / this.u;
    drawSky(g, { W, H, u: this.u, scroll: this.smash ? 0 : scroll, alt, groundY: this.groundY, t: this.t });
    if (st === 'arrive' || (st === 'zoom' && this.stateT < 1)) {
      const s = Math.min(H * 0.26, W * 0.3), y = this.yOf(this.total + 1.3) - s * 0.5 - (1 - this.goalK) ** 3 * H * 0.7;
      g.globalAlpha = st === 'zoom' ? 1 - this.stateT : 1; drawGoal(g, this.goal, W / 2 + (this.input === 'camera' && this.zones.length % 2 === 0 ? 0 : Math.min(W * 0.24, this.u * 3.6)), Math.max(y, s * 0.75), s, this.goalK, this.t); g.globalAlpha = 1;
    }
    this._drawPeople(g);
    if (this.smash) {
      g.save(); g.translate(W / 2, this.groundY); g.scale(this.zoom, this.zoom); g.translate(-W / 2, -this.groundY);
      this.smash.draw(g, this.dpr * (this.zMax || 1), this.t); g.restore();
    } else if (st !== 'idle') { this._drawMats(g); this._drawTower(g); for (const s of [...this.slots].reverse()) this._drawSlot(g, s); }
    if (this.smash && this.input === 'camera') this._drawMats(g);
    for (const p of this.tumbles) { g.save(); g.translate(p.x, p.y); g.rotate(p.r); drawBlock(g, p.b, p.b.w * this.u, p.b.h * this.u, { mood: 'dizzy', dpr: this.dpr, t: this.t }); g.restore(); }
    this._drawHands(g); this._drawParts(g);
    for (const s of this.texts) {
      const k = s.t, sc = k < 0.12 ? k / 0.12 * 1.2 : 1.2 - Math.min(0.2, (k - 0.12) * 1.5);
      g.save(); g.globalAlpha = 1 - clamp((k - 0.7) / 0.3, 0, 1); g.translate(s.x, s.y - k * H * 0.05); g.scale(sc, sc); g.rotate(-0.05); this._txt(g, s.s, 0, 0, this.u * 0.72 * s.k, '#fff', s.c, 0.24); g.restore();
    }
    for (const c of this.confetti) { const q = Math.abs(Math.cos(c.t * 6)); g.save(); g.translate(c.x, c.y); g.rotate(c.r); g.fillStyle = c.c; g.fillRect(-c.w / 2, -c.w * 0.3 * q, c.w, c.w * 0.6 * q + 1); g.restore(); }
    g.restore();
    this._drawHud(g);
    if (this.flash > 0) { g.fillStyle = `rgba(255,255,255,${this.flash * 1.6})`; g.fillRect(0, 0, W, H); }
  }

  // 사람: 모양대로 오려 하늘 위에 세움. 느린 기기에서는 카메라 화면을 옅게 비침
  _drawPeople(g) {
    const cam = this.camera; if (this.input !== 'camera' || !cam?.ready || !this.showVideo) return;
    if (cam.fake) { this._drawFake(g); return; }
    const v = cam.video; if (!v.videoWidth) return;
    const r = this._videoRect(), W = this.W;
    let src = v;
    if (cam.cutting) {
      const cw = 960, ch = Math.round(cw / cam.aspect), c = (this._cut ||= document.createElement('canvas'));
      if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
      const k = c.getContext('2d'); k.globalCompositeOperation = 'copy'; k.imageSmoothingEnabled = true; k.drawImage(cam.mask, 0, 0, cw, ch);
      k.globalCompositeOperation = 'source-in'; k.drawImage(v, 0, 0, cw, ch); src = c;
    }
    g.save(); if (src === v) g.globalAlpha = 0.62;
    if (cam.mirror) { g.translate(W, 0); g.scale(-1, 1); g.drawImage(src, W - r.x - r.w, r.y, r.w, r.h); } else g.drawImage(src, r.x, r.y, r.w, r.h);
    g.restore();
  }
  _drawFake(g) {
    const H = this.H, vr = this._videoRect();
    for (const b of this.bodies) {
      const p = (i) => [vr.x + (1 - b.lm[i * 3]) * vr.w, vr.y + b.lm[i * 3 + 1] * vr.h], c = ['#e8b08a', '#c98a5e', '#f1c7a5', '#d69b72'][b.seat];
      g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#5b7fa8'; g.lineWidth = H * 0.13; g.beginPath(); const [x, y] = [b.cx, b.cy + H * 0.08]; g.moveTo(x, y); g.lineTo(vr.x + (1 - b.lm[69]) * vr.w - H * 0.03, H * 1.1); g.stroke();
      g.strokeStyle = c; g.lineWidth = H * 0.045; for (const [a, e, w] of [[11, 13, 15], [12, 14, 16]]) { g.beginPath(); g.moveTo(...p(a)); g.lineTo(...p(e)); g.lineTo(...p(w)); g.stroke(); }
      g.fillStyle = c; g.beginPath(); g.arc(...p(0), H * 0.075, 0, 7); g.fill();
    }
  }

  _drawMats(g) { // 자리: 사람 수만큼 색 매트
    if (this.input !== 'camera') return;
    const W = this.W, H = this.H, n = this.zones.length, y = H * 0.93, w = W / n, act = this.state === 'turn' ? this.slots[0]?.seat : -1;
    for (let i = 0; i < n; i++) {
      const x = w * i + w * 0.07, on = act === i && n > 1, lift = on ? Math.abs(Math.sin(this.t * 4)) * H * 0.008 : 0;
      g.fillStyle = 'rgba(23,52,92,0.25)'; rr(g, x, y + H * 0.012, w * 0.86, H * 0.12, H * 0.025); g.fill();
      g.fillStyle = SEATS[i].c; rr(g, x, y - lift, w * 0.86, H * 0.12, H * 0.025); g.fill();
      g.lineWidth = H * (on ? 0.009 : 0.005); g.strokeStyle = on ? '#fff' : 'rgba(255,255,255,0.7)'; g.stroke();
      const kid = this.zones[i].kid, s = on ? '내 차례!' : n === 1 ? (kid ? '아이 자리' : '여기 서요') : `${SEATS[i].n}${kid ? ' (아이)' : ''}`;
      this._txt(g, s, w * (i + 0.5), y + H * 0.034 - lift, Math.min(H * 0.04, w * 0.13), '#fff', 'rgba(23,52,92,0.55)', 0.16);
    }
  }

  _drawTower(g) {
    if (this.input === 'camera' && this.state === 'lobby') return;
    const u = this.px, H = this.H;
    const cartK = this.state === 'zoom' || this.state === 'ready' ? clamp(1 - (1 - this.view) * 3, 0, 1) : 1;
    // 수레
    const cy = this.yOf(0), gy = this.yOf(-RULES.cart);
    if (cy < H + u && cartK > 0) { g.globalAlpha = cartK; this._drawCart(g, this.tx, cy, gy, u); g.globalAlpha = 1; }
    const n = this.blocks.length, bend = Math.abs(this._bend());
    for (let i = 0; i < n; i++) {
      const b = this.blocks[i], y = this.yOf(b.base); if (y < -u * 2 || y - b.h * u > H + u) continue;
      const mid = b.base + b.h / 2, x = this.xAt(b.off, mid), rot = clamp((this.bendAt(b.base + b.h) - this.bendAt(b.base)) / b.h, -0.4, 0.4);
      const d = n - 1 - i, q = d < 5 ? Math.sin(this.squash * 9 - d * 0.9) * this.squash * 0.16 / (d + 1) : 0; // 위에서 아래로 출렁
      g.save(); g.translate(x, y); g.rotate(rot); g.scale(1 + q * 0.6, 1 - q); g.translate(0, -b.h * u / 2);
      const mood = this.lean ? 'wow' : this.state === 'arrive' || b.happy > this.t ? 'happy' : bend > 0.42 && d < 3 ? 'wow' : 'smile';
      drawBlock(g, b, b.w * u, b.h * u, { mood, t: this.t, dpr: this.dpr }); g.restore();
    }
  }
  _drawCart(g, x, top, ground, u) {
    const fr = ART.parts?.[0]; if (fr) { const w = u * 3.4, h = ground - top; g.drawImage(fr.cv, x - w / 2, top, w, h); return; }
    const h = ground - top, r = h * 0.3; g.lineWidth = u * 0.065; g.strokeStyle = INK; g.lineJoin = 'round';
    g.fillStyle = '#ff5148'; rr(g, x - u * 1.65, top, u * 3.3, h * 0.6, u * 0.16); g.fill(); g.stroke();
    g.fillStyle = '#cf2a2f'; g.fillRect(x - u * 1.6, top + h * 0.45, u * 3.2, h * 0.11);
    g.fillStyle = '#ffc928'; rr(g, x - u * 1.8, top, u * 3.6, h * 0.17, u * 0.08); g.fill(); g.stroke();
    for (const s of [-1, 1]) {
      g.save(); g.translate(x + s * u * 1.02, ground - r); g.rotate((this.tx || 0) / r);
      g.fillStyle = '#3a4a66'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#ffc928'; g.beginPath(); g.arc(0, 0, r * 0.55, 0, 7); g.fill(); g.stroke();
      g.beginPath(); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; g.moveTo(-Math.cos(a) * r * 0.5, -Math.sin(a) * r * 0.5); g.lineTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5); } g.stroke(); g.restore();
    }
  }

  _drawSlot(g, s) {
    if (!s.placed) return;
    const u = this.u, w = s.b.w * u, h = s.b.h * u, top = this.topPos();
    if (s.active && s.st === 'held' && this.state === 'turn') {
      // 떨어질 자리 안내: 점선 + 탑 위 빈 자리
      const ok = Math.abs(s.x - top.x) < s.b.w * u * (this.kidTurn ? 1 : RULES.perfect * 1.6);
      if (!s.aim) { // 탑 위로 올리라는 화살표
        const by = top.y - u * (1.5 + Math.abs(Math.sin(this.t * 4)) * 0.3); g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = u * 0.07; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(top.x - u * 0.2, by); g.lineTo(top.x + u * 0.2, by); g.lineTo(top.x + u * 0.2, by + u * 0.4); g.lineTo(top.x + u * 0.48, by + u * 0.4); g.lineTo(top.x, by + u * 0.95); g.lineTo(top.x - u * 0.48, by + u * 0.4); g.lineTo(top.x - u * 0.2, by + u * 0.4); g.closePath(); g.fill(); g.stroke();
      } else {
        g.fillStyle = ok ? 'rgba(255,220,80,0.75)' : 'rgba(255,255,255,0.45)';
        const y0 = s.y + h / 2, hh = Math.max(0, top.y - y0); g.fillRect(s.x - w / 2, y0, w, hh);
      }
    }
    if (s.st === 'come' || s.st === 'wait' && s.t < 1.6) this._drawChute(g, s, w, h);
    g.save(); g.translate(s.x, s.y); g.rotate(s.rot);
    if (s.st === 'wait') { const k = 1 + Math.sin(this.t * 6) * 0.035; g.scale(k, k); g.shadowColor = s.active ? '#fff' : 'transparent'; g.shadowBlur = u * 0.45 * this.dpr; }
    const sc = s.active || s.st === 'fall' ? 1 : 0.86; g.scale(sc, sc);
    drawBlock(g, s.b, w, h, { t: this.t, dpr: this.dpr, mood: s.st === 'fall' ? 'wow' : s.st === 'held' ? 'happy' : 'smile' }); g.restore();
    if (s.dwell > 0.02) { // 놓기까지 남은 시간 고리
      const k = clamp(s.dwell / (this.kidTurn ? RULES.dwellKid : RULES.dwell), 0, 1), y = s.y - h * 0.5 - u * 0.5 - (s.b.kind === 'roof' ? u * 0.75 : 0);
      g.lineCap = 'round'; g.lineWidth = u * 0.17; g.strokeStyle = 'rgba(23,52,92,0.45)'; g.beginPath(); g.arc(s.x, y, u * 0.26, 0, 7); g.stroke();
      g.strokeStyle = '#ffd23f'; g.beginPath(); g.arc(s.x, y, u * 0.26, -Math.PI / 2, -Math.PI / 2 + k * 6.283); g.stroke();
    }
    if (s.st === 'wait' && s.active && s.t > 1.6) this._txt(g, this.input === 'camera' ? '받아요!' : '끌어서 탑 위로!', s.x, s.y + (this.input === 'camera' ? h * 0.5 + u * 0.4 : -h * 0.5 - u * 0.4 - (s.b.kind === 'roof' ? u * 0.8 : 0)), u * 0.38, '#fff', INK, 0.2);
  }
  _drawChute(g, s, w, h) {
    const u = this.u, k = s.st === 'come' ? 1 : clamp(1 - (s.t - 1.1) * 2.5, 0, 1); if (k <= 0) return;
    g.save(); g.globalAlpha = k; g.translate(s.x, s.y - h * 0.5 - (s.b.kind === 'roof' ? h * 0.5 : 0)); g.rotate(s.rot * 0.7);
    const fr = ART.parts?.[1], R = w * 0.62; if (fr) { const z = w * 1.4; g.drawImage(fr.cv, -z / 2, -z * fr.h / fr.w, z, z * fr.h / fr.w); g.restore(); return; }
    g.strokeStyle = INK; g.lineWidth = u * 0.035; for (const a of [-1, -0.35, 0.35, 1]) { g.beginPath(); g.moveTo(a * w * 0.38, 0); g.lineTo(a * R, -u * 1.05); g.stroke(); }
    g.lineWidth = u * 0.06; g.lineJoin = 'round'; g.translate(0, -u * 1.05);
    g.beginPath(); g.moveTo(-R, 0); g.bezierCurveTo(-R, -R * 1.15, R, -R * 1.15, R, 0);
    for (let i = 3; i > 0; i--) { const x1 = -R + (i - 1) * R * 2 / 3; g.quadraticCurveTo(x1 + R / 3, -u * 0.22, x1, 0); }
    g.closePath(); g.fillStyle = SEATS[s.seat].c; g.fill(); g.stroke(); g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.ellipse(0, 0, R * 0.36, R * 0.84, 0, 0, 7); g.fill(); g.restore(); g.restore();
  }

  _drawHands(g) {
    if (this.input !== 'camera') return;
    for (const h of this.hands.values()) {
      const pop = h.popT && this.t - h.popT < 0.25 ? 1 + (0.25 - (this.t - h.popT)) * 1.8 : 1, fr = ART.gloves?.[h.seat]; g.globalAlpha = h.a;
      if (fr) { const z = h.r * 1.5 * pop; g.drawImage(fr.cv, h.x - z / 2, h.y - z / 2, z, z * fr.h / fr.w); }
      else { g.fillStyle = '#fff'; g.beginPath(); g.arc(h.x, h.y, h.r * 0.62 * pop, 0, 7); g.fill(); g.strokeStyle = SEATS[h.seat].c; g.lineWidth = h.r * 0.24; g.stroke(); }
    } g.globalAlpha = 1;
  }

  _drawParts(g) {
    for (const p of this.parts) {
      const k = p.t / p.life, H = this.H;
      if (p.k === 'burst') {
        const R = H * 0.13 * (0.5 + k), fr = ART.parts?.[2]; g.globalAlpha = 1 - k * k;
        if (fr) g.drawImage(fr.cv, p.x - R, p.y - R, R * 2, R * 2 * fr.h / fr.w);
        else for (const [q, c] of [[1, '#ff9434'], [0.72, '#ffe169'], [0.42, '#fff']]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10 + 0.2, r = R * q * (i % 2 ? 0.62 : 1); g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); } g.fill(); }
      } else if (p.k === 'star') {
        g.globalAlpha = 1 - k; const z = H * 0.038 * p.s * (1 - k * 0.4), fr = ART.fx?.[1];
        if (fr) g.drawImage(fr.cv, p.x - z / 2, p.y - z / 2, z, z); else { g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(p.x, p.y, z * 0.35, 0, 7); g.fill(); }
      } else { g.globalAlpha = (1 - k) * 0.9; g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x, p.y, H * 0.016 * p.s * (0.7 + k), 0, 7); g.fill(); }
    } g.globalAlpha = 1;
  }

  _drawHud(g) {
    const W = this.W, H = this.H, st = this.state, u = Math.min(W * 1.5, H * 1.5), safe = H > W ? H * 0.02 : 0;
    const playing = ['turn', 'settle', 'lean', 'rest', 'arrive', 'count'].includes(st);
    if (playing) {
      this._drawRuler(g, u);
      this._txt(g, `${this.blocks.length}`, W / 2 - u * 0.02, H * 0.075 + safe, u * 0.072, '#fff', INK, 0.16);
      const w0 = this._tw(g, `${this.blocks.length}`, u * 0.072); this._txt(g, `/${this.goalN}`, W / 2 - u * 0.02 + w0 / 2 + u * 0.032, H * 0.085 + safe, u * 0.034, '#fff', INK, 0.18);
      if (this.perfects) { this._star(g, W / 2 - u * 0.026, H * 0.075 + u * 0.056 + safe, u * 0.034); this._txt(g, `딱! ${this.perfects}`, W / 2 + u * 0.026, H * 0.075 + u * 0.057 + safe, u * 0.027, '#ffe169', INK, 0.2); }
    }
    if (st === 'lean') this._drawLeanHud(g, u);
    if (st === 'smash') {
      const k = clamp(1 - this.stateT / RULES.smashSec, 0, 1), w = u * 0.36, x = W / 2 - w / 2, y = H * 0.045 + safe;
      if (!this.broken) { const q = 1 + Math.sin(this.t * 10) * 0.06; g.save(); g.translate(W / 2, H * 0.13); g.scale(q, q); this._txt(g, this.input === 'camera' ? '팔을 크게 휘둘러요!' : '마구 두드려요!', 0, 0, Math.min(u * 0.065, W * 0.085), '#ffe169', '#d8391f', 0.18); g.restore(); }
      else {
        rr(g, x, y, w, u * 0.022, u * 0.011); g.fillStyle = 'rgba(255,255,255,0.75)'; g.fill(); g.save(); g.clip(); g.fillStyle = '#ff5148'; g.fillRect(x, y, w * k, u * 0.03); g.restore(); g.lineWidth = u * 0.004; g.strokeStyle = INK; g.stroke();
        this._txt(g, `와장창 ${this.crashes}번`, W / 2, y + u * 0.058, u * 0.042, '#fff', INK, 0.18);
      }
    }
    if (st === 'count' || st === 'ready') {
      const T = this.stateT - (st === 'ready' ? 2.6 : 0), n = Math.floor(T), f = T - n;
      if (T < 0) { this._txt(g, '이만큼이나 쌓았어요!', W / 2, H * 0.085 + safe, Math.min(u * 0.055, W * 0.08), '#fff', INK, 0.18); if (T > -1.5) this._txt(g, this.input === 'camera' ? '이제 다 같이 와장창! 옆 사람과 떨어져요' : '이제 와장창! 준비!', W / 2, H * 0.085 + u * 0.056 + safe, Math.min(u * 0.034, W * 0.045), '#ffe169', INK, 0.2); }
      else if (n < 3) { const s = 1.5 - Math.min(1, f * 4) * 0.5; g.save(); g.translate(W / 2, H * (st === 'ready' ? 0.4 : 0.36)); g.scale(s, s); this._txt(g, `${3 - n}`, 0, 0, u * 0.17, '#ffd23f', INK, 0.12); g.restore(); }
    }
    if (st === 'lobby' && this.raiseK > 0) { g.lineWidth = u * 0.016; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(W / 2, H * 0.45, u * 0.07, 0, 7); g.stroke(); g.strokeStyle = '#ffd23f'; g.beginPath(); g.arc(W / 2, H * 0.45, u * 0.07, -1.57, -1.57 + this.raiseK * 6.283); g.stroke(); }
    if (this.banner) {
      const b = this.banner, k = Math.min(1, b.t / 0.22), out = clamp((b.t - 1.65) / 0.35, 0, 1), s = b.t < 0.22 ? 0.5 + k * 0.62 : 1.12 - Math.min(0.12, (b.t - 0.22) * 0.8);
      const size = Math.min(u * (b.crash ? 0.17 : 0.105), W * (b.crash ? 0.24 : 0.15)); g.save(); g.globalAlpha = 1 - out; g.translate(W / 2, H * (b.crash ? 0.36 : 0.27)); g.scale(s, s); g.rotate(b.crash ? -0.06 + Math.sin(b.t * 40) * 0.02 * (1 - out) : -0.02);
      this._txt(g, b.big, 0, 0, size, '#ffd23f', b.crash ? '#d8391f' : INK, 0.15); if (b.small) this._txt(g, b.small, 0, size * 0.86, Math.min(size * 0.38, W * 0.055), '#fff', INK, 0.2); g.restore();
    }
    if (this.warn) { const a = Math.min(1, this.warn.t * 5, (2.6 - this.warn.t) * 4); g.globalAlpha = clamp(a, 0, 1); const s = '옆 사람과 한 걸음 떨어져요', z = u * 0.034, w = this._tw(g, s, z) + z * 2; rr(g, W / 2 - w / 2, H * 0.72, w, z * 2, z); g.fillStyle = '#fff'; g.fill(); this._txt(g, s, W / 2, H * 0.72 + z, z, '#d8391f', null); g.globalAlpha = 1; }
  }

  // 왼쪽 높이 자: 땅 → 구름 → 비행기 → 달
  _drawRuler(g, u) {
    const H = this.H, x = u * 0.045, y0 = H * 0.8, y1 = H * 0.2, w = u * 0.016, k = clamp(this.blocks.length / this.goalN, 0, 1); this._rk = damp(this._rk ?? 0, k, 5, 0.016);
    rr(g, x - w / 2, y1, w, y0 - y1, w / 2); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fill(); g.lineWidth = u * 0.004; g.strokeStyle = INK; g.stroke();
    const y = y0 + (y1 - y0) * this._rk; rr(g, x - w / 2, y, w, y0 - y, w / 2); g.fillStyle = '#ffc928'; g.fill(); g.stroke();
    for (const [key, o] of Object.entries(GOALS)) {
      if (o.n > this.goalN) continue; const yy = y0 + (y1 - y0) * (o.n / this.goalN), on = this.blocks.length >= o.n, z = u * 0.024;
      g.beginPath(); g.arc(x, yy, z, 0, 7); g.fillStyle = on ? '#ffd23f' : '#fff'; g.fill(); g.stroke(); g.save(); g.translate(x, yy); g.fillStyle = g.strokeStyle = INK; const q = z * 0.55;
      if (key === 'moon') { g.beginPath(); g.arc(0, 0, q, 0.7, 5.2); g.quadraticCurveTo(-q * 0.1, 0, q * 0.76, q * 0.64); g.fill(); }
      else if (key === 'cloud') { g.beginPath(); g.arc(-q * 0.5, q * 0.15, q * 0.45, 0, 7); g.arc(q * 0.05, -q * 0.2, q * 0.6, 0, 7); g.arc(q * 0.65, q * 0.15, q * 0.42, 0, 7); g.fill(); }
      else { g.rotate(-0.5); g.beginPath(); g.ellipse(0, 0, q * 1.1, q * 0.25, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(q * 0.25, 0); g.lineTo(-q * 0.35, -q * 0.9); g.lineTo(-q * 0.1, 0); g.lineTo(-q * 0.35, q * 0.9); g.fill(); }
      g.restore();
    }
    const z = u * 0.034; g.save(); g.translate(x, y); drawBlock(g, this._mk ||= { kind: 'red', ph: 0 }, z * 1.6, z, { dpr: this.dpr, t: this.t, face: false }); g.restore();
  }

  _drawLeanHud(g, u) {
    const L = this.lean, W = this.W, H = this.H, want = -L.dir, cam = this.input === 'camera', q = Math.abs(Math.sin(this.t * 5));
    // 기울일 쪽 큰 화살표 (폰은 눌러 받칠 자리)
    const y = H * 0.42, z = Math.min(u * 0.11, W * 0.16);
    const ax = cam ? W / 2 + want * (Math.min(W * 0.3, u * 0.42) + q * u * 0.03) : this.tx + L.dir * Math.min(W * 0.36, this.u * 3.2);
    g.save(); g.translate(ax, y); g.scale(want, 1); g.fillStyle = '#ffd23f'; g.strokeStyle = INK; g.lineWidth = z * 0.09; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-z, -z * 0.35); g.lineTo(z * 0.1, -z * 0.35); g.lineTo(z * 0.1, -z * 0.85); g.lineTo(z, 0); g.lineTo(z * 0.1, z * 0.85); g.lineTo(z * 0.1, z * 0.35); g.lineTo(-z, z * 0.35); g.closePath(); g.fill(); g.stroke(); g.restore();
    const side = want < 0 ? '왼쪽' : '오른쪽', msg = cam ? `다 같이 ${side}으로 기울여요!` : '여기를 꾹 눌러 받쳐요!';
    this._txt(g, msg, W / 2, H * 0.24, Math.min(u * 0.06, W * 0.075), '#fff', '#d8391f', 0.2);
    // 기울기 눈금
    const w = Math.min(u * 0.4, W * 0.7), x = W / 2 - w / 2, yy = H * 0.3; rr(g, x, yy, w, u * 0.024, u * 0.012); g.fillStyle = '#fff'; g.fill(); g.lineWidth = u * 0.004; g.strokeStyle = INK; g.stroke();
    g.fillStyle = '#3fcb6c'; g.fillRect(W / 2 - w * 0.07, yy + 1, w * 0.14, u * 0.024 - 2); const mx = W / 2 + L.a * w * 0.48; g.fillStyle = Math.abs(L.a) > 0.6 ? '#ff5148' : '#ffc928'; g.beginPath(); g.arc(mx, yy + u * 0.012, u * 0.02, 0, 7); g.fill(); g.lineWidth = u * 0.005; g.stroke();
    if (cam) for (const s of L.seats) this._txt(g, '좋아요!', this.seatX(s), H * 0.87, u * 0.034, '#fff', '#1c9a4a', 0.22);
  }

  _star(g, x, y, z) { const fr = ART.fx?.[1]; if (fr) g.drawImage(fr.cv, x - z / 2, y - z / 2, z, z); }
  _tw(g, s, size) { g.font = `900 ${size}px ${FONT}`; return g.measureText(s).width; }
  _txt(g, s, x, y, size, fill, stroke, k = 0.15) {
    g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (stroke) { g.lineWidth = size * k * 1.6; g.strokeStyle = stroke; g.strokeText(s, x, y); }
    g.fillStyle = fill; g.fillText(s, x, y);
  }
}
