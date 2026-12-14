// Conteggio ripetizioni con isteresi su un valore di "profondità" (più alto = più dentro il movimento).
// La posizione di riposo è quando depth < restMax; la ripetizione parte quando depth supera activeMin
// e si chiude quando torna sotto restMax. Le soglie diverse evitano doppi conteggi dovuti al rumore.
// Due correzioni dalle serie reali (14/12):
// - ripetizioni attaccate: se tra due ripetizioni non torni del tutto sotto restMax (telefono storto,
//   ginocchia non distese), la valle a metà escursione separa comunque le due ripetizioni;
// - movimenti lunghissimi (sedersi, sistemare il telefono, entrare in inquadratura) non sono ripetizioni;
// - si comincia a contare solo dopo averti visto nella posizione di partenza (gambe distese, braccia giù…).

const SPLIT_FRACTION = 0.5; // valle e risalita di almeno metà escursione = nuova ripetizione

/**
 * @param {{ restMax: number, activeMin: number, minRepMs?: number, maxRepMs?: number }} config
 */
export function createRepEngine({ restMax, activeMin, minRepMs = 600, maxRepMs = 8000 }) {
  if (!(activeMin > restMax)) throw new Error('activeMin deve essere maggiore di restMax');
  const minAmplitude = activeMin - restMax;

  let state = 'rest';
  let repSamples = [];
  let restSamples = []; // solo frame davvero a riposo (depth < restMax)
  let transition = []; // frame tra restMax e activeMin, prima di entrare nel movimento
  let valleyIdx = -1; // possibile valle tra due ripetizioni attaccate
  let armed = false; // si parte solo dalla posizione di partenza: prima va vista a riposo
  let count = 0;

  function emit(samples, restBefore) {
    const durationMs = samples[samples.length - 1].t - samples[0].t;
    if (durationMs < minRepMs || durationMs > maxRepMs) return null; // rumore o non è una ripetizione
    count += 1;
    return { index: count, ...summarize(samples), restBefore };
  }

  /** Chiude la ripetizione alla valle se dopo la valle il movimento è ripartito. */
  function trySplit(sample) {
    const base = repSamples[0].depth;
    const peak = Math.max(...repSamples.map((s) => s.depth));
    const amp = peak - base;
    if (amp < minAmplitude) return null;
    const splitLevel = Math.min(activeMin, peak - SPLIT_FRACTION * amp);
    if (sample.depth <= splitLevel) {
      const last = repSamples.length - 1;
      if (valleyIdx < 0 || sample.depth < repSamples[valleyIdx].depth) valleyIdx = last;
      return null;
    }
    if (valleyIdx < 0) return null;
    const valley = repSamples[valleyIdx];
    if (sample.depth < activeMin || sample.depth < valley.depth + SPLIT_FRACTION * amp) return null;
    const done = repSamples.slice(0, valleyIdx + 1);
    repSamples = repSamples.slice(valleyIdx);
    valleyIdx = -1;
    return emit(done, restSamples);
  }

  /**
   * Aggiunge un frame. Restituisce la ripetizione completata, oppure null.
   * @param {{ t: number, depth: number, [k: string]: unknown }} sample
   */
  function push(sample) {
    if (!Number.isFinite(sample.depth)) return null;

    if (state === 'rest') {
      if (!armed) {
        if (sample.depth < restMax) {
          armed = true;
          restSamples = [sample];
        }
        return null;
      }
      if (sample.depth > activeMin) {
        state = 'active';
        // la ripetizione comincia dall'ultimo frame in cui si era ancora davvero a riposo
        const lastRest = restSamples[restSamples.length - 1];
        repSamples = [...(lastRest ? [lastRest] : []), ...transition, sample];
        transition = [];
        valleyIdx = -1;
      } else if (sample.depth < restMax) {
        restSamples = [...restSamples.slice(-120), sample];
        transition = [];
      } else {
        transition = [...transition, sample];
      }
      return null;
    }

    repSamples = [...repSamples, sample];
    if (sample.depth >= restMax) return trySplit(sample);

    const finished = repSamples;
    const restBefore = restSamples;
    state = 'rest';
    repSamples = [];
    restSamples = [sample];
    transition = [];
    valleyIdx = -1;
    return emit(finished, restBefore);
  }

  /** Scarta la ripetizione in corso (telefono mosso, persona persa) senza toccare il conteggio. */
  function abort() {
    state = 'rest';
    repSamples = [];
    restSamples = [];
    transition = [];
    valleyIdx = -1;
    armed = false;
  }

  function reset() {
    abort();
    count = 0;
  }

  return {
    push,
    abort,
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
