import { legPress } from './legPress.js';
import { rdl } from './rdl.js';
import { pullUp } from './pullUp.js';

export const EXERCISES = Object.freeze([legPress, rdl, pullUp]);

export function getExercise(id) {
  const found = EXERCISES.find((e) => e.id === id);
  if (!found) throw new Error(`Esercizio sconosciuto: ${id}`);
  return found;
}
