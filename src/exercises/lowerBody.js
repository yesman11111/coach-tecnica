// Esercizi per le gambe e il core (oltre a leg press e stacchi, che hanno file propri).

import { defineExercise, deg, HINT } from './define.js';
import { sideAngles, frontKnee, legPair, REQ } from './measures.js';
import { byFrontLeg } from '../sides.js';
import { peakAtMost, peakAtLeast, restReachesAtLeast, rangeAtMost, rangeAtLeast, phaseAtLeast } from './checks.js';

export const lunge = defineExercise({
  id: 'lunge',
  name: 'Affondi',
  hint: `${HINT.sideLegs} Fai prima tutte le ripetizioni con la sinistra, poi con la destra.`,
  required: REQ.leg,
  measure(lm, s) {
    const front = frontKnee(lm);
    return { depth: 180 - front, front, torso: sideAngles(lm, s).torso, ...legPair(lm) };
  },
  engine: { restMax: 30, activeMin: 60 },
  lift: 'fromPeak',
  bilateral: byFrontLeg(),
  live: (m) => `Ginocchio avanti ${deg(m.front)}`,
  checks: [
    peakAtMost('front', 100, (v) => `Poco profondo: ginocchio a ${v}°`, 'scendi di più'),
    peakAtMost('torso', 25, (v) => `Busto inclinato (${v}°)`, 'busto dritto'),
    phaseAtLeast('eccentricMs', 1000, 'Discesa veloce', 'scendi più lento'),
  ],
});

export const legExtension = defineExercise({
  id: 'leg-extension',
  name: 'Leg extension',
  hint: HINT.sideLegs,
  required: REQ.leg,
  measure(lm, s) {
    const { knee } = sideAngles(lm, s);
    return { depth: knee - 90, knee };
  },
  engine: { restMax: 20, activeMin: 55 },
  live: (m) => `Ginocchio ${deg(m.knee)}`,
  checks: [
    peakAtLeast('knee', 160, (v) => `Non estendi del tutto (${v}°)`, 'estendi completamente'),
    phaseAtLeast('concentricMs', 1500, 'Ritorno veloce', 'scendi lento'),
  ],
});

export const legCurl = defineExercise({
  id: 'leg-curl',
  name: 'Leg curl seduto',
  hint: HINT.sideLegs,
  required: REQ.leg,
  measure(lm, s) {
    const { knee } = sideAngles(lm, s);
    return { depth: 180 - knee, knee };
  },
  engine: { restMax: 35, activeMin: 70 },
  live: (m) => `Ginocchio ${deg(m.knee)}`,
  checks: [
    peakAtMost('knee', 85, (v) => `Poca chiusura (${v}°)`, 'porta il tallone più sotto'),
    restReachesAtLeast('knee', 150, (v) => `Gambe non distese all’inizio (${v}°)`, 'distendi bene le gambe'),
    phaseAtLeast('concentricMs', 1500, 'Ritorno veloce', 'risali lento'),
  ],
});

function calf(id, name) {
  return defineExercise({
    id,
    name,
    hint: HINT.feet,
    required: REQ.foot,
    measure(lm, s) {
      const { ankle } = sideAngles(lm, s);
      return { depth: ankle, ankle };
    },
    adaptive: { minRange: 12 },
    live: (m) => `Caviglia ${deg(m.ankle)}`,
    checks: [
      rangeAtLeast('ankle', 20, (v) => `Poca ampiezza (${v}°)`, 'più ampiezza, su e giù completi'),
      phaseAtLeast('durationMs', 1800, 'Ripetizione veloce', 'più lento, pausa in basso'),
    ],
  });
}

export const calfStanding = calf('calf-standing', 'Calf in piedi');
export const calfPress = calf('calf-press', 'Calf press');

export const cableCrunch = defineExercise({
  id: 'cable-crunch',
  name: 'Crunch ai cavi',
  hint: 'Telefono di lato, all’altezza del busto da inginocchiato: devono vedersi spalla, anca e ginocchio.',
  required: REQ.trunk,
  measure(lm, s) {
    const { hip } = sideAngles(lm, s);
    return { depth: 180 - hip, hip };
  },
  adaptive: { minRange: 15 },
  live: (m) => `Anca ${deg(m.hip)}`,
  checks: [
    rangeAtLeast('hip', 25, (v) => `Poca ampiezza (${v}°)`, 'arrotola di più il busto'),
    phaseAtLeast('concentricMs', 1200, 'Ritorno veloce', 'risali lento'),
  ],
});

export const pallof = defineExercise({
  id: 'pallof',
  name: 'Pallof press',
  hint: HINT.side,
  required: REQ.armTorso,
  measure(lm, s) {
    const { elbow, torso } = sideAngles(lm, s);
    return { depth: elbow, elbow, torso };
  },
  engine: { restMax: 110, activeMin: 145 },
  live: (m) => `Gomito ${deg(m.elbow)}`,
  checks: [
    peakAtLeast('elbow', 155, (v) => `Braccia non distese (${v}°)`, 'distendi bene le braccia'),
    rangeAtMost('torso', 10, (v) => `Busto che si muove (${v}°)`, 'busto fermo'),
    phaseAtLeast('durationMs', 2500, 'Troppo veloce', 'tieni due secondi fuori'),
  ],
});
