import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAYS, EXERCISES, getExercise, defaultDay } from '../src/exercises/index.js';
import { createTracker, createAdaptiveDepth, READY_MS } from '../src/tracker.js';
import { cableCurl } from '../src/exercises/arms.js';
import { lateralCable } from '../src/exercises/upperBody.js';
import { calfStanding } from '../src/exercises/lowerBody.js';
import { LM } from '../src/geometry.js';
import { defineExercise } from '../src/exercises/define.js';

const rad = (d) => (d * Math.PI) / 180;
const blank = () => Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.95 }));

/** Profilo sinistro, busto verticale, braccio lungo il fianco, gomito all'angolo dato. */
function curlPose(elbowDeg) {
  const lm = blank();
  const s = LM.LEFT;
  lm[s.SHOULDER] = { x: 0.5, y: 0.3, visibility: 0.95 };
  lm[s.HIP] = { x: 0.5, y: 0.6, visibility: 0.95 };
  lm[s.KNEE] = { x: 0.5, y: 0.8, visibility: 0.95 };
  lm[s.ELBOW] = { x: 0.5, y: 0.45, visibility: 0.95 };
  lm[s.WRIST] = { x: 0.5 + 0.15 * Math.sin(rad(elbowDeg)), y: 0.45 - 0.15 * Math.cos(rad(elbowDeg)), visibility: 0.95 };
  for (const i of Object.values(LM.RIGHT)) lm[i] = { ...lm[i], visibility: 0.1 };
  return lm;
}

/** Vista frontale, tutte e due le braccia aperte dell'angolo dato. */
function lateralPose(abdDeg) {
  const lm = blank();
  const put = (side, sx, dir) => {
    lm[side.SHOULDER] = { x: sx, y: 0.3, visibility: 0.95 };
    lm[side.HIP] = { x: sx + 0.02 * -dir, y: 0.6, visibility: 0.95 };
    lm[side.ELBOW] = { x: sx + dir * 0.15 * Math.sin(rad(abdDeg)), y: 0.3 + 0.15 * Math.cos(rad(abdDeg)), visibility: 0.95 };
    lm[side.WRIST] = { x: sx + dir * 0.3 * Math.sin(rad(abdDeg)), y: 0.3 + 0.3 * Math.cos(rad(abdDeg)), visibility: 0.95 };
  };
  put(LM.LEFT, 0.6, 1);
  put(LM.RIGHT, 0.4, -1);
  return lm;
}

/** Profilo sinistro dal basso: tibia verticale, piede all'angolo dato rispetto alla tibia. */
function calfPose(ankleDeg) {
  const lm = blank();
  const s = LM.LEFT;
  lm[s.KNEE] = { x: 0.5, y: 0.5, visibility: 0.95 };
  lm[s.ANKLE] = { x: 0.5, y: 0.8, visibility: 0.95 };
  lm[s.FOOT] = { x: 0.5 + 0.1 * Math.sin(rad(ankleDeg)), y: 0.8 - 0.1 * Math.cos(rad(ankleDeg)), visibility: 0.95 };
  for (const i of Object.values(LM.RIGHT)) lm[i] = { ...lm[i], visibility: 0.1 };
  return lm;
}

function run(exercise, poseFn, values, stepMs) {
  const tracker = createTracker(exercise);
  const settle = Array(Math.ceil(READY_MS / stepMs) + 1).fill(values[0]); // in posizione prima di partire
  const reps = [...settle, ...values].map((v, i) => tracker.update(poseFn(v), i * stepMs).rep).filter(Boolean);
  return { tracker, reps };
}

const cycle = (from, to, steps) => {
  const up = Array.from({ length: steps }, (_, i) => from + ((to - from) * i) / (steps - 1));
  return [from, from, ...up, ...up.slice().reverse(), from, from];
};

test('the three training days follow the program (arms moved to Wednesday), 29 slots in total', () => {
  assert.deepEqual(DAYS.map((d) => d.id), ['lun', 'mer', 'ven']);
  assert.deepEqual(DAYS.map((d) => d.exercises.length), [10, 9, 11]);
  for (const day of DAYS.slice(1)) { // petto da fresco: priorità dell'utente
    assert.deepEqual(day.exercises.slice(0, 2).map((e) => e.id), ['standing-cable-press', 'low-high-flies'], day.id);
  }
  assert.equal(EXERCISES.length, 28); // spinte in piedi e croci dal basso tornano in più giorni
});

test('every exercise is complete and evaluates a neutral rep', () => {
  for (const ex of EXERCISES) {
    assert.ok(ex.name && ex.cameraHint, ex.id);
    assert.ok(Array.isArray(ex.required(LM.LEFT)), ex.id);
    const metrics = ex.measure(curlPose(120), LM.LEFT);
    assert.ok('depth' in metrics, `${ex.id} senza depth`);
    assert.equal(typeof ex.liveLabel(metrics), 'string', ex.id);
    const sample = { t: 0, ...metrics };
    const rep = { peak: sample, samples: [sample, sample], restBefore: [sample], eccentricMs: 2000, concentricMs: 2000, durationMs: 4000 };
    const out = ex.evaluate(rep);
    assert.ok(out.length >= 1 && out.every((f) => f.msg), ex.id);
  }
});

test('getExercise finds every id and defaultDay maps weekdays', () => {
  for (const e of EXERCISES) assert.equal(getExercise(e.id), e);
  assert.equal(defaultDay(new Date(2026, 11, 14)), 'lun'); // lunedì
  assert.equal(defaultDay(new Date(2026, 11, 15)), 'mer'); // martedì → mercoledì (braccia spostate)
  assert.equal(defaultDay(new Date(2026, 11, 16)), 'mer');
  assert.equal(defaultDay(new Date(2026, 11, 18)), 'ven');
  assert.equal(defaultDay(new Date(2026, 11, 20)), 'lun'); // domenica → prossimo lunedì
});

test('defineExercise needs a counting rule', () => {
  assert.throws(() => defineExercise({ id: 'x', checks: [] }), /engine oppure adaptive/);
});

test('cable curl: slow full reps are counted and clean', () => {
  const values = [...cycle(170, 45, 15), ...cycle(170, 45, 15)];
  const { reps } = run(cableCurl, curlPose, values, 120);
  assert.equal(reps.length, 2);
  assert.ok(reps.every((r) => r.feedback[0].level === 'ok'), JSON.stringify(reps[0].feedback));
});

test('cable curl: half reps get the "chiudi di più" warning', () => {
  const { reps } = run(cableCurl, curlPose, cycle(170, 85, 15), 120);
  assert.equal(reps.length, 1);
  assert.ok(reps[0].feedback.some((f) => f.speech === 'chiudi di più'));
});

test('lateral raise: counts reps and flags arms that stay low', () => {
  const good = run(lateralCable, lateralPose, cycle(15, 88, 14), 130);
  assert.equal(good.reps.length, 1);
  assert.equal(good.reps[0].feedback[0].level, 'ok', JSON.stringify(good.reps[0].feedback));
  const low = run(lateralCable, lateralPose, cycle(15, 65, 14), 130);
  assert.ok(low.reps[0].feedback.some((f) => f.speech === 'sali fino alle spalle'));
});

test('calf raise counts with the adaptive range', () => {
  const values = [...cycle(90, 125, 10), ...cycle(90, 125, 10), ...cycle(90, 125, 10)];
  const { reps } = run(calfStanding, calfPose, values, 120);
  assert.equal(reps.length, 3);
});

test('adaptive depth stays at 0 until the movement is big enough, then normalizes', () => {
  const a = createAdaptiveDepth(10);
  assert.equal(a.next(100), 0);
  assert.equal(a.next(105), 0);
  assert.equal(a.next(120), 100);
  assert.equal(a.next(110), 50);
  assert.ok(Number.isNaN(a.next(NaN)));
  a.reset();
  assert.equal(a.next(50), 0);
});
