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
    /** Toglie le serie che soddisfano la condizione; restituisce quante ne ha tolte. */
    removeWhere(predicate) {
      const all = read();
      const keep = all.filter((e) => !predicate(e));
      storage.setItem(HISTORY_KEY, JSON.stringify(keep));
      return all.length - keep.length;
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

/** Giorno locale "YYYY-MM-DD" (non UTC: alle 00:30 deve essere ancora "oggi"). */
export function localDay(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Testo compatto dello storico, da incollare in chat: una riga per serie, raggruppato per seduta. */
export function historyToText(entries, nameOf = (id) => id) {
  if (!entries.length) return 'Storico vuoto';
  const lines = ['Storico Coach tecnica'];
  let lastDay = '';
  for (const e of [...entries].sort((a, b) => a.at.localeCompare(b.at))) {
    const day = localDay(new Date(e.at));
    if (day !== lastDay) {
      lines.push('', `${shortDate(day)} (${e.day ?? '-'})`);
      lastDay = day;
    }
    const load = e.load > 0 ? `${String(e.load).replace('.', ',')} kg × ` : e.load === 0 ? 'corpo libero × ' : '';
    const parts = [`${nameOf(e.exerciseId)} s${e.setNumber ?? '-'}: ${load}${e.reps} (${e.clean} pulite)`];
    if (e.targetReps) parts.push(`obiettivo ${e.targetReps}`);
    if (e.rir) parts.push(e.rir);
    if (e.issues?.length) parts.push(`errori: ${e.issues.join(', ')}`);
    if (e.sides) parts.push(e.sides);
    lines.push(parts.join(' · '));
  }
  return lines.join('\n');
}
