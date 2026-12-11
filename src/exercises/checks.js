// Controlli riutilizzabili su una ripetizione. Ogni controllo restituisce un avviso oppure null.
// msg può essere una stringa o una funzione che riceve il valore misurato (già arrotondato).

const finite = (values) => values.filter(Number.isFinite);
const text = (msg, value) => (typeof msg === 'function' ? msg(Math.round(value)) : msg);
const warn = (msg, value, speech) => ({ level: 'warn', msg: text(msg, value), speech });

/** Al picco del movimento il valore deve essere al massimo `limit`. */
export function peakAtMost(key, limit, msg, speech) {
  return (rep) => (rep.peak[key] > limit ? warn(msg, rep.peak[key], speech) : null);
}

/** Al picco del movimento il valore deve essere almeno `limit`. */
export function peakAtLeast(key, limit, msg, speech) {
  return (rep) => (rep.peak[key] < limit ? warn(msg, rep.peak[key], speech) : null);
}

/** Al picco, `a` deve stare almeno a `margin` sotto `b` nell'immagine (y cresce verso il basso). */
export function peakLowerThan(a, b, margin, msg, speech) {
  return (rep) => (rep.peak[a] < rep.peak[b] + margin ? warn(msg, rep.peak[a], speech) : null);
}

/** Nella posizione di partenza il valore massimo deve arrivare almeno a `limit` (es. braccia distese). */
export function restReachesAtLeast(key, limit, msg, speech) {
  return (rep) => {
    const values = finite(rep.restBefore.map((s) => s[key]));
    if (!values.length) return null;
    const best = Math.max(...values);
    return best < limit ? warn(msg, best, speech) : null;
  };
}

/** Nella posizione di partenza il valore minimo deve scendere almeno a `limit` (es. allungamento). */
export function restReachesAtMost(key, limit, msg, speech) {
  return (rep) => {
    const values = finite(rep.restBefore.map((s) => s[key]));
    if (!values.length) return null;
    const best = Math.min(...values);
    return best > limit ? warn(msg, best, speech) : null;
  };
}

/** Escursione del valore durante la ripetizione: non deve superare `limit` (stabilità). */
export function rangeAtMost(key, limit, msg, speech) {
  return (rep) => {
    const values = finite(rep.samples.map((s) => s[key]));
    if (values.length < 2) return null;
    const range = Math.max(...values) - Math.min(...values);
    return range > limit ? warn(msg, range, speech) : null;
  };
}

/** Escursione del valore durante la ripetizione: deve essere almeno `limit` (ampiezza). */
export function rangeAtLeast(key, limit, msg, speech) {
  return (rep) => {
    const values = finite(rep.samples.map((s) => s[key]));
    if (values.length < 2) return null;
    const range = Math.max(...values) - Math.min(...values);
    return range < limit ? warn(msg, range, speech) : null;
  };
}

// Per andata e ritorno si misura il movimento vero, senza la pausa in fondo (riseMs / fallMs).
// Quel tratto copre circa il 60–75% dell'escursione, quindi le soglie (pensate per la fase intera)
// si riducono in proporzione. Verificato su una serie reale di alzate posteriori (11/12).
const MOVEMENT_PHASE = Object.freeze({ eccentricMs: 'riseMs', concentricMs: 'fallMs' });
const MOVEMENT_SCALE = 0.75;

/** Durata minima di una fase: 'eccentricMs' (partenza→picco), 'concentricMs' (picco→fine), 'durationMs'. */
export function phaseAtLeast(phase, ms, msg, speech) {
  return (rep) => {
    const movement = rep[MOVEMENT_PHASE[phase]];
    const value = movement ?? rep[phase];
    const limit = movement == null ? ms : ms * MOVEMENT_SCALE;
    if (value >= limit) return null;
    const label = typeof msg === 'function' ? msg(value) : `${msg} (${(value / 1000).toFixed(1)}")`;
    return { level: 'warn', msg: label, speech };
  };
}

/** Esegue i controlli; se nessuno segnala qualcosa, la ripetizione è pulita. */
export function evaluateWith(checks) {
  return (rep) => {
    const warnings = checks.map((check) => check(rep)).filter(Boolean);
    return warnings.length ? warnings : [{ level: 'ok', msg: 'Ripetizione pulita' }];
  };
}
