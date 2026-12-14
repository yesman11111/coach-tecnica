// Aggancio alla persona che si allena: con più persone in inquadratura segue sempre la stessa
// (all'inizio la più grande, cioè la più vicina al telefono) e ignora chi passa dietro.

import { LM } from './geometry.js';

const TORSO = [LM.LEFT.SHOULDER, LM.RIGHT.SHOULDER, LM.LEFT.HIP, LM.RIGHT.HIP];
const MIN_VIS = 0.5;
export const MATCH_TOL = 0.2; // spostamento massimo del centro del busto tra due frame (coord. normalizzate)
export const LOST_MS = 3000; // persa per più di così: si riaggancia alla persona più vicina

function torsoPoints(lm) {
  const seen = TORSO.map((i) => lm[i]).filter((p) => p && (p.visibility ?? 1) >= MIN_VIS);
  return seen.length >= 2 ? seen : TORSO.map((i) => lm[i]).filter(Boolean);
}

function describe(lm) {
  const pts = torsoPoints(lm);
  const c = { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length };
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const size = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  return { lm, c, size };
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function createPersonLock() {
  let anchor = null;
  let lastT = -Infinity;
  return {
    /** Tra le pose trovate restituisce quella della persona agganciata, oppure undefined. */
    pick(poses, t) {
      if (anchor && t - lastT > LOST_MS) anchor = null;
      if (!poses?.length) return undefined;
      const people = poses.map(describe);
      let best;
      if (anchor) {
        best = people.reduce((a, b) => (dist(b.c, anchor) < dist(a.c, anchor) ? b : a));
        if (dist(best.c, anchor) > MATCH_TOL) return undefined; // c'è solo qualcun altro
      } else {
        best = people.reduce((a, b) => (b.size > a.size ? b : a));
      }
      anchor = best.c;
      lastT = t;
      return best.lm;
    },
    reset() {
      anchor = null;
      lastT = -Infinity;
    },
  };
}
