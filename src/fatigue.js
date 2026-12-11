// Stima della fatica dalla velocità: quando la fase di spinta/tirata rallenta rispetto alle prime
// ripetizioni, mancano poche ripetizioni al cedimento (velocity loss). Usa la durata della fase
// concentrica come misura della velocità: con la stessa escursione, più tempo = più lento.

const BASELINE_REPS = 2; // le prime ripetizioni danno la velocità di riferimento

// Dal rallentamento percentuale alla stima delle ripetizioni rimaste (valori indicativi).
const RIR_STEPS = Object.freeze([
  { loss: 40, rir: 0, label: 'RIR 0' },
  { loss: 25, rir: 1, label: 'RIR ~1' },
  { loss: 15, rir: 2, label: 'RIR ~2' },
  { loss: -Infinity, rir: 3, label: 'RIR 3+' },
]);

const ALERTS = Object.freeze([
  { loss: 40, msg: 'Vicino al cedimento', speech: 'vicino al cedimento' },
  { loss: 25, msg: 'Ultime 1–2 ripetizioni', speech: 'ancora una o due' },
]);

const MIN_LIFT_MS = 250; // sotto è un errore di misura, non una spinta vera

/** Durata della fase in cui il muscolo spinge o tira, senza pause. lift: 'toPeak' | 'fromPeak'. */
export function liftDuration(rep, lift = 'toPeak') {
  const pick = lift === 'fromPeak' ? rep.fallMs ?? rep.concentricMs : rep.riseMs ?? rep.eccentricMs;
  return pick >= MIN_LIFT_MS ? pick : NaN;
}

/** Stima del RIR da un rallentamento percentuale. */
export function rirFromLoss(lossPct) {
  return RIR_STEPS.find((s) => lossPct >= s.loss);
}

/**
 * Segue le ripetizioni di una serie.
 * push(liftMs) → { lossPct, rir, alert } — alert solo la prima volta che si supera una soglia.
 */
export function createFatigueMonitor() {
  let reps = [];
  let highest = -Infinity; // soglia più alta già annunciata

  function push(liftMs) {
    if (!(liftMs > 0)) return { lossPct: null, rir: null, alert: null };
    reps = [...reps, liftMs];
    if (reps.length <= BASELINE_REPS) return { lossPct: null, rir: null, alert: null };

    const baseline = Math.min(...reps.slice(0, BASELINE_REPS));
    const lossPct = Math.max(0, (1 - baseline / liftMs) * 100);
    const reached = ALERTS.find((a) => lossPct >= a.loss) ?? null;
    const alert = reached && reached.loss > highest ? reached : null;
    if (alert) highest = alert.loss;
    return { lossPct: Math.round(lossPct), rir: rirFromLoss(lossPct), alert };
  }

  return {
    push,
    reset() {
      reps = [];
      highest = -Infinity;
    },
    /** Stima a fine serie: rallentamento dell'ultima ripetizione. */
    get final() {
      if (reps.length <= BASELINE_REPS) return null;
      const baseline = Math.min(...reps.slice(0, BASELINE_REPS));
      const lossPct = Math.max(0, (1 - baseline / reps[reps.length - 1]) * 100);
      return { lossPct: Math.round(lossPct), rir: rirFromLoss(lossPct) };
    },
  };
}
