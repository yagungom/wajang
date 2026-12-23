// 블록 종류와 그리기. 크기 단위는 u (블록 하나 높이쯤). 그림 파일이 있으면 그림, 없으면 코드 그림
import { ART } from './sprites.js';

export const INK = '#17345c';
export const KINDS = {
  red: { c: '#ff5148', d: '#cf2a2f', l: '#ff8a7d', art: ['blocksA', 0] },
  yellow: { c: '#ffc928', d: '#e39a00', l: '#ffe17a', art: ['blocksA', 1] },
  blue: { c: '#3aa0ff', d: '#1a6fd0', l: '#86c8ff', art: ['blocksA', 2] },
  green: { c: '#3fcb6c', d: '#1c9a4a', l: '#8ae8a5', art: ['blocksA', 3] },
  orange: { c: '#ff9434', d: '#db6410', l: '#ffc182', art: ['blocksA', 4] },
  brick: { c: '#e0704a', d: '#b04c2c', l: '#f3a182', art: ['blocksA', 5] },
  gift: { c: '#ffffff', d: '#d5e2f0', l: '#ffffff', art: ['blocksB', 0] },
  cheese: { c: '#ffd34d', d: '#f0a818', l: '#ffe99a', art: ['blocksB', 1] },
  melon: { c: '#ff5a5f', d: '#2f9e4f', l: '#ff8c8c', art: ['blocksB', 2] },
  bread: { c: '#ffe6b8', d: '#c98545', l: '#fff3d8', art: ['blocksB', 3] },
  book: { c: '#2f8fdd', d: '#1b62a8', l: '#fffaf0', art: ['blocksB', 4] },
  roof: { c: '#ff5148', d: '#cf2a2f', l: '#ff8a7d', art: ['blocksB', 5] },
};
const TOYS = ['red', 'yellow', 'blue', 'green', 'orange'];
const FUN = ['gift', 'cheese', 'melon', 'bread', 'book', 'brick'];

// 색 블록과 재미있는 블록을 번갈아, 같은 것이 연달아 안 나오게
let bagA = [], bagB = [], flip = 0;
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
export function nextBlock() {
  if (!bagA.length) bagA = shuffle(TOYS);
  if (!bagB.length) bagB = shuffle(FUN);
  const kind = flip++ % 2 ? bagB.pop() : bagA.pop();
  return { kind, w: [1.8, 2.05, 2.3][(Math.random() * 3) | 0], h: 0.9 + Math.random() * 0.15, ph: Math.random() * 6 };
}
export const roofBlock = () => ({ kind: 'roof', w: 2.5, h: 1.25, ph: 0 });

export function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// 가운데가 (0,0). w·h 는 화면 픽셀
function paint(g, kind, w, h) {
  const K = KINDS[kind], u = h, x = -w / 2, y = -h / 2, r = u * 0.2, lw = Math.max(1.5, u * 0.065);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const body = (fill, rad = r) => { rr(g, x, y, w, h, rad); g.fillStyle = fill; g.fill(); };
  const clip = (rad = r) => { rr(g, x, y, w, h, rad); g.clip(); };
  const line = (rad = r) => { rr(g, x + lw / 2, y + lw / 2, w - lw, h - lw, rad); g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); };
  const gloss = () => { g.fillStyle = 'rgba(255,255,255,0.6)'; rr(g, x + u * 0.2, y + u * 0.14, w * 0.3, u * 0.09, u * 0.05); g.fill(); g.beginPath(); g.arc(x + u * 0.3 + w * 0.3, y + u * 0.185, u * 0.045, 0, 7); g.fill(); };
  g.save();
  if (kind === 'roof') {
    g.beginPath(); g.moveTo(0, y); g.lineTo(-x, -y); g.lineTo(x, -y); g.closePath();
    g.save(); g.clip();
    g.fillStyle = K.c; g.fillRect(x, y, w, h);
    g.strokeStyle = K.d; g.lineWidth = lw * 0.8;
    for (let r2 = 0; r2 < 5; r2++) for (let i = -6; i < 7; i++) { g.beginPath(); g.arc((i + (r2 % 2) / 2) * u * 0.32, y + (r2 + 0.55) * h / 5, u * 0.16, 0, Math.PI); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,0.22)'; g.beginPath(); g.moveTo(0, y); g.lineTo(x, -y); g.lineTo(x * 0.55, -y); g.fill();
    g.restore();
    g.beginPath(); g.moveTo(0, y + lw * 0.6); g.lineTo(-x - lw, -y - lw / 2); g.lineTo(x + lw, -y - lw / 2); g.closePath();
    g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
  } else if (kind === 'melon') {
    clip(u * 0.3); g.fillStyle = K.c; g.fillRect(x, y, w, h);
    g.fillStyle = '#e9ffd8'; g.fillRect(x, y + h * 0.7, w, h); g.fillStyle = K.d; g.fillRect(x, y + h * 0.78, w, h);
    g.fillStyle = '#1d7a39'; for (let i = 0; i < 7; i++) g.fillRect(x + (i + 0.3) * w / 7, y + h * 0.78, w / 18, h);
    g.fillStyle = '#3a1c22'; for (const [a, b] of [[0.12, 0.3], [0.88, 0.3], [0.2, 0.58], [0.8, 0.58], [0.34, 0.16], [0.66, 0.16]]) { g.beginPath(); g.ellipse(x + w * a, y + h * b, u * 0.035, u * 0.06, 0, 0, 7); g.fill(); }
    g.restore(); g.save(); line(u * 0.3); gloss();
  } else if (kind === 'bread') {
    body(K.d, u * 0.36); g.save(); rr(g, x + u * 0.12, y + u * 0.13, w - u * 0.24, h - u * 0.26, u * 0.27); g.fillStyle = K.c; g.fill(); g.restore();
    g.fillStyle = 'rgba(201,133,69,0.35)'; for (const [a, b] of [[0.16, 0.36], [0.83, 0.62], [0.75, 0.25], [0.24, 0.7]]) { g.beginPath(); g.arc(x + w * a, y + h * b, u * 0.045, 0, 7); g.fill(); }
    line(u * 0.34);
  } else if (kind === 'book') {
    body(K.c, u * 0.14);
    g.fillStyle = K.l; g.fillRect(x + u * 0.28, y + u * 0.17, w, h - u * 0.34);
    g.strokeStyle = '#d9d0ba'; g.lineWidth = lw * 0.5; for (let i = 1; i < 6; i++) { const yy = y + u * 0.17 + (h - u * 0.34) * i / 6; g.beginPath(); g.moveTo(x + u * 0.3, yy); g.lineTo(-x, yy); g.stroke(); }
    g.fillStyle = '#ff5148'; g.fillRect(x + w * 0.8, y + u * 0.17, u * 0.14, h * 0.5);
    g.strokeStyle = INK; g.lineWidth = lw * 0.7; g.strokeRect(x + u * 0.28, y + u * 0.17, w, h - u * 0.34);
    line(u * 0.14);
  } else if (kind === 'gift') {
    body(K.c); g.save(); clip();
    g.fillStyle = '#bfe3ff'; for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(x + (i + (j % 2) / 2 + 0.3) * w / 8, y + (j + 0.5) * h / 3, u * 0.06, 0, 7); g.fill(); }
    g.fillStyle = K.d; g.fillRect(x, -y - h * 0.14, w, h);
    g.fillStyle = '#ff5148'; g.fillRect(-w * 0.36, y, u * 0.24, h); g.fillRect(w * 0.36 - u * 0.24, y, u * 0.24, h);
    g.restore(); line();
  } else if (kind === 'brick') {
    body(K.c, u * 0.1); g.save(); clip(u * 0.1);
    g.strokeStyle = '#ffe3d2'; g.lineWidth = u * 0.055;
    for (let j = 1; j < 3; j++) { g.beginPath(); g.moveTo(x, y + h * j / 3); g.lineTo(-x, y + h * j / 3); g.stroke(); }
    for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const xx = x + (i + (j % 2 ? 0.5 : 0)) * w / 4; g.beginPath(); g.moveTo(xx, y + h * j / 3); g.lineTo(xx, y + h * (j + 1) / 3); g.stroke(); }
    // 얼굴 자리
    rr(g, -u * 0.62, y + h * 0.2, u * 1.24, h * 0.62, u * 0.25); g.fillStyle = K.c; g.fill();
    g.restore(); line(u * 0.1);
  } else {
    body(K.c); g.save(); clip();
    g.fillStyle = K.d; g.fillRect(x, y + h * 0.82, w, h); g.fillStyle = K.l; g.fillRect(x, y, w, h * 0.1);
    if (kind === 'cheese') { g.fillStyle = K.d; for (const [a, b, s] of [[0.1, 0.3, 0.12], [0.9, 0.55, 0.15], [0.2, 0.75, 0.08], [0.8, 0.18, 0.08], [0.02, 0.7, 0.1]]) { g.beginPath(); g.arc(x + w * a, y + h * b, u * s, 0, 7); g.fill(); } }
    g.restore(); line(); gloss();
  }
  g.restore();
}

// 블록마다 한 번 그려 두고 다시 씀 (블록이 많아도 안 느려지게)
const cache = new Map();
function sprite(kind, w, h, dpr) {
  const key = `${kind}|${Math.round(w)}|${Math.round(h)}|${dpr}`;
  let c = cache.get(key);
  if (!c) {
    if (cache.size > 160) cache.clear();
    c = document.createElement('canvas'); c.width = Math.ceil(w * dpr) + 4; c.height = Math.ceil(h * dpr) + 4;
    const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.scale(dpr, dpr); paint(g, kind, w, h);
    cache.set(key, c);
  }
  return c;
}

// mood: 'smile' | 'wow'(깜짝) | 'happy'(^^) | 'dizzy'(@@)
export function drawBlock(g, b, w, h, { mood = 'smile', t = 0, dpr = 1, face = true } = {}) {
  const [sheet, i] = KINDS[b.kind].art, fr = ART[sheet]?.[i];
  if (fr) g.drawImage(fr.cv, -w / 2, -h / 2, w, h);
  else { const s = sprite(b.kind, w, h, dpr); g.drawImage(s, -s.width / dpr / 2, -s.height / dpr / 2, s.width / dpr, s.height / dpr); }
  if (b.kind === 'roof') { flag(g, h, t); return; }
  if (face) drawFace(g, h, mood, t + b.ph, b.kind === 'book' ? h * 0.05 : 0);
}

function flag(g, h, t) {
  g.strokeStyle = INK; g.lineWidth = h * 0.06; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, -h * 0.48); g.lineTo(0, -h * 1.05); g.stroke();
  const s = Math.sin(t * 5) * h * 0.05;
  g.fillStyle = '#ffc928'; g.lineWidth = h * 0.045; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(0, -h * 1.05); g.quadraticCurveTo(h * 0.25, -h * 1.05 + s, h * 0.5, -h * 0.9 - s); g.quadraticCurveTo(h * 0.25, -h * 0.78 + s, 0, -h * 0.72); g.closePath(); g.fill(); g.stroke();
}

export function drawFace(g, u, mood, t, ox = 0) {
  g.save(); g.translate(ox, u * 0.02);
  g.fillStyle = g.strokeStyle = '#2a2233'; g.lineWidth = u * 0.06; g.lineCap = 'round';
  const ex = u * 0.27, ey = -u * 0.08;
  if (mood === 'happy') { for (const s of [-1, 1]) { g.beginPath(); g.arc(s * ex, ey + u * 0.05, u * 0.085, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); } g.beginPath(); g.arc(0, u * 0.07, u * 0.14, 0.1, Math.PI - 0.1); g.closePath(); g.fill(); }
  else if (mood === 'wow') { for (const s of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(s * ex, ey, u * 0.12, 0, 7); g.fill(); g.lineWidth = u * 0.035; g.stroke(); g.fillStyle = '#2a2233'; g.beginPath(); g.arc(s * ex, ey, u * 0.045, 0, 7); g.fill(); } g.beginPath(); g.ellipse(0, u * 0.18, u * 0.06, u * 0.085, 0, 0, 7); g.fill(); }
  else if (mood === 'dizzy') { for (const s of [-1, 1]) for (const k of [-1, 1]) { g.beginPath(); g.moveTo(s * ex - u * 0.07, ey - k * u * 0.07); g.lineTo(s * ex + u * 0.07, ey + k * u * 0.07); g.stroke(); } g.beginPath(); g.moveTo(-u * 0.1, u * 0.18); g.quadraticCurveTo(-u * 0.05, u * 0.1, 0, u * 0.18); g.quadraticCurveTo(u * 0.05, u * 0.26, u * 0.1, u * 0.18); g.stroke(); }
  else { const bl = Math.sin(t * 1.6) > 0.985 ? 0.15 : 1; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * ex, ey, u * 0.055, u * 0.08 * bl, 0, 0, 7); g.fill(); } g.beginPath(); g.arc(0, u * 0.07, u * 0.1, 0.25, Math.PI - 0.25); g.stroke(); }
  g.fillStyle = 'rgba(255,110,110,0.45)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * u * 0.44, u * 0.09, u * 0.08, u * 0.05, 0, 0, 7); g.fill(); }
  g.restore();
}
