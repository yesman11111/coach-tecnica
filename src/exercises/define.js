import { evaluateWith } from './checks.js';

// Soglie del conteggio quando la profondità è normalizzata (0–100) sul range osservato nella serie.
export const ADAPTIVE_ENGINE = Object.freeze({ restMax: 30, activeMin: 65 });

/**
 * Crea un esercizio dalla sua descrizione.
 * - lift: in quale fase il muscolo spinge o tira (serve alla stima della fatica)
 * - engine: soglie fisse sulla profondità; oppure adaptive: { minRange } per normalizzarla sul range della serie
 * - measure(lm, side) deve restituire { depth, ...altre misure }
 */
export function defineExercise({
  id, name, hint, required, measure, engine, adaptive, live, checks, lift = 'toPeak', bilateral = null, pick = null,
}) {
  if (!engine && !adaptive) throw new Error(`${id}: serve engine oppure adaptive`);
  return Object.freeze({
    id,
    name,
    cameraHint: hint,
    required,
    measure,
    engine: engine ?? ADAPTIVE_ENGINE,
    adaptive: adaptive ?? null,
    liveLabel: live,
    lift, // fase di spinta/tirata: 'toPeak' (partenza→picco) o 'fromPeak' (picco→fine)
    bilateral, // confronto sinistra/destra, vedi sides.js
    pick, // { from: [chiavi], to: [chiavi] }: usa la misura che si muove davvero (vedi tracker.js)
    evaluate: evaluateWith(checks),
  });
}

export const deg = (v) => `${Math.round(v)}°`;

export const HINT = Object.freeze({
  side: 'Telefono di lato, a 2–3 m, all’altezza del busto: devono vedersi spalla, gomito, polso e anca.',
  sideLegs: 'Telefono di lato, all’altezza delle ginocchia: devono vedersi anca, ginocchio e caviglia.',
  arms: ' Per confrontare i due bracci mettiti di fronte al telefono.',
  front: 'Telefono di fronte, a 2–3 m, all’altezza del petto: devono vedersi tutte e due le braccia.',
  back: 'Telefono davanti o dietro di te, a 2–3 m, all’altezza delle spalle: tutte e due le braccia in vista.',
  feet: 'Telefono di lato, basso, all’altezza delle caviglie: devono vedersi ginocchio, caviglia e punta del piede.',
});
