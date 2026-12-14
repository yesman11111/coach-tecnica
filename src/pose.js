// Caricamento di MediaPipe Pose Landmarker (versione fissata) con fallback GPU → CPU.

const VERSION = '0.10.14';
const CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}`;
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';

export async function loadPoseLandmarker() {
  const { PoseLandmarker, FilesetResolver } = await import(`${CDN}/vision_bundle.mjs`);
  const fileset = await FilesetResolver.forVisionTasks(`${CDN}/wasm`);
  const options = (delegate) => ({
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: 'VIDEO',
    numPoses: 2, // con più persone in palestra: l'app si aggancia a te (vedi person.js)
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
  try {
    return await PoseLandmarker.createFromOptions(fileset, options('GPU'));
  } catch (gpuError) {
    console.warn('GPU non disponibile, uso la CPU', gpuError);
    return PoseLandmarker.createFromOptions(fileset, options('CPU'));
  }
}

/** Collegamenti dello scheletro da disegnare (solo braccia, busto e gambe). */
export const SKELETON = Object.freeze([
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28],
]);
