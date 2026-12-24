// Spinte, tirate e spalle.

import { defineExercise, deg, HINT } from './define.js';
import { sideAngles, abductionPair, wristSpread, meanElbow, REQ } from './measures.js';
import {
  peakAtMost, peakAtLeast, peakLowerThan, restReachesAtLeast, rangeAtMost, phaseAtLeast,
} from './checks.js';

// ---------- spinte ----------
function press(id, name, bottomElbow) {
  return defineExercise({
    id,
    name,
    hint: HINT.side,
    required: REQ.arm,
    measure(lm, s) {
      const { elbow } = sideAngles(lm, s);
      return { depth: 180 - elbow, elbow };
    },
    engine: { restMax: 30, activeMin: 65 },
    lift: 'fromPeak',
    live: (m) => `Gomito ${deg(m.elbow)}`,
    checks: [
      peakAtMost('elbow', bottomElbow, (v) => `Discesa corta (gomito ${v}°)`, 'scendi di più, allunga il petto'),
      phaseAtLeast('eccentricMs', 1500, 'Discesa veloce', 'scendi più lento'),
    ],
  });
}

export const inclineCablePress = press('incline-cable-press', 'Panca inclinata ai cavi', 90);
export const chestPress = press('chest-press', 'Chest press', 95);

function cableFly(id, name) {
  return defineExercise({
    id,
    name,
    hint: HINT.front,
    required: REQ.bothArms,
    measure(lm) {
      const spread = wristSpread(lm);
      return { depth: -spread, spread, elbows: meanElbow(lm) };
    },
    adaptive: { minRange: 0.5 },
    live: (m) => `Apertura ${m.spread?.toFixed(1) ?? '–'}×`,
    checks: [
      peakAtMost('spread', 1.3, 'Le mani non si avvicinano abbastanza', 'chiudi fino a quasi toccare le mani'),
      rangeAtMost('elbows', 30, (v) => `Gomiti che si piegano (${v}°)`, 'braccia fisse, leggermente piegate'),
      phaseAtLeast('concentricMs', 1500, 'Apertura veloce', 'apri lento'),
    ],
  });
}

export const flies = cableFly('flies', 'Croci ai cavi');
export const lowHighFlies = cableFly('low-high-flies', 'Croci dal basso verso l’alto');

// ---------- spalle ----------
function lateralRaise(id, name) {
  return defineExercise({
    id,
    name,
    hint: HINT.front,
    required: REQ.bothArmsHips,
    // Nelle alzate a un braccio l'altro tiene la macchina a ~60°: conta il braccio che si muove.
    measure(lm, s) {
      const { abdL, abdR } = abductionPair(lm);
      const abd = Math.max(abdL, abdR);
      return { depth: abd, abd, abdL, abdR, torso: sideAngles(lm, s).torso };
    },
    pick: { from: ['abdL', 'abdR'], to: ['depth', 'abd'] },
    engine: { restMax: 30, activeMin: 60 },
    live: (m) => `Braccio ${deg(m.abd)}`,
    checks: [
      peakAtLeast('abd', 75, (v) => `Braccio basso (${v}°)`, 'sali fino alle spalle'),
      peakAtMost('abd', 105, (v) => `Troppo in alto (${v}°)`, 'fermati all’altezza delle spalle'),
      rangeAtMost('torso', 12, (v) => `Slancio col busto (${v}°)`, 'senza slancio'),
      phaseAtLeast('concentricMs', 1200, 'Discesa veloce', 'scendi lento'),
    ],
  });
}

export const lateralCable = lateralRaise('lateral-cable', 'Alzate laterali ai cavi');
export const lateralDumbbell = lateralRaise('lateral-dumbbell', 'Alzate laterali manubri');

function rearDelt(id, name) {
  return defineExercise({
    id,
    name,
    hint: HINT.back,
    required: REQ.bothArms,
    measure(lm) {
      const spread = wristSpread(lm);
      return { depth: spread, spread };
    },
    adaptive: { minRange: 0.5 },
    live: (m) => `Apertura ${m.spread?.toFixed(1) ?? '–'}×`,
    checks: [
      peakAtLeast('spread', 2.2, 'Apertura incompleta', 'apri di più le braccia'),
      phaseAtLeast('concentricMs', 1200, 'Ritorno veloce', 'torna lento'),
    ],
  });
}

export const reversePecDeck = rearDelt('reverse-pec-deck', 'Reverse pec deck');
export const rearDeltCable = rearDelt('rear-delt-cable', 'Alzate posteriori ai cavi');

// ---------- tirate ----------
function pulldown(id, name) {
  return defineExercise({
    id,
    name,
    hint: HINT.side,
    required: REQ.armTorso,
    measure(lm, s) {
      const { elbow, torso } = sideAngles(lm, s);
      return { depth: 180 - elbow, elbow, torso, wristY: lm[s.WRIST].y, shoulderY: lm[s.SHOULDER].y };
    },
    engine: { restMax: 30, activeMin: 70 },
    live: (m) => `Gomito ${deg(m.elbow)}`,
    checks: [
      restReachesAtLeast('elbow', 155, (v) => `Braccia non distese in alto (${v}°)`, 'allunga bene in alto'),
      peakLowerThan('wristY', 'shoulderY', -0.03, 'La barra non arriva al petto', 'porta la barra al petto'),
      rangeAtMost('torso', 20, (v) => `Dondoli col busto (${v}°)`, 'busto fermo'),
      phaseAtLeast('concentricMs', 1500, 'Risalita veloce', 'risali controllato'),
    ],
  });
}

export const latNeutral = pulldown('lat-neutral', 'Lat machine presa neutra');
export const latWide = pulldown('lat-wide', 'Lat machine presa larga');

function row(id, name, torsoLimit) {
  return defineExercise({
    id,
    name,
    hint: HINT.side,
    required: REQ.armTorso,
    measure(lm, s) {
      const { elbow, torso } = sideAngles(lm, s);
      return { depth: 180 - elbow, elbow, torso };
    },
    engine: { restMax: 30, activeMin: 75 },
    live: (m) => `Gomito ${deg(m.elbow)}`,
    checks: [
      peakAtMost('elbow', 85, (v) => `Tirata corta (gomito ${v}°)`, 'tira fino al petto'),
      restReachesAtLeast('elbow', 150, (v) => `Braccia non distese (${v}°)`, 'allunga bene le braccia'),
      rangeAtMost('torso', torsoLimit, (v) => `Busto che dondola (${v}°)`, 'busto fermo'),
      phaseAtLeast('concentricMs', 1500, 'Ritorno veloce', 'torna controllato'),
    ],
  });
}

export const cableRow = row('cable-row', 'Rematore al cavo presa larga', 15);
export const tBar = row('t-bar', 'T-bar chest supported', 10);

export const pullover = defineExercise({
  id: 'pullover',
  name: 'Pullover ai cavi',
  hint: HINT.side,
  required: REQ.armTorso,
  measure(lm, s) {
    const { shoulder, elbow, torso } = sideAngles(lm, s);
    return { depth: 180 - shoulder, shoulder, elbow, torso };
  },
  engine: { restMax: 50, activeMin: 100 },
  live: (m) => `Spalla ${deg(m.shoulder)}`,
  checks: [
    peakAtMost('shoulder', 35, (v) => `Non arrivi alle cosce (${v}°)`, 'porta le mani fino alle cosce'),
    rangeAtMost('elbow', 25, (v) => `Gomiti che si piegano (${v}°)`, 'braccia fisse'),
    rangeAtMost('torso', 15, (v) => `Busto che si muove (${v}°)`, 'busto fermo'),
    phaseAtLeast('concentricMs', 1500, 'Ritorno veloce', 'torna lento'),
  ],
});
