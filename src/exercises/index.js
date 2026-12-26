import { legPress } from './legPress.js';
import { rdl } from './rdl.js';
import { pullUp } from './pullUp.js';
import { lunge, legExtension, legCurl, calfStanding, calfPress, cableCrunch, pallof } from './lowerBody.js';
import {
  standingCablePress, flies, lowHighFlies, lateralCable, lateralDumbbell, reversePecDeck, rearDeltCable,
  latNeutral, latWide, cableRow, tBar, pullover,
} from './upperBody.js';
import { cableCurl, hammerCurl, spiderCurl, frenchPress, pushdownRope, pushdownBar } from './arms.js';

// Stesso ordine della scheda (Programma_Palestra_Corsa_12_settimane.pdf).
// Dal 15/12 niente martedì: curl e French press in fondo al mercoledì (hammer curl al venerdì).
// Dal mesociclo 2 (28/12): pushdown corda al lunedì, petto ai cavi in piedi (spinte e croci dal basso) mercoledì e venerdì, all'inizio della seduta.
export const DAYS = Object.freeze([
  { id: 'lun', label: 'Lunedì', exercises: [legPress, rdl, lunge, legExtension, legCurl, calfStanding, calfPress, lateralCable, latNeutral, pushdownRope] },
  { id: 'mer', label: 'Mercoledì', exercises: [standingCablePress, lowHighFlies, pullUp, cableRow, flies, lateralDumbbell, cableCrunch, cableCurl, frenchPress] },
  { id: 'ven', label: 'Venerdì', exercises: [standingCablePress, lowHighFlies, latWide, tBar, pullover, rearDeltCable, reversePecDeck, spiderCurl, hammerCurl, pushdownBar, pallof] },
]);

export const EXERCISES = Object.freeze([
  ...new Map(DAYS.flatMap((d) => d.exercises).map((e) => [e.id, e])).values(),
]);

export function getExercise(id) {
  const found = EXERCISES.find((e) => e.id === id);
  if (!found) throw new Error(`Esercizio sconosciuto: ${id}`);
  return found;
}

/** Giorno di allenamento da mostrare all'apertura: quello di oggi, o il prossimo. */
export function defaultDay(date = new Date()) {
  const byWeekday = { 1: 'lun', 2: 'mer', 3: 'mer', 4: 'ven', 5: 'ven', 6: 'lun', 0: 'lun' };
  return byWeekday[date.getDay()];
}
