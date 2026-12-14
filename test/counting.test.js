import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRepEngine } from '../src/repEngine.js';
import { createTracker, READY_MS, JUMP_TOL } from '../src/tracker.js';
import { createPersonLock, LOST_MS } from '../src/person.js';
import { lateralCable } from '../src/exercises/upperBody.js';
import { legPress } from '../src/exercises/legPress.js';
import { LM } from '../src/geometry.js';

// Correzioni dalle serie reali del 14/12 (stacchi, leg press, alzate laterali ai cavi).

const frames = (depths, stepMs = 100, t0 = 0) => depths.map((depth, i) => ({ t: t0 + i * stepMs, depth }));
const ramp = (from, to, n) => Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 1)) / n);
const countOf = (engine, fs) => fs.map((f) => engine.push(f)).filter(Boolean).length;

test('reps that never go back fully to rest are split at the valley', () => {
  const engine = createRepEngine({ restMax: 35, activeMin: 60 });
  // riposo, poi tre ripetizioni con valli a ~50 (ginocchia non distese), poi riposo
  const d = [10, 10, ...ramp(10, 110, 8), ...ramp(110, 50, 6), ...ramp(50, 110, 6), ...ramp(110, 50, 6),
    ...ramp(50, 110, 6), ...ramp(110, 10, 8), 10, 10];
  assert.equal(countOf(engine, frames(d)), 3);
});

test('a pause at the bottom with small wobbles stays one rep', () => {
  const engine = createRepEngine({ restMax: 35, activeMin: 60 });
  const d = [10, 10, ...ramp(10, 100, 8), 92, 100, 90, 98, 94, ...ramp(100, 10, 8), 10];
  assert.equal(countOf(engine, frames(d)), 1);
});

test('a very long movement (sitting down, fixing the phone) is not a rep', () => {
  const engine = createRepEngine({ restMax: 35, activeMin: 60 });
  const d = [10, 10, ...ramp(10, 100, 5), ...Array(100).fill(100), ...ramp(100, 10, 5), 10];
  assert.equal(countOf(engine, frames(d)), 0);
});

test('counting starts only after the start position has been seen', () => {
  const engine = createRepEngine({ restMax: 35, activeMin: 60 });
  // si parte già piegati (seduto nella pressa): la prima spinta non conta, la ripetizione dopo sì
  const d = [100, 100, ...ramp(100, 10, 8), 10, ...ramp(10, 100, 8), ...ramp(100, 10, 8), 10];
  assert.equal(countOf(engine, frames(d)), 1);
});

test('abort drops the rep in progress but keeps the count', () => {
  const engine = createRepEngine({ restMax: 35, activeMin: 60 });
  countOf(engine, frames([10, 10, ...ramp(10, 100, 8), ...ramp(100, 10, 8), 10]));
  frames([10, ...ramp(10, 100, 8)], 100, 5000).forEach((f) => engine.push(f));
  engine.abort();
  assert.equal(engine.count, 1);
  assert.equal(engine.state, 'rest');
});

// ---------- tracker ----------
function pressPose(kneeDeg, shift = 0) {
  const lm = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0.05 }));
  const rad = (kneeDeg * Math.PI) / 180;
  const knee = { x: 0.5 + shift, y: 0.5 };
  lm[LM.LEFT.HIP] = { x: 0.3 + shift, y: 0.5, visibility: 0.95 };
  lm[LM.LEFT.KNEE] = { ...knee, visibility: 0.95 };
  lm[LM.LEFT.ANKLE] = { x: knee.x - 0.2 * Math.cos(rad), y: knee.y + 0.2 * Math.sin(rad), visibility: 0.95 };
  lm[LM.LEFT.SHOULDER] = { x: 0.2 + shift, y: 0.3, visibility: 0.95 };
  return lm;
}
const pressRep = [165, 150, 130, 110, 95, 88, 88, 95, 115, 135, 155, 165, 165];

test('tracker waits until you are still in position before counting', () => {
  const tracker = createTracker(legPress);
  // telefono in mano: il corpo "salta" nell'inquadratura a ogni frame
  const shaky = pressRep.map((d, i) => tracker.update(pressPose(d, (i % 2) * 0.1), i * 250));
  assert.ok(shaky.every((f) => !f.ready && !f.rep));
  const still = Math.ceil(READY_MS / 250) + 1;
  const t0 = pressRep.length * 250;
  const out = [...Array(still).fill(165), ...pressRep].map((d, i) => tracker.update(pressPose(d), t0 + i * 250));
  assert.equal(out.filter((f) => f.rep).length, 1);
});

test('a sudden jump (phone moved) drops the rep in progress', () => {
  const tracker = createTracker(legPress);
  const settle = Array(6).fill(165);
  let t = 0;
  [...settle, 165, 140, 110, 90].forEach((d) => tracker.update(pressPose(d), (t += 250)));
  tracker.update(pressPose(90, JUMP_TOL + 0.05), (t += 250)); // telefono spostato a metà ripetizione
  const after = [110, 140, 165, 165].map((d) => tracker.update(pressPose(d, JUMP_TOL + 0.05), (t += 250)));
  assert.equal(after.filter((f) => f.rep).length, 0);
  assert.equal(tracker.count, 0);
});

test('walking up to the phone after the set ends the counting', () => {
  const tracker = createTracker(legPress);
  let t = 0;
  [...Array(6).fill(165), ...pressRep].forEach((d) => tracker.update(pressPose(d), (t += 250)));
  assert.equal(tracker.count, 1);
  const big = (d) => pressPose(d).map((p, i) => (i === LM.LEFT.SHOULDER ? { ...p, y: -0.2 } : p)); // busto enorme
  const f = tracker.update(big(165), (t += 250));
  assert.equal(f.finished, true);
  pressRep.forEach((d) => tracker.update(pressPose(d), (t += 250)));
  assert.equal(tracker.count, 1);
});

// ---------- alzate a un braccio ----------
function lateralPose(abdL, abdR) {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.95 }));
  const arm = (s, deg, dir) => {
    const sh = { x: 0.5 + dir * 0.1, y: 0.3 };
    const r = (deg * Math.PI) / 180;
    lm[s.SHOULDER] = { ...sh, visibility: 0.95 };
    lm[s.HIP] = { x: sh.x, y: 0.6, visibility: 0.95 };
    lm[s.ELBOW] = { x: sh.x + dir * 0.15 * Math.sin(r), y: sh.y + 0.15 * Math.cos(r), visibility: 0.95 };
    lm[s.WRIST] = { x: sh.x + dir * 0.3 * Math.sin(r), y: sh.y + 0.3 * Math.cos(r), visibility: 0.95 };
  };
  arm(LM.LEFT, abdL, 1);
  arm(LM.RIGHT, abdR, -1);
  return lm;
}

test('one-arm lateral raise counts the working arm while the other holds the machine at 60°', () => {
  const tracker = createTracker(lateralCable);
  const up = ramp(20, 90, 7);
  const one = [20, 20, ...up, ...up.slice().reverse(), 20, 20, 20];
  const seq = [...Array(8).fill(20), ...one, ...one, ...one, ...one];
  const reps = seq.map((r, i) => tracker.update(lateralPose(62, r), i * 150).rep).filter(Boolean);
  assert.equal(reps.length, 4);
});

// ---------- aggancio alla persona ----------
const personAt = (x, size = 0.2) => {
  const lm = Array.from({ length: 33 }, () => ({ x, y: 0.5, visibility: 0.95 }));
  lm[LM.LEFT.SHOULDER] = { x: x + 0.05, y: 0.4, visibility: 0.95 };
  lm[LM.RIGHT.SHOULDER] = { x: x - 0.05, y: 0.4, visibility: 0.95 };
  lm[LM.LEFT.HIP] = { x: x + 0.04, y: 0.4 + size, visibility: 0.95 };
  lm[LM.RIGHT.HIP] = { x: x - 0.04, y: 0.4 + size, visibility: 0.95 };
  return lm;
};

test('person lock follows you and ignores someone passing behind', () => {
  const lock = createPersonLock();
  const me = personAt(0.5, 0.25);
  const other = personAt(0.85, 0.12);
  assert.equal(lock.pick([other, me], 0), me); // all'inizio la persona più grande
  assert.ok(Math.abs(lock.pick([other, personAt(0.52, 0.25)], 100)[LM.LEFT.SHOULDER].x - 0.57) < 1e-9);
  assert.equal(lock.pick([other], 200), undefined); // c'è solo l'altro: non lo segue
  assert.equal(lock.pick([other], 200 + LOST_MS + 100), other); // persa da tanto: si riaggancia
});
