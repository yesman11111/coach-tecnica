// Collega i landmark di ogni frame all'esercizio: scelta del lato, smussatura, conteggio e valutazione.

import { pickSide, isVisible, createSmoother, LM } from './geometry.js';
import { createRepEngine } from './repEngine.js';

const SIDE_SWITCH_MARGIN = 1; // il lato cambia solo se l'altro è nettamente più visibile

/**
 * Profondità normalizzata 0–100 sul range osservato nella serie: serve agli esercizi in cui
 * l'angolo assoluto dipende dall'inquadratura (polpacci, croci, crunch…). Finché il movimento
 * osservato è più piccolo di minRange resta a 0, così i piccoli assestamenti non contano.
 */
export function createAdaptiveDepth(minRange, seed = null) {
  // seed: escursione abituale dalla taratura personale, così si conta già dalla prima ripetizione
  let min = seed ? seed.low : Infinity;
  let max = seed ? seed.high : -Infinity;
  return {
    next(raw) {
      if (!Number.isFinite(raw)) return NaN;
      min = Math.min(min, raw);
      max = Math.max(max, raw);
      const range = max - min;
      return range < minRange ? 0 : ((raw - min) / range) * 100;
    },
    reset() {
      min = seed ? seed.low : Infinity;
      max = seed ? seed.high : -Infinity;
    },
  };
}

function sideScore(landmarks, side) {
  return [side.SHOULDER, side.HIP, side.KNEE, side.ANKLE, side.ELBOW, side.WRIST]
    .map((i) => landmarks[i]?.visibility ?? 0)
    .reduce((s, v) => s + v, 0);
}

export function createTracker(exercise, { seed = null } = {}) {
  const engine = createRepEngine(exercise.engine);
  const smoothers = new Map();
  const adaptive = exercise.adaptive ? createAdaptiveDepth(exercise.adaptive.minRange, seed) : null;
  let side = null;

  function smoothAll(metrics) {
    return Object.fromEntries(
      Object.entries(metrics).map(([key, value]) => {
        if (!smoothers.has(key)) smoothers.set(key, createSmoother(0.45));
        return [key, Number.isFinite(value) ? smoothers.get(key)(value) : NaN];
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

    const smoothed = smoothAll(exercise.measure(landmarks, side));
    const metrics = adaptive ? { ...smoothed, depthRaw: smoothed.depth, depth: adaptive.next(smoothed.depth) } : smoothed;
    const done = engine.push({ t, ...metrics });
    const rep = done ? { ...done, feedback: exercise.evaluate(done) } : null;
    return { visible: true, metrics, rep };
  }

  return {
    update,
    reset() {
      engine.reset();
      smoothers.clear();
      adaptive?.reset();
      side = null;
    },
    get count() {
      return engine.count;
    },
  };
}
