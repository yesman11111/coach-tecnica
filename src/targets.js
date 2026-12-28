// Obiettivi della prossima seduta per ogni giorno: carico, ripetizioni per serie, recupero.
// Vanno aggiornati dopo ogni allenamento (stessi valori della scheda mandata in chat).

export const TARGETS_WEEK = 'Settimana 28/12–3/1 (mesociclo 2)';

const REST = Object.freeze({ heavy: 150, compound: 120, isolation: 90, short: 60 });

const t = (load, reps, rest, note = '') => Object.freeze({ load, reps: Object.freeze(reps), restSec: rest, note });

// Chiave: `${giorno}:${esercizio}` (croci dal basso cambiano tra i giorni).
const TARGETS = Object.freeze({
  'lun:leg-press': t(120, [8, 8, 8], REST.heavy, '4/1: avvicinamento 90×6 e 110×3. (28/12 120×8/7/7)'),
  'lun:rdl': t(27.5, [9, 9, 8], REST.heavy, '4/1: se la zona lombare dà fastidio torna a 25. Scendi a metà tibia. (28/12 8/8/8)'),
  'lun:lunge': t(65, [10, 10], REST.compound, '4/1: da 60 a 65, parti con la sinistra. (28/12 60×12/12)'),
  'lun:leg-extension': t(30, [12, 11], REST.isolation, '4/1: RIR 0–1, recupera 90 secondi pieni. (28/12 11/10)'),
  'lun:leg-curl': t(35, [13, 12, 11], REST.isolation, '4/1: RIR 0–1. (28/12 13/11/10)'),
  'lun:calf-standing': t(35, [12, 11], REST.short, '4/1: da 30 a 35, pausa 1" in allungamento. (28/12 30×15/15)'),
  'lun:calf-press': t(30, [18], REST.short, '4/1: RIR 0–1. (28/12 17)'),
  'lun:lateral-cable': t(5, [20, 20, 20, 20, 20], REST.short, '4/1: ultima a cedimento, braccio fino alla spalla. (28/12 20/20/20/19/19)'),
  'lun:lat-neutral': t(55, [10, 10, 9], REST.compound, '4/1: a 10/10/10 → 60. (28/12 10/9/9)'),
  'lun:pushdown-rope': t(35, [13, 12, 11], REST.isolation, '4/1: RIR 1. (28/12 12/11/10)'),

  'mer:lateral-dumbbell': t(6, [20, 20, 20, 19, 19], 75, '30/12: ultima a cedimento. A 20 in tutte e 5 → 7 kg. (16/12 20/20/19/18/18)'),
  'mer:standing-cable-press': t(15, [12, 11, 10, 10], REST.compound, '30/12: carico da provare, prima 10×10. Spingi avanti e un po’ in alto, addome stretto, schiena mai inarcata. A 12 in tutte → 20.'),
  'mer:pull-up': t(0, [8, 8, 7], 165, '30/12: RIR 1–2. Zavorra quando superi 8 in tutte. (16/12 10/9/7)'),
  'mer:low-high-flies': t(10, [14, 13, 12, 12], 75, '30/12: solo oggi 4 serie (dal 6/1 tornano 3). Mani fino al mento, gomiti fermi, spalle basse, RIR 1. A 15 in tutte → 15.'),
  'mer:cable-row': t(50, [10, 9, 8], REST.compound, '30/12: se non arrivi a 8 pulite scendi a 45. (23/12 50×10/10)'),
  'mer:flies': t(15, [14, 13, 12], 75, '30/12: solo oggi 3 serie (dal 6/1 tornano 2), salta la terza se sei stanco. A 15 in tutte → 20.'),
  'mer:cable-crunch': t(30, [15, 14], REST.short, '30/12: ultima a cedimento. A 15/15 → 35. (23/12 30×12)'),
  'mer:cable-curl': t(40, [13, 12, 11], REST.isolation, '30/12: RIR 1. (16/12 12/11/10)'),
  'mer:french-press': t(35, [13, 12, 12], REST.isolation, '30/12: RIR 1. (16/12 12/12/11)'),

  'ven:standing-cable-press': t(15, [12, 11, 10], REST.compound, '8/1: carico da confermare dopo mercoledì, schiena mai inarcata. A 12 in tutte → 20.'),
  'ven:low-high-flies': t(10, [14, 13], 75, '8/1: mani fino al mento, spalle basse, RIR 1.'),
  'ven:lat-wide': t(50, [9, 8, 8, 7], REST.compound, '8/1: da 45 a 50, RIR 1. (18/12 45×12/11/10/10)'),
  'ven:t-bar': t(55, [8, 8, 7], 135, '8/1: se la zona lombare dà fastidio resta a 50. (18/12 50×10/10/9)'),
  'ven:pullover': t(30, [14, 13], 75, '8/1: ultima a cedimento. (18/12 13/12/11)'),
  'ven:rear-delt-cable': t(5, [21, 20, 20, 19], REST.short, '8/1: 4 serie, ultima a cedimento. (18/12 20/20/20/19/18)'),
  'ven:reverse-pec-deck': t(10, [20, 20, 19], REST.short, '8/1: ultima a cedimento. Oltre 80 minuti togli la terza serie. (18/12 20/19/19)'),
  'ven:spider-curl': t(12, [12, 12, 11], 75, '8/1: ultima a cedimento. (18/12 12/11/10)'),
  'ven:hammer-curl': t(16, [10, 10], REST.isolation, '8/1: da 14 a 16, RIR 1. (18/12 14×12/12)'),
  'ven:pushdown-bar': t(40, [13, 12, 11], REST.short, '8/1: 3 serie, ultima a cedimento. (18/12 12/11)'),
  'ven:pallof': t(null, [12, 12], REST.short, '8/1: per lato, non saltarlo.'),
});

export function getTarget(dayId, exerciseId) {
  return TARGETS[`${dayId}:${exerciseId}`] ?? null;
}

export function formatLoad(load) {
  if (load === 0) return 'corpo libero';
  if (load == null) return '';
  return `${String(load).replace('.', ',')} kg`;
}

/** "120 kg · 8/7/7" */
export function formatTarget(target) {
  if (!target) return '';
  const load = formatLoad(target.load);
  return [load, target.reps.join('/')].filter(Boolean).join(' · ');
}

/** Ripetizioni obiettivo della serie n (1-based); oltre l'ultima serie prevista, null. */
export function targetRepsFor(target, setNumber) {
  return target?.reps[setNumber - 1] ?? null;
}

/** Confronto tra ripetizioni fatte e obiettivo della serie. */
export function compareWithTarget(target, setNumber, done) {
  const goal = targetRepsFor(target, setNumber);
  if (goal == null) {
    return { goal: null, diff: null, msg: target ? `Serie extra (previste ${target.reps.length})` : '' };
  }
  const diff = done - goal;
  const sign = diff > 0 ? `+${diff}` : String(diff);
  const verdict = diff >= 0 ? 'obiettivo raggiunto' : 'sotto obiettivo';
  return { goal, diff, msg: `Serie ${setNumber}: ${done} su ${goal} (${diff === 0 ? '=' : sign}), ${verdict}` };
}

export function formatClock(totalSec) {
  const s = Math.max(0, Math.ceil(totalSec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
