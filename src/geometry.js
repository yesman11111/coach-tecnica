// Geometria sui landmark di MediaPipe Pose (coordinate normalizzate, y verso il basso).

export const LM = Object.freeze({
  NOSE: 0,
  LEFT: Object.freeze({ EAR: 7, SHOULDER: 11, ELBOW: 13, WRIST: 15, HIP: 23, KNEE: 25, ANKLE: 27, HEEL: 29, FOOT: 31 }),
  RIGHT: Object.freeze({ EAR: 8, SHOULDER: 12, ELBOW: 14, WRIST: 16, HIP: 24, KNEE: 26, ANKLE: 28, HEEL: 30, FOOT: 32 }),
});

const RAD_TO_DEG = 180 / Math.PI;

/** Angolo in gradi nel vertice b del triangolo a-b-c (0..180). */
export function angleAt(a, b, c) {
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const n1 = Math.hypot(v1x, v1y);
  const n2 = Math.hypot(v2x, v2y);
  if (n1 === 0 || n2 === 0) return NaN;
  const cos = (v1x * v2x + v1y * v2y) / (n1 * n2);
  return Math.acos(Math.min(1, Math.max(-1, cos))) * RAD_TO_DEG;
}

/** Inclinazione del segmento from→to rispetto alla verticale verso l'alto (0 = dritto in piedi). */
export function angleFromVertical(from, to) {
  const dx = to.x - from.x;
  const dy = from.y - to.y; // y dell'immagine cresce verso il basso
  if (dx === 0 && dy === 0) return NaN;
  return Math.abs(Math.atan2(dx, dy)) * RAD_TO_DEG;
}

/** Sceglie il lato del corpo più visibile alla camera. */
export function pickSide(landmarks) {
  const score = (side) =>
    [side.SHOULDER, side.HIP, side.KNEE, side.ANKLE, side.ELBOW, side.WRIST]
      .map((i) => landmarks[i]?.visibility ?? 0)
      .reduce((s, v) => s + v, 0);
  return score(LM.LEFT) >= score(LM.RIGHT) ? LM.LEFT : LM.RIGHT;
}

/** true se tutti i landmark indicati sono visibili oltre la soglia. */
export function isVisible(landmarks, indices, threshold = 0.5) {
  return indices.every((i) => (landmarks[i]?.visibility ?? 0) >= threshold);
}

/** Media esponenziale: restituisce una funzione che smussa i valori in ingresso. */
export function createSmoother(alpha = 0.4) {
  let last = null;
  return (value) => {
    if (!Number.isFinite(value)) return last;
    last = last === null ? value : last + alpha * (value - last);
    return last;
  };
}
