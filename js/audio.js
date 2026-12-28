// 효과음: 파일 없이 Web Audio 로 그때그때 만들어 냄 (척·딱·와장창·딩동)
let ctx = null, master = null;
export const sound = { on: localStorage.getItem('wajang.sound') !== '0' };

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function tone({ f0, f1 = f0, dur = 0.15, type = 'sine', vol = 0.4, at = 0, attack = 0.005 }) {
  if (!ctx || !sound.on) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}

let noiseBuf = null;
function noise({ dur = 0.2, vol = 0.4, at = 0, freq = 1200, q = 0.8, type = 'bandpass' }) {
  if (!ctx || !sound.on) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + at;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master);
  s.start(t); s.stop(t + dur + 0.02);
}

const SCALE = [392, 440, 494, 523, 587, 659, 698, 784, 880, 988, 1047, 1175, 1319, 1397, 1568];
export const sfx = {
  // 손맛: 낮은 '퍽' 위에 짧은 '착' (p = 세기 0~1). 다른 소리와 겹쳐서 맞는 느낌을 더함
  pow(p = 0.5) {
    tone({ f0: 150 + p * 50, f1: 55, dur: 0.1 + p * 0.06, type: 'sine', vol: 0.2 + p * 0.25 });
    noise({ dur: 0.05, vol: 0.1 + p * 0.14, freq: 3000, q: 1 });
  },
  // 블록이 쌓일 때: 나무 '척!' + 높이만큼 올라가는 음
  land(n = 0) {
    noise({ dur: 0.09, vol: 0.55, freq: 420, q: 1, type: 'lowpass' }); tone({ f0: 190, f1: 90, dur: 0.12, type: 'sine', vol: 0.55 });
    tone({ f0: SCALE[n % SCALE.length], dur: 0.25, type: 'triangle', vol: 0.22, at: 0.03 });
  },
  perfect(streak = 1) { // 딱! 맞았을 때
    const b = SCALE[Math.min(6 + streak, SCALE.length - 1)];
    [1, 1.25, 1.5].forEach((m, i) => tone({ f0: b * m, dur: 0.22, type: 'triangle', vol: 0.24, at: 0.04 + i * 0.06 }));
    noise({ dur: 0.05, vol: 0.4, freq: 3000, q: 1 });
  },
  grab() { tone({ f0: 420, f1: 700, dur: 0.1, type: 'sine', vol: 0.3 }); },
  drop() { tone({ f0: 700, f1: 260, dur: 0.18, type: 'sine', vol: 0.18 }); },
  slip() { tone({ f0: 520, f1: 130, dur: 0.5, type: 'triangle', vol: 0.28 }); },
  wobble() { for (let i = 0; i < 4; i++) tone({ f0: i % 2 ? 300 : 240, f1: i % 2 ? 240 : 300, dur: 0.2, type: 'triangle', vol: 0.22, at: i * 0.18 }); },
  creak() { tone({ f0: 160 + Math.random() * 60, f1: 120, dur: 0.12, type: 'sawtooth', vol: 0.045 }); },
  clack(v = 0.5) { // 나무 블록끼리 부딪히는 소리
    const f = 500 + Math.random() * 900;
    tone({ f0: f, f1: f * 0.6, dur: 0.06, type: 'triangle', vol: 0.12 + v * 0.25 }); noise({ dur: 0.05, vol: 0.12 + v * 0.35, freq: f * 1.5, q: 1.5 });
  },
  whack() { noise({ dur: 0.16, vol: 0.7, freq: 900, q: 0.5 }); tone({ f0: 240, f1: 60, dur: 0.2, type: 'sine', vol: 0.6 }); },
  crash() { // 와장창!
    noise({ dur: 0.5, vol: 0.9, freq: 700, q: 0.3 }); tone({ f0: 160, f1: 35, dur: 0.5, type: 'sine', vol: 0.8 });
    for (let i = 0; i < 9; i++) { const f = 500 + Math.random() * 1400; tone({ f0: f, f1: f * 0.7, dur: 0.07, type: 'triangle', vol: 0.25, at: 0.05 + Math.random() * 0.5 }); }
  },
  whoosh() { noise({ dur: 0.5, vol: 0.3, freq: 1100, q: 0.4 }); },
  level() { [784, 988, 1175, 1568].forEach((f, i) => tone({ f0: f, dur: 0.22, type: 'triangle', vol: 0.3, at: i * 0.09 })); },
  beep(hi = false) { tone({ f0: hi ? 1046 : 660, dur: hi ? 0.35 : 0.14, type: 'sine', vol: 0.35 }); },
  cheer() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ f0: f, dur: 0.3, type: 'triangle', vol: 0.28, at: i * 0.08 })); },
  tick() { tone({ f0: 1200, dur: 0.04, type: 'sine', vol: 0.12 }); },
};
