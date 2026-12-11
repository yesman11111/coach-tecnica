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

const REACH_FRACTION = 0.9; // "arrivato in fondo" = 90% dell'escursione della ripetizione

// Profondità grezza se c'è (conteggio adattivo): durante la prima ripetizione quella normalizzata
// resta a 100 mentre il range si allarga, e il picco verrebbe preso troppo presto.
const rawDepth = (s) => (Number.isFinite(s.depthRaw) ? s.depthRaw : s.depth);

/**
 * Dati base di una ripetizione: picco e tempi.
 * - eccentricMs / concentricMs: partenza→picco e picco→fine (pause comprese)
 * - riseMs / fallMs: tempo per arrivare al 90% dell'escursione e per tornare indietro da lì,
 *   senza la pausa in fondo: è la misura giusta della velocità per la stima della fatica.
 */
export function summarize(samples) {
  const peak = samples.reduce((best, s) => (rawDepth(s) > rawDepth(best) ? s : best), samples[0]);
  const start = samples[0];
  const end = samples[samples.length - 1];
  const base = Math.min(rawDepth(start), rawDepth(end));
  const reach = base + REACH_FRACTION * (rawDepth(peak) - base);
  const near = samples.filter((s) => rawDepth(s) >= reach);
  const firstNear = near[0] ?? peak;
  const lastNear = near[near.length - 1] ?? peak;
  return {
    samples,
    peak,
    peakDepth: peak.depth,
    eccentricMs: peak.t - start.t,
    concentricMs: end.t - peak.t,
    durationMs: end.t - start.t,
    riseMs: firstNear.t - start.t,
    fallMs: end.t - lastNear.t,
  };
}
