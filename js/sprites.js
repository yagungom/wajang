// 그림 파일 불러오기 — GPT(Codex)가 그려 넣은 그림이 있으면 쓰고, 없으면 코드 그림(blocks.js·sky.js)을 씀
//  · 무엇을 어디에 그리는지: docs/PROMPTS.md
//  · 시트(3칸 × 2줄)는 칸마다 그림이 있는 곳만 잘라 씀. 흰 배경이면 가장자리 흰색을 자동으로 지움
//  · 파일은 .webp 를 먼저 찾고 없으면 .png. 없는 그림은 그냥 코드 그림 (일부만 넣어도 됨)
const SHEETS = {
  blocksA: 'assets/block/blocks-a',   // ① 빨강 ② 노랑 ③ 파랑 ④ 초록 ⑤ 주황 ⑥ 벽돌
  blocksB: 'assets/block/blocks-b',   // ① 선물 ② 치즈 ③ 수박 ④ 식빵 ⑤ 책 ⑥ 지붕
  sky: 'assets/sky/sky',              // ① 큰 구름 ② 작은 구름 ③ 새 ④ 열기구 ⑤ 비행기 ⑥ 연
  space: 'assets/sky/space',          // ① 달 ② 고리 행성 ③ 로켓 ④ 인공위성 ⑤ 별 무리 ⑥ 지구
  friends: 'assets/sky/friends',      // ① 구름 아기 ② 조종사 곰 ③ 달토끼 ④⑤⑥ 만세하는 모습
  parts: 'assets/block/parts',        // ① 수레 ② 낙하산 ③ 와장창 폭발 ④⑤⑥ 비움
  fx: 'assets/fx/fx',                 // ② 별 ③ 먼지 구름
  gloves: 'assets/fx/gloves',         // ①~④ 자리 색 손
};
export const ART = { town: null };
for (const k of Object.keys(SHEETS)) ART[k] = null;

// 아직 없는 그림을 찾느라 404 가 쌓이지 않게, 있는 파일 목록을 먼저 읽음 (tools/art-index.mjs 가 만듦)
async function fileList() {
  try { const r = await fetch('assets/index.json', { cache: 'no-cache' }); return r.ok ? new Set(await r.json()) : null; } catch { return null; }
}

function loadImg(base, have) {
  return new Promise((resolve) => {
    const exts = ['webp', 'png'].filter((e) => !have || have.has(`${base}.${e}`));
    const next = () => {
      const ext = exts.shift();
      if (!ext) { resolve(null); return; }
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = next;
      img.src = `${base}.${ext}`;
    };
    next();
  });
}

function toCanvas(img) {
  const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
  cv.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0);
  return cv;
}

// 흰 배경 → 가장자리에서 이어진 흰색만 투명하게 (캐릭터 안의 흰색은 그대로)
function clearWhiteBg(cv) {
  const { width: w, height: h } = cv, c = cv.getContext('2d', { willReadFrequently: true });
  const im = c.getImageData(0, 0, w, h), d = im.data;
  let clear = 0, n = 0;
  for (let x = 0; x < w; x += 7) for (const y of [0, h - 1]) { n++; if (d[(y * w + x) * 4 + 3] < 20) clear++; }
  if (clear / n > 0.5) return;
  const white = (i) => d[i + 3] > 0 && d[i] > 222 && d[i + 1] > 222 && d[i + 2] > 222 && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) < 26;
  const seen = new Uint8Array(w * h), stack = [];
  const push = (x, y) => { const p = y * w + x; if (!seen[p] && white(p * 4)) { seen[p] = 1; stack.push(p); } };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) {
    const p = stack.pop(), x = p % w, y = (p / w) | 0;
    d[p * 4 + 3] = 0;
    if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1);
  }
  c.putImageData(im, 0, 0);
}

// 3칸 × 2줄 → 6칸. 칸마다 그림이 있는 곳만 잘라냄
function slice(cv) {
  const W = cv.width, H = cv.height, cw = Math.floor(W / 3), ch = Math.floor(H / 2);
  const d = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const frames = [];
  for (let r = 0; r < 2; r++) for (let col = 0; col < 3; col++) {
    const x0 = col * cw, y0 = r * ch;
    let minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
    for (let y = y0; y < y0 + ch; y++) for (let x = x0; x < x0 + cw; x++) {
      if (d[(y * W + x) * 4 + 3] > 24) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    }
    if (maxX < 0) { frames.push(null); continue; }
    const fw = maxX - minX + 1, fh = maxY - minY + 1;
    const out = document.createElement('canvas'); out.width = fw; out.height = fh;
    out.getContext('2d').drawImage(cv, minX, minY, fw, fh, 0, 0, fw, fh);
    frames.push({ cv: out, w: fw, h: fh });
  }
  return frames;
}

export async function loadArt() {
  const have = await fileList();
  const jobs = Object.entries(SHEETS).map(async ([k, path]) => {
    const img = await loadImg(path, have);
    if (!img) return;
    const cv = toCanvas(img); clearWhiteBg(cv);
    ART[k] = slice(cv);
  });
  jobs.push(loadImg('assets/bg/town', have).then((img) => { ART.town = img; }));
  await Promise.all(jobs.map((p) => p.catch((e) => console.warn('그림 처리 실패', e))));
}
