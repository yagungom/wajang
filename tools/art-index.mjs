// assets/index.json (있는 그림 목록) 다시 만들기: node tools/art-index.mjs — 그림을 넣거나 뺀 뒤 한 번 돌리기
import { readdirSync, writeFileSync } from 'node:fs';
const out = [];
for (const d of ['bg', 'block', 'fx', 'sky']) {
  let fs = []; try { fs = readdirSync(`assets/${d}`); } catch { /* 폴더 없음 */ }
  for (const f of fs) if (/\.webp$/.test(f) || (/\.png$/.test(f) && !fs.includes(f.replace(/png$/, 'webp')))) out.push(`assets/${d}/${f}`);
}
writeFileSync('assets/index.json', JSON.stringify(out.sort(), null, 1) + '\n');
console.log(out.length, '개');
