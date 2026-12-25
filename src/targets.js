// Obiettivi della prossima seduta per ogni giorno: carico, ripetizioni per serie, recupero.
// Vanno aggiornati dopo ogni allenamento (stessi valori della scheda mandata in chat).

export const TARGETS_WEEK = 'Settimana 21–27/12 (scarico)';

const REST = Object.freeze({ heavy: 150, compound: 120, isolation: 90, short: 60 });

const t = (load, reps, rest, note = '') => Object.freeze({ load, reps: Object.freeze(reps), restSec: rest, note });

// Chiave: `${giorno}:${esercizio}` (croci dal basso cambiano tra i giorni).
const TARGETS = Object.freeze({
  'lun:leg-press': t(120, [8, 7, 7], REST.heavy, '28/12: si riprova 120, avvicinamento 90×6 e 110×3. (21/12 scarico 110×8/8)'),
  'lun:rdl': t(27.5, [8, 8, 7], REST.heavy, '28/12: se la zona lombare dà ancora fastidio resta a 25. Ginocchia più distese, scendi a metà tibia. (21/12 25×8/8)'),
  'lun:lunge': t(60, [12, 12], REST.compound, '28/12: parti con la sinistra. Se 12/12 con RIR 2 → la volta dopo 65.'),
  'lun:leg-extension': t(30, [13, 12], REST.isolation, '28/12: RIR 0–1. (14/12 13/11)'),
  'lun:leg-curl': t(35, [13, 12, 12], REST.isolation, '28/12: RIR 0–1. (14/12 12/12/11)'),
  'lun:calf-standing': t(30, [15, 15], REST.short, '28/12: pausa 1" in allungamento. A 15/15 → 35.'),
  'lun:calf-press': t(30, [17], REST.short, '28/12: RIR 0–1. (14/12 15)'),
  'lun:lateral-cable': t(5, [20, 20, 20, 19, 19], REST.short, '28/12: ultima a cedimento, braccio fino alla spalla.'),
  'lun:lat-neutral': t(55, [10, 9, 9], REST.compound, '28/12: da 50 a 55, 3 serie. (14/12 50×12/12/11/10)'),
  'lun:pushdown-rope': t(35, [12, 11, 10], REST.isolation, '28/12: spostato dal mercoledì, RIR 1. (16/12 12/10/8)'),

  'mer:lateral-dumbbell': t(6, [20, 20, 20, 19, 19], 75, '30/12: ultima a cedimento. A 20 in tutte e 5 → 7 kg. (16/12 20/20/19/18/18)'),
  'mer:standing-cable-press': t(15, [12, 11, 10, 10], REST.compound, '30/12: carico da provare, prima 10×10. Spingi avanti e un po’ in alto, addome stretto, schiena mai inarcata. A 12 in tutte → 20.'),
  'mer:pull-up': t(0, [8, 8, 7], 165, '30/12: RIR 1–2. Zavorra quando superi 8 in tutte. (16/12 10/9/7)'),
  'mer:low-high-flies': t(10, [14, 13, 12], 75, '30/12: mani fino al mento, gomiti fermi, spalle basse, RIR 1. A 15 in tutte → 15.'),
  'mer:cable-row': t(50, [10, 9, 8], REST.compound, '30/12: se non arrivi a 8 pulite scendi a 45. (23/12 50×10/10)'),
  'mer:flies': t(15, [14, 13], 75, '30/12: dopo spinte e croci dal basso, resta a 15. A 15/15 → 20.'),
  'mer:cable-crunch': t(30, [15, 14], REST.short, '30/12: ultima a cedimento. A 15/15 → 35. (23/12 30×12)'),
  'mer:cable-curl': t(40, [13, 12, 11], REST.isolation, '30/12: RIR 1. (16/12 12/11/10)'),
  'mer:french-press': t(35, [13, 12, 12], REST.isolation, '30/12: RIR 1. (16/12 12/12/11)'),

  'ven:rear-delt-cable': t(5, [17, 17, 16], REST.short, 'Scarico 27/12: RIR 3. (18/12: 20/20/20/19/18)'),
  'ven:lat-wide': t(45, [10, 9], REST.compound, 'Scarico 27/12: RIR 3. Il 18/12 12/11/10/10 → dal 1/1 a 50.'),
  'ven:t-bar': t(50, [8, 8], REST.compound, 'Scarico 27/12: RIR 3. Dal 1/1 a 55.'),
  'ven:pullover': t(30, [11], REST.isolation, 'Scarico 27/12: RIR 3.'),
  'ven:standing-cable-press': t(15, [12, 11, 10], REST.compound, 'Dal 1/1: carico da confermare dopo mercoledì, schiena mai inarcata. Nello scarico del 27/12 solo 10 kg 2×10.'),
  'ven:low-high-flies': t(10, [14, 13], 75, 'Nuove dal 1/1 (nello scarico non si fanno): mani fino al mento, spalle basse, RIR 1.'),
  'ven:reverse-pec-deck': t(10, [16, 15], REST.short, 'Scarico 27/12: RIR 3.'),
  'ven:spider-curl': t(12, [9, 9], REST.isolation, 'Scarico 27/12: RIR 3.'),
  'ven:hammer-curl': t(14, [10], REST.isolation, 'Scarico 27/12: RIR 3. Il 18/12 12/12 → dal 1/1 a 16.'),
  'ven:pushdown-bar': t(40, [10], REST.short, 'Scarico 27/12: RIR 3. Dal 1/1 3 serie.'),
  'ven:pallof': t(null, [10], REST.short, 'Scarico 27/12: per lato, non saltarlo.'),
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
