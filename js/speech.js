// 말소리: 미리 만든 목소리(assets/voice/*.mp3, 타입캐스트)가 있으면 그걸로, 없으면 기기 음성으로 읽음
// ?v=2 는 녹음을 새로 바꿀 때마다 올리기 (브라우저가 옛 소리를 최대 일주일 기억하므로)
// 대사 목록은 js/lines.js. 목소리 다시 만들기는 docs/VOICE.md
import { LINES } from './lines.js';
const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
let voice = null, have = new Set(), cur = null;
const pool = new Map();
function pick() { voice = (synth?.getVoices() || []).filter((v) => (v.lang || '').toLowerCase().startsWith('ko')).sort((a, b) => b.localService - a.localService)[0] || null; }
if (synth) { pick(); synth.addEventListener?.('voiceschanged', pick); }
fetch('assets/voice/index.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : [])).then((ids) => {
  have = new Set(ids);
  for (const id of ids) { const a = new Audio(`assets/voice/${id}.mp3?v=2`); a.preload = 'auto'; pool.set(id, a); }
}).catch(() => {});

export const speech = {
  on: localStorage.getItem('wajang.voice') !== '0',
  _last: 0,
  hush: false, // 따라 하기에서는 따라 하기 말만 들리게
  // id: lines.js 의 대사 이름. 급하지 않은 말은 2초 안에 또 말하지 않음
  say(id, { force = false } = {}) {
    if (!this.on || this.hush || !LINES[id]) return;
    const now = performance.now();
    if (!force && now - this._last < 2000) return;
    this._last = now;
    this.stop();
    if (have.has(id)) { cur = pool.get(id); cur.currentTime = 0; cur.play().catch(() => {}); return; }
    if (!synth) return;
    try { const u = new SpeechSynthesisUtterance(LINES[id]); u.lang = 'ko-KR'; if (voice) u.voice = voice; u.rate = 1.05; u.pitch = 1.15; synth.speak(u); synth.resume?.(); } catch { /* noop */ }
  },
  stop() { try { cur?.pause(); synth?.cancel(); } catch { /* noop */ } },
  unlock() {
    if (this._ok) return; this._ok = true;
    try { if (synth) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); } } catch { /* noop */ }
  },
};
