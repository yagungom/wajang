// 몸 인식 엔진 (MediaPipe Pose Landmarker lite) — 관절 + 사람 모양(배경 바꾸기용)
// 엔진·모델은 이 사이트에 같이 들어 있어 외부 서버를 부르지 않습니다.
// 개인정보: 카메라 영상은 이 기기 안에서만 처리되고 저장·전송되지 않습니다.

export async function createEngine(cfg, progress) {
  progress?.('몸 인식 준비 중… (처음 한 번만 조금 걸려요)');
  const mod = await import(cfg.bundleUrl);
  const fileset = await mod.FilesetResolver.forVisionTasks(cfg.wasmBase);
  const make = (delegate) => mod.PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: cfg.model, delegate },
    runningMode: 'VIDEO', numPoses: cfg.maxPeople || 4, outputSegmentationMasks: !!cfg.masks,
    minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  let poser, delegate = 'GPU', masks = !!cfg.masks;
  try { poser = await make('GPU'); } catch { delegate = 'CPU'; poser = await make('CPU'); }
  let lastTs = -1;
  return {
    delegate,
    // 느린 기기에서는 사람 모양 오리기를 끄고 관절만 봄
    async setMasks(on) { if (on === masks) return; masks = on; await poser.setOptions({ outputSegmentationMasks: on }); },
    // people: 사람마다 관절 33개 × (x, y, 보이는 정도), 0~1 화면 비율
    // mask: 모든 사람 모양을 합친 그림 (사람 = 불투명), 가로세로 절반 크기
    detect(src) {
      let ts = performance.now(); if (ts <= lastTs) ts = lastTs + 1; lastTs = ts;
      const out = { people: [], mask: null };
      const r = poser.detectForVideo(src, ts);
      out.people = (r.landmarks || []).map((lm) => {
        const a = new Float32Array(99);
        for (let i = 0; i < 33; i++) { a[i * 3] = lm[i].x; a[i * 3 + 1] = lm[i].y; a[i * 3 + 2] = lm[i].visibility ?? 1; }
        return a;
      });
      const ms = masks ? r.segmentationMasks : null;
      if (ms?.length) {
        const w = ms[0].width, h = ms[0].height, mw = w >> 1, mh = h >> 1;
        const im = new ImageData(mw, mh), d = im.data;
        for (const m of ms) {
          const f = m.getAsFloat32Array();
          for (let y = 0, o = 3; y < mh; y++) for (let x = 0, p = y * 2 * w; x < mw; x++, p += 2, o += 4) {
            const v = f[p];
            if (v > 0.3) { const a = v > 0.7 ? 255 : (v - 0.3) * 637; if (a > d[o]) d[o] = a; }
          }
        }
        out.mask = im;
      }
      ms?.forEach((m) => m.close());
      return out;
    },
  };
}
