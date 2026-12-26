// 몸 인식 엔진 (MediaPipe Pose Landmarker lite) — 관절 + 사람 모양(방을 지우고 사람만 오려 내기용)
// 엔진·모델은 이 사이트에 같이 들어 있어 외부 서버를 부르지 않습니다.
// 개인정보: 카메라 영상은 이 기기 안에서만 처리되고 저장·전송되지 않습니다.
import { mergeMasks } from './cutout.js';

export async function createEngine(cfg, progress) {
  progress?.('몸 인식 준비 중… (처음 한 번만 조금 걸려요)');
  const mod = await import(cfg.bundleUrl);
  const fileset = await mod.FilesetResolver.forVisionTasks(cfg.wasmBase);
  const make = (delegate) => mod.PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: cfg.model, delegate },
    runningMode: 'VIDEO', numPoses: cfg.maxPeople || 3, outputSegmentationMasks: true,
    minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  let poser, delegate = 'GPU';
  try { poser = await make('GPU'); } catch (e) { delegate = 'CPU'; poser = await make('CPU'); }
  let lastTs = -1;
  return {
    delegate,
    // people: 사람마다 관절 33개 × (x, y, 보이는 정도), 0~1 화면 비율. mask: 사람들 모양을 합친 그림(ImageData) 또는 null
    detect(src) {
      let ts = performance.now(); if (ts <= lastTs) ts = lastTs + 1; lastTs = ts;
      const r = poser.detectForVideo(src, ts);
      const people = (r.landmarks || []).map((lm) => {
        const a = new Float32Array(99);
        for (let i = 0; i < 33; i++) { a[i * 3] = lm[i].x; a[i * 3 + 1] = lm[i].y; a[i * 3 + 2] = lm[i].visibility ?? 1; }
        return a;
      });
      return { people, mask: mergeMasks(null, r.segmentationMasks, src.width, src.height) };
    },
  };
}
