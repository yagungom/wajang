// 따라 하기 (처음 한 번): 블록 받기 → 탑 위에 놓기 → 흔들리는 탑 잡기.  틀은 js/coach.js
//  블록·탑·흔들림은 모두 진짜 놀이의 것이고, 다음 차례로 넘어가는 것만 따라 하기가 정함
import { Coach, at, box } from './coach.js';
import { nextBlock } from './blocks.js';
import { speech } from './speech.js';

export const KEY = 'wajang.learned';
const BASE = 3, TOWER = 5; // 처음 놓여 있는 블록 수, 흔들어 볼 탑의 블록 수

export function startLearn(G, opts) {
  const touch = G.input !== 'camera', shirt = '#ff6b5a';
  G.lesson = true; speech.stop(); speech.hush = true;
  G._clear(); G.touches.clear(); G.resize(); G.lastSeat = 0; G.set('settle'); // 빈 수레만 보이게

  const fill = (n) => { // 살짝 삐뚤빼뚤한 탑
    G.blocks = []; G.total = 0; G.slots = []; G.tumbles = [];
    for (let i = 0; i < n; i++) { const b = nextBlock(); G.blocks.push({ ...b, off: (i % 2 ? 0.18 : -0.1) * (i ? 1 : 0), base: G.total, born: -9, happy: -9 }); G.total += b.h; }
  };
  const sway = () => { fill(TOWER); G.sway.x = G.sway.v = 0; G.wob = 0.8; G.lean = { dir: 1, a: 0.12, ok: 0, t: 0, L: 0, seats: [] }; G.set('lean'); };
  const block = (c, x, y) => { box(c, x - 36, y - 24, 72, 48, 10, '#3a9ef5', 5); };

  const held = () => G.slots[0]?.st === 'held', landed = () => G.blocks.length > BASE;
  fill(BASE);
  const steps = touch ? [
    { id: 'drag', say: '블록을 탑 위로 끌어 놓아요!', enter: () => G._begin(), done: landed, loop: 2.2,
      finger: () => {
        const s = G.slots[0], top = G.topPos(); if (!s || s.st !== 'wait') return null;
        return { x: s.x / G.W, y: s.y / G.H, x2: top.x / G.W, y2: (top.y - s.b.h * G.u) / G.H };
      } },
    { id: 'push', say: '탑이 기울면 그쪽을 꾹 눌러요!', enter: sway, finger: () => (G.lean ? { x: (G.tx + Math.min(G.W * 0.36, G.u * 3.2)) / G.W, y: 0.42, press: at(G.coach.t % 2, 0.1, 0, 0.4, 1, 1.7, 1, 1.95, 0) } : null) },
  ] : [
    { id: 'catch', say: '블록을 손으로 받아요!', side: 'R', enter: () => G._begin(), done: () => held() || landed(), loop: 2.4,
      kid: (q) => { const k = at(q, 0.3, 0, 0.9, 1, 2, 1, 2.3, 0); return { shirt, x: 110, L: [-58 + 120 * k, 74 - 70 * k], R: [58 + 42 * k, 74 - 70 * k], look: 0.8, face: k > 0.8 ? 'open' : 'smile' }; },
      prop: (c, q) => block(c, 192, at(q, 0, -30, 1, 102, 2.4, 102)) },
    { id: 'place', say: '탑 위에 올리고 가만히 있어요!', side: 'R', enter() { if (!G.slots.length && !landed()) G._begin(); }, done: landed, loop: 2.6,
      kid: (q) => { const k = at(q, 0.2, 0, 1, 1, 2.3, 1, 2.6, 0); return { shirt, x: 95, L: [10 + 40 * k, 20 - 66 * k], R: [96 + 4 * k, 20 - 60 * k], look: 0.8, face: 'smile' }; },
      prop: (c, q) => { const k = at(q, 0.2, 0, 1, 1, 2.3, 1, 2.6, 0); for (let i = 0; i < 2; i++) box(c, 172, 206 - i * 50, 80, 48, 10, i ? '#ffbf2e' : '#43c46f', 5); block(c, 170 + 40 * k, 120 - 8 * k); } },
    { id: 'lean', say: '탑이 기울면 몸을 반대쪽으로!', side: 'R', enter: sway, loop: 2,
      kid: (q) => { const k = at(q, 0.2, 0, 0.7, 1, 1.5, 1, 1.9, 0); return { shirt, lean: -0.3 * k, L: [-58 - 34 * k, 74 - 50 * k], R: [58 + 30 * k, 74 - 60 * k], face: 'open' }; } },
  ];
  Object.assign(steps[steps.length - 1], { // 탑 잡기: 못 잡고 쓰러지면 다시 세워서 한 번 더
    tick() { if (!G.lean && G.blocks.length < TOWER && G.stateT > 1.6) sway(); },
    done: () => !G.lean && G.blocks.length === TOWER,
    help() { if (G.lean) { G.lean.a = 0; G._endLean(); } },
  });
  const coach = G.coach = new Coach({ ...opts, key: KEY, input: touch ? 'touch' : 'camera', here: () => touch || G.bodies.length > 0, steps });
  const end = opts.onDone; coach.onDone = () => { G.lesson = false; speech.hush = false; G._clear(); G._said.add('how'); G.resize(); end(); };
  return coach;
}
