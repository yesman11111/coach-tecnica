// Collega i landmark di ogni frame all'esercizio: scelta del lato, smussatura, conteggio e valutazione.

import { pickSide, isVisible, createSmoother, LM } from './geometry.js';
import { createRepEngine } from './repEngine.js';

const SIDE_SWITCH_MARGIN = 1; // il lato cambia solo se l'altro è nettamente più visibile

function sideScore(landmarks, side) {
  return [side.SHOULDER, side.HIP, side.KNEE, side.ANKLE, side.ELBOW, side.WRIST]
    .map((i) => landmarks[i]?.visibility ?? 0)
    .reduce((s, v) => s + v, 0);
}

export function createTracker(exercise) {
  const engine = createRepEngine(exercise.engine);
  const smoothers = new Map();
  let side = null;

  function smoothAll(metrics) {
    return Object.fromEntries(
      Object.entries(metrics).map(([key, value]) => {
        if (!smoothers.has(key)) smoothers.set(key, createSmoother(0.45));
        return [key, smoothers.get(key)(value)];
      }),
    );
  }

  function chooseSide(landmarks) {
    const best = pickSide(landmarks);
    if (!side) return best;
    const other = side === LM.LEFT ? LM.RIGHT : LM.LEFT;
    return sideScore(landmarks, other) > sideScore(landmarks, side) + SIDE_SWITCH_MARGIN ? other : side;
  }

  /**
   * @returns {{ visible: boolean, metrics?: object, rep?: object|null }}
   */
  function update(landmarks, t) {
    if (!landmarks) return { visible: false };
    side = chooseSide(landmarks);
    if (!isVisible(landmarks, exercise.required(side))) return { visible: false };

    const metrics = smoothAll(exercise.measure(landmarks, side));
    const done = engine.push({ t, ...metrics });
    const rep = done ? { ...done, feedback: exercise.evaluate(done) } : null;
    return { visible: true, metrics, rep };
  }

  return {
    update,
    reset() {
      engine.reset();
      smoothers.clear();
      side = null;
    },
    get count() {
      return engine.count;
    },
  };
}
