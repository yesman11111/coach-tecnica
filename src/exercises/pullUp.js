import { angleAt, LM } from '../geometry.js';

// Trazioni: profondità = 180 - angolo del gomito (spalla-gomito-polso). Riposo = braccia distese.
export const FULL_EXTENSION_DEG = 155; // in basso il gomito deve superare questo angolo
export const CHIN_MARGIN = 0.02; // tolleranza naso/sbarra in coordinate normalizzate
export const MIN_DESCENT_MS = 1000; // discesa controllata

export const pullUp = Object.freeze({
  id: 'pull-up',
  name: 'Trazioni',
  cameraHint: 'Telefono di fronte o di lato, un po’ lontano: devono vedersi mani, testa e gomiti.',
  engine: { restMax: 30, activeMin: 70 },
  lift: 'toPeak',

  required(side) {
    return [LM.NOSE, side.SHOULDER, side.ELBOW, side.WRIST];
  },

  measure(lm, side) {
    const elbow = angleAt(lm[side.SHOULDER], lm[side.ELBOW], lm[side.WRIST]);
    return { depth: 180 - elbow, elbow, noseY: lm[LM.NOSE].y, wristY: lm[side.WRIST].y };
  },

  liveLabel(m) {
    return `Gomito ${Math.round(m.elbow)}°`;
  },

  evaluate(rep) {
    const feedback = [];

    const chinOverBar = rep.peak.noseY <= rep.peak.wristY + CHIN_MARGIN;
    if (!chinOverBar) {
      feedback.push({ level: 'warn', msg: 'Mento sotto la sbarra', speech: 'sali col mento sopra la sbarra' });
    } else {
      feedback.push({ level: 'ok', msg: 'Mento sopra la sbarra' });
    }

    const restElbows = rep.restBefore.map((s) => s.elbow).filter(Number.isFinite);
    const bottomElbow = restElbows.length ? Math.max(...restElbows) : NaN;
    if (Number.isFinite(bottomElbow) && bottomElbow < FULL_EXTENSION_DEG) {
      feedback.push({
        level: 'warn',
        msg: `Braccia non distese in basso (${Math.round(bottomElbow)}°)`,
        speech: 'distendi bene le braccia',
      });
    }

    if (rep.concentricMs < MIN_DESCENT_MS) {
      feedback.push({ level: 'warn', msg: `Discesa veloce (${(rep.concentricMs / 1000).toFixed(1)}")`, speech: 'scendi controllato' });
    }
    return feedback;
  },
});
