// Registra la serie con lo scheletro disegnato sopra, per rivederla a fine serie.
// Video e scheletro vengono uniti su un canvas ridotto, poi MediaRecorder ne fa un file.

const MAX_WIDTH = 540; // basta per rivedere la tecnica e tiene il file leggero
const FPS = 30;
const BITRATE = 1_500_000; // ~11 MB al minuto a 540p: basta per rivedere la tecnica
const MIME_CANDIDATES = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];

export function recordingSupported() {
  return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function';
}

function pickMime() {
  return MIME_CANDIDATES.find((m) => MediaRecorder.isTypeSupported?.(m)) ?? '';
}

/** Estensione del file in base al formato registrato. */
export function fileExtension(mime) {
  return mime.includes('mp4') ? 'mp4' : 'webm';
}

/**
 * @param {HTMLVideoElement} video  sorgente
 * @param {HTMLCanvasElement} overlay  scheletro già disegnato
 */
export function createSetRecorder(video, overlay) {
  if (!recordingSupported()) return null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const mime = pickMime();
  const chunks = [];
  let recorder = null;
  let startedAt = 0;

  function sizeCanvas() {
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 480;
    const scale = Math.min(1, MAX_WIDTH / vw);
    canvas.width = Math.round(vw * scale);
    canvas.height = Math.round(vh * scale);
  }

  return {
    /** t0: stesso orologio dei tempi delle ripetizioni (performance.now()). */
    start(t0) {
      sizeCanvas();
      const stream = canvas.captureStream(FPS);
      recorder = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: BITRATE });
      recorder.addEventListener('dataavailable', (e) => {
        if (e.data?.size) chunks.push(e.data);
      });
      recorder.start(1000);
      startedAt = t0;
    },
    drawFrame() {
      if (!recorder || recorder.state !== 'recording') return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      if (overlay.width) ctx.drawImage(overlay, 0, 0, canvas.width, canvas.height);
    },
    /** @returns {Promise<{ url: string, mime: string, startedAt: number } | null>} */
    stop() {
      if (!recorder || recorder.state === 'inactive') return Promise.resolve(null);
      return new Promise((resolve) => {
        recorder.addEventListener('stop', () => {
          const type = recorder.mimeType || mime || 'video/mp4';
          if (!chunks.length) {
            resolve(null);
            return;
          }
          const blob = new Blob(chunks, { type });
          resolve({ url: URL.createObjectURL(blob), blob, mime: type, startedAt, size: blob.size });
        }, { once: true });
        recorder.stop();
      });
    },
  };
}

/** Ripetizione peggiore: quella con più avvisi; a parità, la più lenta in fase di spinta. */
export function worstRep(reps) {
  const warned = reps.filter((r) => r.feedback.some((f) => f.level === 'warn'));
  if (!warned.length) return null;
  const score = (r) => r.feedback.filter((f) => f.level === 'warn').length;
  return warned.reduce((worst, r) => {
    if (score(r) !== score(worst)) return score(r) > score(worst) ? r : worst;
    return (r.liftMs ?? 0) > (worst.liftMs ?? 0) ? r : worst;
  });
}

/** Secondo del video in cui iniziare a rivedere una ripetizione (mezzo secondo prima). */
export function seekTime(rep, startedAt) {
  return Math.max(0, (rep.startT - startedAt) / 1000 - 0.5);
}
