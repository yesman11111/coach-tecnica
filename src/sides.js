// Confronto sinistra/destra. Per ogni ripetizione si capisce quale lato ha lavorato
// (o entrambi) e quanto è arrivato in fondo; a fine serie si confrontano le medie.

const MIN_MOVE_DEG = 25; // escursione minima perché un lato conti come "ha lavorato"
const BOTH_RATIO = 0.6; // se il lato meno mobile fa almeno il 60% dell'altro, hanno lavorato entrambi
const GAP_DEG = 8; // differenza oltre la quale vale la pena segnalarlo

const finite = (values) => values.filter(Number.isFinite);
const range = (values) => (values.length ? Math.max(...values) - Math.min(...values) : 0);
const extreme = (values, better) => (better === 'lower' ? Math.min(...values) : Math.max(...values));

/**
 * Lati che si muovono insieme o alternati (curl, hammer, pushdown visti di fronte).
 * Ogni lato conta se si è mosso; il valore è l'estremo raggiunto (es. gomito più chiuso).
 */
export function byMovement(leftKey, rightKey, { better = 'lower', label = 'angolo' } = {}) {
  return {
    label,
    better,
    classify(rep) {
      const l = finite(rep.samples.map((s) => s[leftKey]));
      const r = finite(rep.samples.map((s) => s[rightKey]));
      const rl = range(l);
      const rr = range(r);
      const top = Math.max(rl, rr);
      if (top < MIN_MOVE_DEG) return [];
      const out = [];
      if (rl >= MIN_MOVE_DEG && rl >= top * BOTH_RATIO) out.push({ side: 'sx', value: extreme(l, better) });
      if (rr >= MIN_MOVE_DEG && rr >= top * BOTH_RATIO) out.push({ side: 'dx', value: extreme(r, better) });
      return out;
    },
  };
}

/**
 * Affondi: la gamba avanti è quella con la coscia più orizzontale al punto più basso;
 * il valore è l'angolo del suo ginocchio.
 */
export function byFrontLeg() {
  return {
    label: 'ginocchio avanti',
    better: 'lower',
    classify(rep) {
      const p = rep.peak;
      if (![p.thighL, p.thighR, p.kneeL, p.kneeR].every(Number.isFinite)) return [];
      return p.thighL >= p.thighR ? [{ side: 'sx', value: p.kneeL }] : [{ side: 'dx', value: p.kneeR }];
    },
  };
}

const SIDE_NAME = Object.freeze({ sx: 'Sinistra', dx: 'Destra' });

/** @param {Array<Array<{side: 'sx'|'dx', value: number}>>} perRep */
export function compareSides(perRep, config) {
  const all = perRep.flat();
  const stats = Object.fromEntries(
    ['sx', 'dx'].map((side) => {
      const values = all.filter((e) => e.side === side).map((e) => e.value);
      const avg = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
      return [side, { reps: values.length, avg: avg === null ? null : Math.round(avg) }];
    }),
  );
  if (!stats.sx.reps || !stats.dx.reps) return { stats, gap: null, weaker: null, msg: null };

  const gap = Math.abs(stats.sx.avg - stats.dx.avg);
  const lowerIsBetter = config.better === 'lower';
  const weaker = (stats.sx.avg > stats.dx.avg) === lowerIsBetter ? 'sx' : 'dx';
  const values = `${SIDE_NAME.sx} ${stats.sx.avg}° (${stats.sx.reps} rip.), ${SIDE_NAME.dx.toLowerCase()} ${stats.dx.avg}° (${stats.dx.reps} rip.)`;
  const msg = gap > GAP_DEG
    ? `${values}: la ${SIDE_NAME[weaker].toLowerCase()} fa meno escursione (${gap}°)`
    : `${values}: lati equilibrati`;
  const repsGap = stats.sx.reps !== stats.dx.reps ? ` · ripetizioni diverse tra i lati` : '';
  return { stats, gap, weaker: gap > GAP_DEG ? weaker : null, msg: msg + repsGap };
}
