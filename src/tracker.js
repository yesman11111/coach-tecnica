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

// "In posizione": si conta solo dopo che il busto è rimasto fermo per un attimo (telefono appoggiato,
// persona sistemata). Un salto improvviso o un buco lungo (telefono mosso, persona cambiata) scarta la
// ripetizione in corso e chiede di nuovo di mettersi in posizione.
export const READY_MS = 500;
export const STILL_TOL = 0.04;
export const JUMP_TOL = 0.15;
export const GAP_MS = 1500;
const PICK_WINDOW_MS = 3000;
const PICK_MARGIN = 15;

export const APPROACH_RATIO = 1.6; // busto molto più grande di durante la serie = vieni verso il telefono

function anchorPoint(lm, s) {
  const sh = lm[s.SHOULDER];
  const hip = lm[s.HIP];
  if (hip && (hip.visibility ?? 1) >= 0.5) {
    return { x: (sh.x + hip.x) / 2, y: (sh.y + hip.y) / 2, size: Math.hypot(sh.x - hip.x, sh.y - hip.y) };
  }
  return { x: sh.x, y: sh.y, size: NaN };
}

const median = (v) => {
  const s = [...v].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : NaN;
};

/** Readiness: fermo per READY_MS prima di contare; salti e buchi lo azzerano. */
function createReadiness() {
  let ready = false;
  let still = [];
  let since = null; // da quando è fermo
  let last = null;
  return {
    /** @returns {'ready'|'waiting'|'lost'} lost = era pronto e ha perso la posizione */
    update(p, t) {
      const jumped = last && (t - last.t > GAP_MS || Math.hypot(p.x - last.x, p.y - last.y) > JUMP_TOL);
      last = { ...p, t };
      if (jumped) {
        const wasReady = ready;
        ready = false;
        still = [last];
        since = t;
        return wasReady ? 'lost' : 'waiting';
      }
      if (ready) return 'ready';
      still = [...still.filter((q) => t - q.t <= READY_MS), last];
      const mx = still.reduce((s, q) => s + q.x, 0) / still.length;
      const my = still.reduce((s, q) => s + q.y, 0) / still.length;
      const calm = still.every((q) => Math.hypot(q.x - mx, q.y - my) <= STILL_TOL);
      if (!calm || since === null) {
        still = [last];
        since = t;
      }
      ready = t - since >= READY_MS;
      return ready ? 'ready' : 'waiting';
    },
    reset() {
      ready = false;
      still = [];
      since = null;
      last = null;
    },
  };
}

/** Sceglie la misura che si muove davvero (es. il braccio che lavora nelle alzate a un braccio). */
function createPicker(pick) {
  if (!pick) return null;
  let history = [];
  let current = null;
  const range = (key) => {
    const v = history.map((h) => h[key]).filter(Number.isFinite);
    return v.length ? Math.max(...v) - Math.min(...v) : 0;
  };
  return {
    apply(metrics, t) {
      history = [...history.filter((h) => t - h.t <= PICK_WINDOW_MS), { t, ...metrics }];
      const ranked = [...pick.from].sort((a, b) => range(b) - range(a));
      if (!current && range(ranked[0]) > PICK_MARGIN) current = ranked[0];
      else if (current && ranked[0] !== current && range(ranked[0]) > range(current) + PICK_MARGIN) current = ranked[0];
      // finché nessuno si è mosso vale il più basso: a riposo il braccio che lavorerà è giù
      const value = current ? metrics[current] : Math.min(...pick.from.map((k) => metrics[k]).filter(Number.isFinite));
      return { ...metrics, ...Object.fromEntries(pick.to.map((k) => [k, value])) };
    },
    reset() {
      history = [];
      current = null;
    },
  };
}

export function createTracker(exercise, { seed = null } = {}) {
  const engine = createRepEngine(exercise.engine);
  const smoothers = new Map();
  const adaptive = exercise.adaptive ? createAdaptiveDepth(exercise.adaptive.minRange, seed) : null;
  const readiness = createReadiness();
  const picker = createPicker(exercise.pick);
  let side = null;
  let sizes = []; // grandezza del busto durante le ripetizioni contate
  let finished = false; // a serie iniziata, vieni verso il telefono: non si conta più (es. altri dopo di te)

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
   * @returns {{ visible: boolean, ready?: boolean, finished?: boolean, metrics?: object, rep?: object|null }}
   */
  function update(landmarks, t) {
    if (!landmarks) return { visible: false };
    side = chooseSide(landmarks);
    if (!isVisible(landmarks, exercise.required(side))) return { visible: false };

    const anchor = anchorPoint(landmarks, side);
    const position = readiness.update(anchor, t);
    if (position === 'lost') engine.abort();
    if (engine.count > 0 && anchor.size > APPROACH_RATIO * median(sizes)) {
      finished = true;
      engine.abort();
    }

    const raw = smoothAll(exercise.measure(landmarks, side));
    const smoothed = picker ? picker.apply(raw, t) : raw;
    const metrics = adaptive ? { ...smoothed, depthRaw: smoothed.depth, depth: adaptive.next(smoothed.depth) } : smoothed;
    if (finished) return { visible: true, ready: false, finished, metrics, rep: null };
    if (position !== 'ready') return { visible: true, ready: false, metrics, rep: null };
    if (Number.isFinite(anchor.size)) sizes = [...sizes.slice(-300), anchor.size];
    const done = engine.push({ t, ...metrics });
    const rep = done ? { ...done, feedback: exercise.evaluate(done) } : null;
    return { visible: true, ready: true, metrics, rep };
  }

  return {
    update,
    reset() {
      engine.reset();
      smoothers.clear();
      adaptive?.reset();
      readiness.reset();
      picker?.reset();
      side = null;
      sizes = [];
      finished = false;
    },
    get count() {
      return engine.count;
    },
  };
}
