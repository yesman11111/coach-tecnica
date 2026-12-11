// Conteggio ripetizioni con isteresi su un valore di "profondità" (più alto = più dentro il movimento).
// La posizione di riposo è quando depth < restMax; la ripetizione parte quando depth supera activeMin
// e si chiude quando torna sotto restMax. Le soglie diverse evitano doppi conteggi dovuti al rumore.

/**
 * @param {{ restMax: number, activeMin: number, minRepMs?: number }} config
 */
export function createRepEngine({ restMax, activeMin, minRepMs = 600 }) {
  if (!(activeMin > restMax)) throw new Error('activeMin deve essere maggiore di restMax');

  let state = 'rest';
  let repSamples = [];
  let restSamples = []; // solo frame davvero a riposo (depth < restMax)
  let transition = []; // frame tra restMax e activeMin, prima di entrare nel movimento
  let count = 0;

  /**
   * Aggiunge un frame. Restituisce la ripetizione completata, oppure null.
   * @param {{ t: number, depth: number, [k: string]: unknown }} sample
   */
  function push(sample) {
    if (!Number.isFinite(sample.depth)) return null;

    if (state === 'rest') {
      if (sample.depth > activeMin) {
        state = 'active';
        // la ripetizione comincia dall'ultimo frame in cui si era ancora davvero a riposo
        const lastRest = restSamples[restSamples.length - 1];
        repSamples = [...(lastRest ? [lastRest] : []), ...transition, sample];
        transition = [];
      } else if (sample.depth < restMax) {
        restSamples = [...restSamples.slice(-120), sample];
        transition = [];
      } else {
        transition = [...transition, sample];
      }
      return null;
    }

    repSamples = [...repSamples, sample];
    if (sample.depth >= restMax) return null;

    const start = repSamples[0];
    const durationMs = sample.t - start.t;
    const finished = { samples: repSamples, restBefore: restSamples };
    state = 'rest';
    repSamples = [];
    restSamples = [sample];
    transition = [];
    if (durationMs < minRepMs) return null; // movimento troppo breve: rumore

    count += 1;
    return { index: count, ...summarize(finished.samples), restBefore: finished.restBefore };
  }

  function reset() {
    state = 'rest';
    repSamples = [];
    restSamples = [];
    transition = [];
    count = 0;
  }

  return {
    push,
    reset,
    get count() {
      return count;
    },
    get state() {
      return state;
    },
  };
}

/** Dati base di una ripetizione: picco di profondità e tempi di discesa/risalita. */
export function summarize(samples) {
  const peak = samples.reduce((best, s) => (s.depth > best.depth ? s : best), samples[0]);
  const start = samples[0];
  const end = samples[samples.length - 1];
  return {
    samples,
    peak,
    peakDepth: peak.depth,
    eccentricMs: peak.t - start.t,
    concentricMs: end.t - peak.t,
    durationMs: end.t - start.t,
  };
}
