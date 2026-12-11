// "Invia al coach": video della serie + file dati (misure e punti del corpo di ogni fotogramma).
// Su iPhone apre il foglio di condivisione: "Salva su File" → iCloud Drive › Coach tecnica,
// cartella che il coach legge dal Mac. Senza condivisione di file, scarica i file.

export const KEY_POINTS = Object.freeze([0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32]);
const MAX_FRAMES = 9000; // ~5 minuti a 30 fps: basta per qualsiasi serie
const round = (v, digits) => (Number.isFinite(v) ? Number(v.toFixed(digits)) : null);

/** Fotogramma compatto: misure arrotondate + punti chiave [x, y, visibilità]. */
export function compactFrame(t, metrics, landmarks) {
  const m = Object.fromEntries(Object.entries(metrics ?? {}).map(([k, v]) => [k, round(v, 1)]));
  const lm = landmarks ? KEY_POINTS.map((i) => [round(landmarks[i].x, 3), round(landmarks[i].y, 3), round(landmarks[i].visibility ?? 0, 2)]) : null;
  return { t: Math.round(t), m, lm };
}

export function createFrameLog() {
  // array interno e privato: copiarlo a ogni fotogramma (30 al secondo) peserebbe sul telefono
  const frames = [];
  return {
    push(frame) {
      if (frames.length < MAX_FRAMES) frames.push(Object.freeze(frame));
    },
    get frames() {
      return frames.slice();
    },
    reset() {
      frames.length = 0;
    },
  };
}

/** "2026-12-14_leg-press_s1" */
export function setFileBase(exerciseId, setNumber, date = new Date()) {
  const y = date.getFullYear();
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${mo}-${d}_${hh}${mm}_${exerciseId}_s${setNumber}`;
}

/** Dati della serie: tutto relativo al primo fotogramma (t = 0). */
export function buildSetData(result, frames, meta) {
  const t0 = frames[0]?.t ?? 0;
  return {
    version: 1,
    app: 'coach-tecnica',
    at: meta.at,
    day: meta.day,
    exercise: { id: result.exerciseId, name: result.summary.exerciseName },
    setNumber: result.setNumber,
    load: result.load,
    target: meta.target ?? null,
    // secondo del video in cui cade il fotogramma t = 0
    videoOffsetSec: result.recording ? Math.max(0, (t0 - result.recording.startedAt) / 1000) : null,
    summary: { total: result.summary.total, clean: result.summary.clean, issues: result.summary.issues },
    compare: result.compare?.msg ?? null,
    fatigue: result.fatigue ?? null,
    sides: result.sides?.msg ?? null,
    reps: result.reps.map((r) => ({
      index: r.index,
      startMs: Math.round(r.startT - t0),
      liftMs: Math.round(r.liftMs),
      lossPct: r.lossPct,
      range: r.range ? { rom: round(r.range.rom, 1), low: round(r.range.low, 1), high: round(r.range.high, 1) } : null,
      feedback: r.feedback.map((f) => `${f.level}: ${f.msg}`),
    })),
    keyPoints: KEY_POINTS,
    frames: frames.map((f) => ({ ...f, t: f.t - t0 })),
  };
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * @returns {Promise<'shared'|'downloaded'|'cancelled'>}
 */
export async function sendToCoach({ base, data, video }) {
  const files = [new File([JSON.stringify(data)], `${base}.json`, { type: 'application/json' })];
  if (video?.blob) {
    const ext = video.mime.includes('mp4') ? 'mp4' : 'webm';
    files.unshift(new File([video.blob], `${base}.${ext}`, { type: video.blob.type || video.mime }));
  }
  if (navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files, title: `Serie ${base}` });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
      console.warn('Condivisione non riuscita, scarico i file', err);
    }
  }
  for (const f of files) download(f, f.name);
  return 'downloaded';
}
