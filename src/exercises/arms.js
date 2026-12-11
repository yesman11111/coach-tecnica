// Bicipiti e tricipiti.

import { defineExercise, deg, HINT } from './define.js';
import { sideAngles, elbowPair, REQ } from './measures.js';
import { byMovement } from '../sides.js';

const FLEX = byMovement('elbowL', 'elbowR', { better: 'lower', label: 'gomito' });
const EXTEND = byMovement('elbowL', 'elbowR', { better: 'higher', label: 'gomito' });
import { peakAtMost, peakAtLeast, restReachesAtLeast, restReachesAtMost, rangeAtMost, phaseAtLeast } from './checks.js';

function curl(id, name, { checkTorso = true } = {}) {
  return defineExercise({
    id,
    name,
    hint: HINT.side + HINT.arms,
    required: REQ.armTorso,
    measure(lm, s) {
      const { elbow, upperArm, torso } = sideAngles(lm, s);
      return { depth: 180 - elbow, elbow, upperArm, torso, ...elbowPair(lm) };
    },
    engine: { restMax: 30, activeMin: 80 },
    bilateral: FLEX,
    live: (m) => `Gomito ${deg(m.elbow)}`,
    checks: [
      peakAtMost('elbow', 60, (v) => `Chiusura incompleta (${v}°)`, 'chiudi di più'),
      restReachesAtLeast('elbow', 150, (v) => `Braccio non disteso in basso (${v}°)`, 'distendi completamente'),
      rangeAtMost('upperArm', 20, (v) => `Gomiti che si spostano (${v}°)`, 'gomiti fermi'),
      ...(checkTorso ? [rangeAtMost('torso', 10, (v) => `Slancio col busto (${v}°)`, 'niente slancio')] : []),
      phaseAtLeast('concentricMs', 1500, 'Discesa veloce', 'scendi lento'),
    ],
  });
}

export const cableCurl = curl('cable-curl', 'Curl ai cavi');
export const hammerCurl = curl('hammer-curl', 'Hammer curl');
export const spiderCurl = curl('spider-curl', 'Curl su panca inclinata', { checkTorso: false });

export const frenchPress = defineExercise({
  id: 'french-press',
  name: 'French press ai cavi',
  hint: HINT.side + HINT.arms,
  required: REQ.armTorso,
  measure(lm, s) {
    const { elbow, upperArm } = sideAngles(lm, s);
    return { depth: elbow, elbow, upperArm, ...elbowPair(lm) };
  },
  engine: { restMax: 100, activeMin: 135 },
  bilateral: EXTEND,
  live: (m) => `Gomito ${deg(m.elbow)}`,
  checks: [
    peakAtLeast('elbow', 160, (v) => `Non estendi del tutto (${v}°)`, 'estendi completamente'),
    restReachesAtMost('elbow', 75, (v) => `Poco allungamento (${v}°)`, 'allunga di più dietro la testa'),
    rangeAtMost('upperArm', 20, (v) => `Gomiti che si muovono (${v}°)`, 'gomiti fermi'),
    phaseAtLeast('concentricMs', 1500, 'Ritorno veloce', 'torna lento'),
  ],
});

function pushdown(id, name) {
  return defineExercise({
    id,
    name,
    hint: HINT.side + HINT.arms,
    required: REQ.armTorso,
    measure(lm, s) {
      const { elbow, upperArm, torso } = sideAngles(lm, s);
      return { depth: elbow, elbow, upperArm, torso, ...elbowPair(lm) };
    },
    engine: { restMax: 110, activeMin: 140 },
    bilateral: EXTEND,
    live: (m) => `Gomito ${deg(m.elbow)}`,
    checks: [
      peakAtLeast('elbow', 160, (v) => `Non estendi del tutto (${v}°)`, 'estendi completamente'),
      rangeAtMost('upperArm', 15, (v) => `Gomiti che si staccano (${v}°)`, 'gomiti attaccati ai fianchi'),
      rangeAtMost('torso', 15, (v) => `Ti pieghi col busto (${v}°)`, 'busto fermo'),
      phaseAtLeast('concentricMs', 1200, 'Risalita veloce', 'risali controllato'),
    ],
  });
}

export const pushdownRope = pushdown('pushdown-rope', 'Pushdown alla corda');
export const pushdownBar = pushdown('pushdown-bar', 'Pushdown con barra');
