// 별도 처리(Web Worker): 몸 인식을 여기서 돌려 화면(블록 움직임)이 끊기지 않게
// 개인정보: 카메라 영상은 이 기기 안에서만 처리되고 저장·전송되지 않습니다.
let engine = null;
self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'init') {
    try {
      const { createEngine } = await import('./pose-engine.js');
      engine = await createEngine(m.cfg, (msg) => self.postMessage({ type: 'progress', msg }));
      self.postMessage({ type: 'ready', delegate: engine.delegate });
    } catch (err) {
      self.postMessage({ type: 'error', message: String(err?.message || err) });
    }
  } else if (m.type === 'masks') {
    try { await engine?.setMasks(m.on); } catch { /* noop */ }
  } else if (m.type === 'frame' && engine) {
    let people = [], mask = null;
    try {
      const r = engine.detect(m.bitmap);
      people = r.people;
      if (r.mask) mask = await createImageBitmap(r.mask);
    } catch { /* 한 프레임 실패는 넘어감 */ }
    try { m.bitmap.close(); } catch { /* noop */ }
    self.postMessage({ type: 'result', people, mask, t: m.t }, [...people.map((a) => a.buffer), ...(mask ? [mask] : [])]);
  }
};
