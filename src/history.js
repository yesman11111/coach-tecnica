// Storico delle serie salvato sul telefono (localStorage), con l'andamento per esercizio.

export const HISTORY_KEY = 'coach-tecnica:history:v1';
const MAX_ENTRIES = 3000;

/** 1RM stimato (Epley). Solo con carico e ripetizioni validi. */
export function estimateOneRepMax(load, reps) {
  if (!(load > 0) || !(reps > 0)) return null;
  return Math.round(load * (1 + reps / 30) * 10) / 10;
}

function isValidEntry(e) {
  return e && typeof e.exerciseId === 'string' && typeof e.at === 'string' && Number.isFinite(e.reps);
}

export function createHistory(storage = globalThis.localStorage) {
  function read() {
    try {
      const raw = storage?.getItem(HISTORY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter(isValidEntry) : [];
    } catch (err) {
      console.warn('Storico illeggibile, riparto da zero', err);
      return [];
    }
  }

  return {
    all: read,
    /** @returns {boolean} false se il salvataggio non è riuscito (memoria piena, modalità privata). */
    add(entry) {
      if (!isValidEntry(entry)) throw new Error('Serie non valida');
      const next = [...read(), entry].slice(-MAX_ENTRIES);
      try {
        storage.setItem(HISTORY_KEY, JSON.stringify(next));
        return true;
      } catch (err) {
        console.warn('Storico non salvato', err);
        return false;
      }
    },
    forExercise(exerciseId) {
      return read().filter((e) => e.exerciseId === exerciseId);
    },
    clear() {
      storage.removeItem(HISTORY_KEY);
    },
  };
}

const dayKey = (iso) => iso.slice(0, 10);

/**
 * Andamento per seduta: miglior 1RM stimato (o ripetizioni se a corpo libero), ripetizioni totali.
 * @returns {Array<{ date: string, value: number, unit: 'kg'|'rip', sets: number, totalReps: number }>}
 */
export function progressByDay(entries) {
  const byDay = new Map();
  for (const e of entries) {
    const key = dayKey(e.at);
    byDay.set(key, [...(byDay.get(key) ?? []), e]);
  }
  const hasLoad = entries.some((e) => e.load > 0);
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, sets]) => {
      const value = hasLoad
        ? Math.max(0, ...sets.map((s) => estimateOneRepMax(s.load, s.reps) ?? 0))
        : Math.max(0, ...sets.map((s) => s.reps));
      return { date, value, unit: hasLoad ? 'kg' : 'rip', sets: sets.length, totalReps: sets.reduce((a, s) => a + s.reps, 0) };
    });
}

/** "11/12" */
export function shortDate(isoDay) {
  const [, m, d] = isoDay.split('-');
  return `${Number(d)}/${Number(m)}`;
}
