// Taratura personale: dalle ripetizioni pulite impara la TUA escursione abituale per ogni esercizio.
// Poi avvisa quando una ripetizione è nettamente più corta del solito, e fa partire subito il
// conteggio adattivo (polpacci, croci…) senza dover "imparare" alla prima ripetizione.

export const CALIBRATION_KEY = 'coach-tecnica:calibration:v1';
const MIN_SAMPLES = 6; // ripetizioni pulite prima che la taratura si attivi
const MAX_SAMPLES = 40; // si tengono le più recenti: segue i progressi
const SHORT_ROM_RATIO = 0.8; // sotto l'80% dell'escursione abituale → avviso
const MIN_ROM = 8; // in gradi; gli esercizi adattivi passano la loro soglia (es. larghezze di spalle)

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/** Escursione della ripetizione sulla profondità "grezza" (prima della normalizzazione adattiva). */
export function repRange(samples) {
  const values = samples.map((s) => (Number.isFinite(s.depthRaw) ? s.depthRaw : s.depth)).filter(Number.isFinite);
  if (values.length < 2) return null;
  const low = Math.min(...values);
  const high = Math.max(...values);
  return { rom: high - low, low, high };
}

export function createCalibration(storage = globalThis.localStorage) {
  function read() {
    try {
      const parsed = JSON.parse(storage?.getItem(CALIBRATION_KEY) ?? '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (err) {
      console.warn('Taratura illeggibile, riparto da zero', err);
      return {};
    }
  }

  function write(data) {
    try {
      storage.setItem(CALIBRATION_KEY, JSON.stringify(data));
    } catch (err) {
      console.warn('Taratura non salvata', err);
    }
  }

  return {
    /** Aggiunge le ripetizioni pulite di una serie. reps: [{ clean, range: {rom,low,high} }] */
    learn(exerciseId, reps, at = new Date().toISOString(), minRom = MIN_ROM) {
      const fresh = reps
        .filter((r) => r.clean && r.range && r.range.rom >= minRom)
        .map((r) => ({ ...r.range, at }));
      if (!fresh.length) return;
      const data = read();
      const samples = [...(data[exerciseId]?.samples ?? []), ...fresh].slice(-MAX_SAMPLES);
      write({ ...data, [exerciseId]: { samples } });
    },

    /** null finché non ci sono abbastanza ripetizioni pulite. */
    profile(exerciseId) {
      const samples = read()[exerciseId]?.samples ?? [];
      if (samples.length < MIN_SAMPLES) return { ready: false, count: samples.length, needed: MIN_SAMPLES };
      return {
        ready: true,
        count: samples.length,
        rom: median(samples.map((s) => s.rom)),
        low: median(samples.map((s) => s.low)),
        high: median(samples.map((s) => s.high)),
      };
    },

    /** Toglie i campioni la cui data soddisfa la condizione (es. le prove di oggi). */
    forgetWhere(atPredicate) {
      const data = read();
      const next = Object.fromEntries(
        Object.entries(data).map(([id, v]) => [id, { samples: (v.samples ?? []).filter((s) => !atPredicate(s.at)) }]),
      );
      write(next);
    },

    reset(exerciseId) {
      const data = read();
      const { [exerciseId]: _removed, ...rest } = data;
      write(rest);
    },
  };
}

/** Avviso personale: ripetizione molto più corta della tua escursione abituale. */
export function personalRomWarning(profile, range) {
  if (!profile?.ready || !range) return null;
  if (range.rom >= profile.rom * SHORT_ROM_RATIO) return null;
  const pct = Math.round((1 - range.rom / profile.rom) * 100);
  return { level: 'warn', msg: `Più corta del tuo solito (−${pct}%)`, speech: 'più ampia, come al solito' };
}
