// 하늘 배경: 블록을 쌓을수록 동네 → 구름 → 비행기 길 → 우주(달)로 올라감. alt = 쌓은 높이(u)
import { ART } from './sprites.js';
const TAU = 6.2832, INK = '#17345c';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// 높이별 하늘 색 [높이, 위 색, 아래 색]
const TONES = [
  [0, [0, 168, 255], [120, 218, 255]], [7, [22, 150, 250], [158, 226, 255]], [13, [18, 116, 230], [110, 200, 255]],
  [18, [22, 66, 178], [64, 146, 240]], [23, [16, 38, 120], [36, 92, 200]],
];
function tone(alt) {
  let i = 0; while (i < TONES.length - 2 && alt > TONES[i + 1][0]) i++;
  const a = TONES[i], b = TONES[i + 1], k = clamp((alt - a[0]) / (b[0] - a[0]), 0, 1);
  const mix = (p, q) => `rgb(${p.map((v, j) => Math.round(v + (q[j] - v) * k)).join()})`;
  return [mix(a[1], b[1]), mix(a[2], b[2])];
}
export function cloud(g, x, y, s, a = 1) {
  g.save(); g.globalAlpha *= a; g.translate(x, y);
  const fr = ART.sky?.[s > 40 ? 0 : 1];
  if (fr) { const w = s * 4; g.drawImage(fr.cv, -w / 2, -w * fr.h / fr.w / 2, w, w * fr.h / fr.w); g.restore(); return; }
  g.fillStyle = '#d6efff'; blob(g, s, s * 0.12); g.fillStyle = '#fff'; blob(g, s, 0); g.restore();
}
function blob(g, s, dy) { g.beginPath(); for (const [a, b, r] of [[-1.25, 0.15, 0.6], [-0.5, -0.3, 0.85], [0.45, -0.45, 1], [1.3, 0.1, 0.65], [0, 0.3, 0.75]]) { g.moveTo(a * s + r * s, b * s + dy); g.arc(a * s, b * s + dy, r * s, 0, TAU); } g.fill(); }

// 하늘에 떠 있는 것들 [높이 u, 가로 0~1, 종류, 크기 u, 좌우로 움직이는 빠르기]
const THINGS = [
  [4.5, 0.15, 'cloud', 0.5, 0.01], [5, 0.86, 'kite', 1.5, 0], [6.2, 0.3, 'bird', 0.9, 0.05], [7.5, 0.75, 'cloud', 0.8, -0.008],
  [8.5, 0.12, 'balloon', 2.2, 0.004], [9.6, 0.45, 'cloud', 0.9, 0.01], [10.5, 0.88, 'cloud', 0.6, 0.012], [11.3, 0.7, 'bird', 0.8, -0.06],
  [12.4, 0.2, 'cloud', 1, -0.01], [13.6, 0.85, 'balloon', 1.9, -0.005], [15, 0.2, 'plane', 2.6, 0.035], [16.2, 0.8, 'cloud', 0.6, 0.015],
  [18.5, 0.12, 'sat', 1.5, 0.006], [20, 0.88, 'planet', 1.8, 0], [21.5, 0.2, 'rocket', 1.9, 0.004], [23.5, 0.86, 'sat', 1.3, -0.006], [24.5, 0.12, 'planet', 1.3, 0],
];

// view: { W,H,u, scroll(px: 땅이 아래로 내려간 만큼), alt, groundY, t }
export function drawSky(g, v) {
  const { W, H, u, scroll, alt, groundY, t } = v;
  const [a, b] = tone(alt);
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, a); sky.addColorStop(1, b);
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const night = clamp((alt - 14) / 5, 0, 1);
  if (night > 0) {
    g.fillStyle = '#fff';
    for (let i = 0; i < 90; i++) {
      const x = ((i * 137.5) % 100) / 100 * W, y = (((i * 61.8) % 100) / 100 * H + scroll * 0.12) % H;
      g.globalAlpha = night * (0.45 + 0.5 * Math.sin(t * 2 + i)); const r = H * (i % 7 ? 0.0018 : 0.0035);
      g.beginPath(); g.arc(x, y, Math.max(0.8, r), 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }
  drawTown(g, v);
  // 멀리 있는 것들은 천천히 지나감 (0.55배)
  for (const [h, x, kind, s, sp] of THINGS) {
    const y = groundY - (h + 1.6) * u * 0.55 * 1.5 + scroll * 0.55 - H * 0.12;
    const px = sp ? (((x + sp * t) % 1.4) + 1.4) % 1.4 - 0.2 : x;
    if (y < -3 * u || y > H + 3 * u) continue;
    const show = clamp((alt - h + 7) / 1.5, 0, 1); if (show <= 0) continue;
    g.globalAlpha = show;
    thing(g, kind, px * W, y + Math.sin(t * 0.8 + h) * u * 0.1, s * u, sp < 0 ? -1 : 1, t);
    g.globalAlpha = 1;
  }
}

let town = null, townSrc = null;
function drawTown(g, { W, H, scroll, groundY }) {
  const im = ART.town;
  if (!im) {
    if (scroll > H) return;
    g.fillStyle = '#8be05f'; g.fillRect(0, groundY - H * 0.1 + scroll, W, H); return;
  }
  if (townSrc !== im) {
    // 위쪽을 스르르 투명하게 해서 하늘 색과 이어지게
    town = document.createElement('canvas'); town.width = im.naturalWidth; town.height = im.naturalHeight; townSrc = im;
    const c = town.getContext('2d'); c.drawImage(im, 0, 0); c.globalCompositeOperation = 'destination-in';
    const m = c.createLinearGradient(0, 0, 0, town.height * 0.3); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, '#000'); c.fillStyle = m; c.fillRect(0, 0, town.width, town.height);
  }
  const k = Math.max(W / town.width, H / town.height), w = town.width * k, h = town.height * k;
  const y = H - h + scroll; if (y > H) return;
  g.drawImage(town, (W - w) / 2, y, w, h);
}

function pic(g, fr, s) { const w = s, h = s * fr.h / fr.w; g.drawImage(fr.cv, -w / 2, -h / 2, w, h); }
function thing(g, kind, x, y, s, dir, t) {
  if (kind === 'cloud') { cloud(g, x, y, s); return; }
  g.save(); g.translate(x, y);
  const art = { bird: ART.sky?.[2], balloon: ART.sky?.[3], plane: ART.sky?.[4], kite: ART.sky?.[5], planet: ART.space?.[1], rocket: ART.space?.[2], sat: ART.space?.[3] }[kind];
  if (dir < 0) g.scale(-1, 1);
  if (art) { pic(g, art, s * 1.2); g.restore(); return; }
  g.strokeStyle = INK; g.lineWidth = Math.max(1.5, s * 0.035); g.lineJoin = g.lineCap = 'round';
  const p = (fill, f) => { g.beginPath(); f(); g.fillStyle = fill; g.fill(); g.stroke(); };
  if (kind === 'bird') {
    const f = Math.sin(t * 9) * 0.28;
    p('#fff', () => g.ellipse(0, 0, s * 0.3, s * 0.2, 0, 0, TAU)); p('#ffb01f', () => { g.moveTo(s * 0.27, -s * 0.06); g.lineTo(s * 0.45, 0); g.lineTo(s * 0.27, s * 0.06); });
    p('#e6f3ff', () => { g.moveTo(s * 0.08, -s * 0.04); g.quadraticCurveTo(-s * 0.05, -s * (0.1 + f) * 1.8, -s * 0.28, -s * f * 1.8); g.quadraticCurveTo(-s * 0.14, s * 0.06, s * 0.08, -s * 0.04); });
    g.fillStyle = INK; g.beginPath(); g.arc(s * 0.16, -s * 0.05, s * 0.03, 0, TAU); g.fill();
  } else if (kind === 'balloon') {
    p('#ff5148', () => g.arc(0, -s * 0.15, s * 0.36, 0, TAU));
    g.save(); g.beginPath(); g.arc(0, -s * 0.15, s * 0.36, 0, TAU); g.clip(); g.fillStyle = '#ffc928'; g.beginPath(); g.ellipse(0, -s * 0.15, s * 0.14, s * 0.37, 0, 0, TAU); g.fill(); g.stroke(); g.restore();
    g.beginPath(); g.moveTo(-s * 0.2, s * 0.15); g.lineTo(-s * 0.09, s * 0.33); g.moveTo(s * 0.2, s * 0.15); g.lineTo(s * 0.09, s * 0.33); g.stroke(); p('#c98545', () => g.rect(-s * 0.11, s * 0.32, s * 0.22, s * 0.15));
  } else if (kind === 'kite') {
    g.rotate(Math.sin(t * 1.5) * 0.15); p('#ffc928', () => { g.moveTo(0, -s * 0.4); g.lineTo(s * 0.28, 0); g.lineTo(0, s * 0.4); g.lineTo(-s * 0.28, 0); g.closePath(); }); p('#3aa0ff', () => { g.moveTo(0, -s * 0.4); g.lineTo(s * 0.28, 0); g.lineTo(0, 0); g.closePath(); });
    g.beginPath(); g.moveTo(0, s * 0.4); g.quadraticCurveTo(s * 0.2, s * 0.6, 0, s * 0.8); g.quadraticCurveTo(-s * 0.2, s, 0, s * 1.2); g.stroke();
  } else if (kind === 'plane') plane(g, s);
  else if (kind === 'planet') { p('#ffb35c', () => g.arc(0, 0, s * 0.3, 0, TAU)); g.strokeStyle = INK; g.lineWidth = s * 0.13; g.beginPath(); g.ellipse(0, 0, s * 0.52, s * 0.14, -0.3, -0.15, Math.PI + 0.15); g.stroke(); g.strokeStyle = '#ffe17a'; g.lineWidth = s * 0.07; g.stroke(); }
  else if (kind === 'rocket') {
    g.rotate(0.35); p('#ffc928', () => { g.moveTo(-s * 0.1, s * 0.36); g.lineTo(0, s * (0.6 + 0.08 * Math.sin(t * 30))); g.lineTo(s * 0.1, s * 0.36); });
    p('#ff5148', () => { g.moveTo(-s * 0.15, s * 0.1); g.lineTo(-s * 0.32, s * 0.38); g.lineTo(s * 0.32, s * 0.38); g.lineTo(s * 0.15, s * 0.1); }); p('#fff', () => { g.moveTo(0, -s * 0.5); g.quadraticCurveTo(s * 0.3, -s * 0.1, s * 0.16, s * 0.36); g.lineTo(-s * 0.16, s * 0.36); g.quadraticCurveTo(-s * 0.3, -s * 0.1, 0, -s * 0.5); }); p('#3aa0ff', () => g.arc(0, -s * 0.08, s * 0.09, 0, TAU));
  } else { g.rotate(-0.3); p('#3aa0ff', () => g.rect(-s * 0.5, -s * 0.1, s * 0.3, s * 0.2)); p('#3aa0ff', () => g.rect(s * 0.2, -s * 0.1, s * 0.3, s * 0.2)); p('#fff', () => g.rect(-s * 0.16, -s * 0.16, s * 0.32, s * 0.32)); p('#ffc928', () => g.arc(0, -s * 0.24, s * 0.1, Math.PI, 0)); }
  g.restore();
}
function plane(g, s) {
  const p = (fill, f) => { g.beginPath(); f(); g.fillStyle = fill; g.fill(); g.stroke(); };
  p('#3aa0ff', () => { g.moveTo(-s * 0.42, -s * 0.03); g.lineTo(-s * 0.55, -s * 0.24); g.lineTo(-s * 0.42, -s * 0.24); g.lineTo(-s * 0.26, -s * 0.06); });
  p('#fff', () => g.ellipse(0, 0, s * 0.5, s * 0.13, 0, 0, TAU));
  p('#3aa0ff', () => { g.moveTo(s * 0.1, s * 0.02); g.lineTo(-s * 0.16, s * 0.24); g.lineTo(-s * 0.28, s * 0.24); g.lineTo(-s * 0.12, s * 0.02); g.closePath(); });
  g.fillStyle = '#86c8ff'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(-s * 0.2 + i * s * 0.11, -s * 0.035, s * 0.028, 0, TAU); g.fill(); }
}

// 도착한 곳의 친구. goal: 'cloud' | 'plane' | 'moon', k: 나타난 정도 0~1, s: 크기(px)
export function drawGoal(g, goal, x, y, s, k, t) {
  const i = { cloud: 0, plane: 1, moon: 2 }[goal], hop = Math.abs(Math.sin(t * 5)) * s * 0.05;
  g.save(); g.translate(x, y);
  if (goal === 'moon') {
    const R = s * 0.95, mo = ART.space?.[0];
    g.fillStyle = 'rgba(255,240,170,0.18)'; g.beginPath(); g.arc(0, 0, R * 1.18, 0, TAU); g.fill();
    if (mo) pic(g, mo, R * 2); else {
      g.fillStyle = '#ffe682'; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); g.strokeStyle = INK; g.lineWidth = s * 0.03; g.stroke();
      g.fillStyle = '#f5cf55'; for (const [a, b, r] of [[-0.55, -0.3, 0.16], [0.5, -0.5, 0.12], [0.62, 0.25, 0.18], [-0.45, 0.5, 0.13], [0, -0.75, 0.08]]) { g.beginPath(); g.arc(a * R, b * R, r * R, 0, TAU); g.fill(); }
    }
  } else if (goal === 'cloud') { cloud(g, 0, s * 0.35, s * 0.62); }
  else if (!ART.friends) { g.lineWidth = s * 0.03; g.strokeStyle = INK; g.lineJoin = 'round'; g.save(); g.translate(0, s * 0.35); plane(g, s * 2.3); g.restore(); }
  const e = clamp(k * 1.6 - 0.5, 0, 1), pop = e < 1 ? e * (2 - e) : 1;
  const fr = (hop > s * 0.02 && ART.friends?.[i + 3]) || ART.friends?.[i]; // 폴짝 뛸 때는 눈 감고 웃는 그림
  g.translate(0, s * (goal === 'moon' ? 0.05 : -0.1) - hop); g.scale(pop, pop);
  if (fr) pic(g, fr, s * (goal === 'plane' ? 1.9 : 1.05)); else friend(g, goal, s * 0.62, t);
  g.restore();
}
// 코드로 그린 친구: 구름 병아리 · 조종사 곰 · 달토끼 (두 팔 만세)
function friend(g, goal, s, t) {
  const col = { cloud: '#ffe169', plane: '#c98a55', moon: '#ffffff' }[goal], w = Math.sin(t * 10) * 0.2;
  g.strokeStyle = INK; g.lineWidth = s * 0.05; g.lineJoin = g.lineCap = 'round';
  const el = (fill, x, y, a, b, r = 0) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x * s, y * s, a * s, b * s, r, 0, TAU); g.fill(); g.stroke(); };
  el(col, -0.42, -0.02, 0.1, 0.24, -0.5 + w); el(col, 0.42, -0.02, 0.1, 0.24, 0.5 - w);
  if (goal === 'moon') { el(col, -0.16, -0.72, 0.1, 0.32, -0.12); el(col, 0.16, -0.72, 0.1, 0.32, 0.12); g.fillStyle = '#ffb3b3'; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * 0.16 * s, -0.7 * s, 0.045 * s, 0.2 * s, d * 0.12, 0, TAU); g.fill(); } }
  if (goal === 'plane') { el(col, -0.28, -0.5, 0.12, 0.12); el(col, 0.28, -0.5, 0.12, 0.12); }
  el(col, 0, 0.3, 0.32, 0.3); el(col, 0, -0.18, 0.4, 0.36);
  if (goal === 'plane') { g.strokeStyle = '#6b3b1c'; g.lineWidth = s * 0.07; g.beginPath(); g.arc(0, -0.2 * s, 0.38 * s, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); g.strokeStyle = INK; g.lineWidth = s * 0.045; for (const d of [-1, 1]) { g.fillStyle = '#bfe9ff'; g.beginPath(); g.arc(d * 0.14 * s, -0.42 * s, 0.1 * s, 0, TAU); g.fill(); g.stroke(); } }
  g.fillStyle = g.strokeStyle = '#2a2233'; g.lineWidth = s * 0.045;
  for (const d of [-1, 1]) { g.beginPath(); g.arc(d * 0.16 * s, -0.17 * s, 0.055 * s, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
  if (goal === 'cloud') { g.fillStyle = '#ff9434'; g.beginPath(); g.moveTo(-0.08 * s, -0.1 * s); g.lineTo(0.08 * s, -0.1 * s); g.lineTo(0, 0.01 * s); g.fill(); } else { g.beginPath(); g.arc(0, -0.1 * s, 0.09 * s, 0.1, Math.PI - 0.1); g.closePath(); g.fill(); }
  g.fillStyle = 'rgba(255,110,110,0.5)'; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * 0.27 * s, -0.08 * s, 0.06 * s, 0.04 * s, 0, 0, TAU); g.fill(); }
}
