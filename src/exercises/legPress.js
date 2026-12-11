import { angleAt } from '../geometry.js';

// Leg press 45°: profondità = 180 - angolo del ginocchio (anca-ginocchio-caviglia).
export const TARGET_KNEE_DEG = 95; // ginocchio a ~90° in basso
export const LOCKOUT_KNEE_DEG = 172; // oltre = ginocchia bloccate in alto
export const MIN_ECCENTRIC_MS = 1200; // discesa di almeno ~1,5–2"

export const legPress = Object.freeze({
  id: 'leg-press',
  name: 'Leg press',
  cameraHint: 'Telefono di lato, all’altezza del sedile. Devono vedersi anca, ginocchio e caviglia.',
  engine: { restMax: 35, activeMin: 60 },
  lift: 'fromPeak',

  required(side) {
    return [side.HIP, side.KNEE, side.ANKLE];
  },

  measure(lm, side) {
    const knee = angleAt(lm[side.HIP], lm[side.KNEE], lm[side.ANKLE]);
    return { depth: 180 - knee, knee };
  },

  liveLabel(m) {
    return `Ginocchio ${Math.round(m.knee)}°`;
  },

  evaluate(rep) {
    const feedback = [];
    const bottomKnee = 180 - rep.peakDepth;

    if (bottomKnee > TARGET_KNEE_DEG + 10) {
      feedback.push({ level: 'warn', msg: `Poco profonda: ginocchio a ${Math.round(bottomKnee)}°`, speech: 'scendi di più' });
    } else {
      feedback.push({ level: 'ok', msg: `Profondità ok (${Math.round(bottomKnee)}°)` });
    }

    if (rep.eccentricMs < MIN_ECCENTRIC_MS) {
      feedback.push({ level: 'warn', msg: `Discesa veloce (${(rep.eccentricMs / 1000).toFixed(1)}")`, speech: 'scendi più lento' });
    }

    const topKnee = Math.max(...rep.samples.map((s) => s.knee).filter(Number.isFinite));
    if (topKnee > LOCKOUT_KNEE_DEG) {
      feedback.push({ level: 'warn', msg: 'Ginocchia bloccate in alto', speech: 'non bloccare le ginocchia' });
    }
    return feedback;
  },
});
