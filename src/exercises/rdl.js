import { angleAt, angleFromVertical } from '../geometry.js';

// Stacchi a gambe tese (RDL): profondità = inclinazione del busto (anca→spalla) dalla verticale.
export const MIN_KNEE_DEG = 135; // ginocchia sotto questo angolo = troppo piegate (diventa uno squat)
export const MIN_ECCENTRIC_MS = 1500; // discesa controllata 2–3"
export const WRIST_MARGIN = 0.02; // tolleranza in coordinate normalizzate

export const rdl = Object.freeze({
  id: 'rdl',
  name: 'Stacchi gambe tese',
  cameraHint: 'Telefono di lato, all’altezza dell’anca, a 3–4 m. Tutto il corpo e il bilanciere in vista.',
  engine: { restMax: 20, activeMin: 40 },
  lift: 'fromPeak',

  required(side) {
    return [side.SHOULDER, side.HIP, side.KNEE, side.ANKLE, side.WRIST];
  },

  measure(lm, side) {
    const torso = angleFromVertical(lm[side.HIP], lm[side.SHOULDER]);
    const knee = angleAt(lm[side.HIP], lm[side.KNEE], lm[side.ANKLE]);
    return { depth: torso, torso, knee, wristY: lm[side.WRIST].y, kneeY: lm[side.KNEE].y };
  },

  liveLabel(m) {
    return `Busto ${Math.round(m.torso)}° · ginocchio ${Math.round(m.knee)}°`;
  },

  evaluate(rep) {
    const feedback = [];
    const minKnee = Math.min(...rep.samples.map((s) => s.knee).filter(Number.isFinite));

    if (minKnee < MIN_KNEE_DEG) {
      feedback.push({
        level: 'warn',
        msg: `Ginocchia troppo piegate (${Math.round(minKnee)}°)`,
        speech: 'anca indietro, ginocchia quasi tese',
      });
    }

    const handsBelowKnee = rep.peak.wristY >= rep.peak.kneeY - WRIST_MARGIN;
    if (!handsBelowKnee) {
      feedback.push({ level: 'warn', msg: 'Poca ampiezza: mani sopra il ginocchio', speech: 'scendi fino a sotto il ginocchio' });
    } else {
      feedback.push({ level: 'ok', msg: `Ampiezza ok (busto ${Math.round(rep.peakDepth)}°)` });
    }

    if (rep.eccentricMs < MIN_ECCENTRIC_MS) {
      feedback.push({ level: 'warn', msg: `Discesa veloce (${(rep.eccentricMs / 1000).toFixed(1)}")`, speech: 'discesa più lenta' });
    }
    return feedback;
  },
});
