// Misure riutilizzabili per gli esercizi: angoli di un lato e misure che usano entrambi i lati.

import { angleAt, angleFromVertical, LM } from '../geometry.js';

const MIN_SIDE_VISIBILITY = 0.5;
const MIN_SHOULDER_WIDTH = 0.05; // sotto questa larghezza la vista è di lato: le misure frontali non valgono

/** Angoli principali del lato scelto. */
export function sideAngles(lm, s) {
  return {
    knee: angleAt(lm[s.HIP], lm[s.KNEE], lm[s.ANKLE]),
    hip: angleAt(lm[s.SHOULDER], lm[s.HIP], lm[s.KNEE]),
    elbow: angleAt(lm[s.SHOULDER], lm[s.ELBOW], lm[s.WRIST]),
    shoulder: angleAt(lm[s.HIP], lm[s.SHOULDER], lm[s.ELBOW]),
    ankle: angleAt(lm[s.KNEE], lm[s.ANKLE], lm[s.FOOT]),
    torso: angleFromVertical(lm[s.HIP], lm[s.SHOULDER]),
    upperArm: angleFromVertical(lm[s.SHOULDER], lm[s.ELBOW]),
  };
}

/** Abduzione di ciascun braccio (anca-spalla-gomito). */
export function abductionPair(lm) {
  return {
    abdL: angleAt(lm[LM.LEFT.HIP], lm[LM.LEFT.SHOULDER], lm[LM.LEFT.ELBOW]),
    abdR: angleAt(lm[LM.RIGHT.HIP], lm[LM.RIGHT.SHOULDER], lm[LM.RIGHT.ELBOW]),
  };
}

/** Il ginocchio più piegato dei due (negli affondi è quello della gamba avanti). */
export function frontKnee(lm) {
  const l = angleAt(lm[LM.LEFT.HIP], lm[LM.LEFT.KNEE], lm[LM.LEFT.ANKLE]);
  const r = angleAt(lm[LM.RIGHT.HIP], lm[LM.RIGHT.KNEE], lm[LM.RIGHT.ANKLE]);
  return Math.min(l, r);
}

/** Abduzione massima tra le due braccia (anca-spalla-gomito): alzate laterali a uno o due bracci. */
export function maxAbduction(lm) {
  const l = angleAt(lm[LM.LEFT.HIP], lm[LM.LEFT.SHOULDER], lm[LM.LEFT.ELBOW]);
  const r = angleAt(lm[LM.RIGHT.HIP], lm[LM.RIGHT.SHOULDER], lm[LM.RIGHT.ELBOW]);
  return Math.max(l, r);
}

/** Distanza tra i polsi divisa per la larghezza delle spalle (vista frontale o da dietro). */
export function wristSpread(lm) {
  const shoulders = Math.abs(lm[LM.LEFT.SHOULDER].x - lm[LM.RIGHT.SHOULDER].x);
  if (shoulders < MIN_SHOULDER_WIDTH) return NaN;
  return Math.abs(lm[LM.LEFT.WRIST].x - lm[LM.RIGHT.WRIST].x) / shoulders;
}

/** Media degli angoli dei due gomiti. */
export function meanElbow(lm) {
  const l = angleAt(lm[LM.LEFT.SHOULDER], lm[LM.LEFT.ELBOW], lm[LM.LEFT.WRIST]);
  const r = angleAt(lm[LM.RIGHT.SHOULDER], lm[LM.RIGHT.ELBOW], lm[LM.RIGHT.WRIST]);
  return (l + r) / 2;
}

const seen = (lm, ...ids) => ids.every((i) => (lm[i]?.visibility ?? 1) >= MIN_SIDE_VISIBILITY);

/** Gomito sinistro e destro (NaN se il braccio non si vede): per il confronto tra i lati. */
export function elbowPair(lm) {
  const angle = (s) => (seen(lm, s.SHOULDER, s.ELBOW, s.WRIST) ? angleAt(lm[s.SHOULDER], lm[s.ELBOW], lm[s.WRIST]) : NaN);
  return { elbowL: angle(LM.LEFT), elbowR: angle(LM.RIGHT) };
}

/** Ginocchio e inclinazione della coscia di ciascuna gamba (affondi). */
export function legPair(lm) {
  const leg = (s) => (seen(lm, s.HIP, s.KNEE, s.ANKLE)
    ? { knee: angleAt(lm[s.HIP], lm[s.KNEE], lm[s.ANKLE]), thigh: angleFromVertical(lm[s.KNEE], lm[s.HIP]) }
    : { knee: NaN, thigh: NaN });
  const l = leg(LM.LEFT);
  const r = leg(LM.RIGHT);
  return { kneeL: l.knee, kneeR: r.knee, thighL: l.thigh, thighR: r.thigh };
}

// Landmark richiesti più comuni.
export const REQ = Object.freeze({
  leg: (s) => [s.HIP, s.KNEE, s.ANKLE],
  foot: (s) => [s.KNEE, s.ANKLE, s.FOOT],
  arm: (s) => [s.SHOULDER, s.ELBOW, s.WRIST],
  armTorso: (s) => [s.HIP, s.SHOULDER, s.ELBOW, s.WRIST],
  trunk: (s) => [s.SHOULDER, s.HIP, s.KNEE],
  bothArms: () => [11, 12, 13, 14, 15, 16],
  bothArmsHips: () => [11, 12, 13, 14, 23, 24],
});
