import { test } from 'node:test';
import assert from 'node:assert/strict';
import { legPress } from '../src/exercises/legPress.js';
import { rdl } from '../src/exercises/rdl.js';
import { pullUp } from '../src/exercises/pullUp.js';
import { getExercise, EXERCISES } from '../src/exercises/index.js';
import { LM } from '../src/geometry.js';

const warnings = (fb) => fb.filter((f) => f.level === 'warn').map((f) => f.speech);
const sample = (t, extra) => ({ t, ...extra });

// ---------- leg press ----------
function legPressRep({ bottomKnee, topKnee = 165, eccentricMs = 1800 }) {
  const start = sample(0, { depth: 180 - topKnee, knee: topKnee });
  const peak = sample(eccentricMs, { depth: 180 - bottomKnee, knee: bottomKnee });
  const end = sample(eccentricMs + 1200, { depth: 180 - topKnee, knee: topKnee });
  return { samples: [start, peak, end], peak, peakDepth: peak.depth, eccentricMs, concentricMs: 1200, restBefore: [] };
}

test('leg press: good rep has no warnings', () => {
  assert.deepEqual(warnings(legPress.evaluate(legPressRep({ bottomKnee: 90 }))), []);
});

test('leg press: shallow rep asks to go deeper', () => {
  assert.ok(warnings(legPress.evaluate(legPressRep({ bottomKnee: 120 }))).includes('scendi di più'));
});

test('leg press: fast descent is flagged', () => {
  assert.ok(warnings(legPress.evaluate(legPressRep({ bottomKnee: 90, eccentricMs: 600 }))).includes('scendi più lento'));
});

test('leg press: locked knees are flagged', () => {
  assert.ok(warnings(legPress.evaluate(legPressRep({ bottomKnee: 90, topKnee: 178 }))).includes('non bloccare le ginocchia'));
});

test('leg press: measure computes knee angle and depth', () => {
  const lm = [];
  lm[LM.LEFT.HIP] = { x: 0, y: 0 };
  lm[LM.LEFT.KNEE] = { x: 0, y: 1 };
  lm[LM.LEFT.ANKLE] = { x: 1, y: 1 };
  const m = legPress.measure(lm, LM.LEFT);
  assert.ok(Math.abs(m.knee - 90) < 0.5);
  assert.ok(Math.abs(m.depth - 90) < 0.5);
});

// ---------- RDL ----------
function rdlRep({ minKnee = 160, wristY = 0.7, kneeY = 0.65, eccentricMs = 2000 }) {
  const start = sample(0, { depth: 10, torso: 10, knee: 170, wristY: 0.5, kneeY });
  const peak = sample(eccentricMs, { depth: 70, torso: 70, knee: minKnee, wristY, kneeY });
  const end = sample(eccentricMs + 1500, { depth: 10, torso: 10, knee: 170, wristY: 0.5, kneeY });
  return { samples: [start, peak, end], peak, peakDepth: 70, eccentricMs, concentricMs: 1500, restBefore: [] };
}

test('rdl: good rep has no warnings', () => {
  assert.deepEqual(warnings(rdl.evaluate(rdlRep({}))), []);
});

test('rdl: bent knees are flagged', () => {
  assert.ok(warnings(rdl.evaluate(rdlRep({ minKnee: 120 }))).includes('anca indietro, ginocchia quasi tese'));
});

test('rdl: hands above the knee ask for more range', () => {
  assert.ok(warnings(rdl.evaluate(rdlRep({ wristY: 0.5 }))).includes('scendi fino a sotto il ginocchio'));
});

test('rdl: fast descent is flagged', () => {
  assert.ok(warnings(rdl.evaluate(rdlRep({ eccentricMs: 800 }))).includes('discesa più lenta'));
});

// ---------- trazioni ----------
function pullUpRep({ noseY = 0.18, wristY = 0.2, restElbow = 170, descentMs = 1500 }) {
  const start = sample(0, { depth: 10, elbow: 170, noseY: 0.4, wristY });
  const peak = sample(1000, { depth: 120, elbow: 60, noseY, wristY });
  const end = sample(1000 + descentMs, { depth: 10, elbow: 170, noseY: 0.4, wristY });
  return {
    samples: [start, peak, end], peak, peakDepth: 120, eccentricMs: 1000, concentricMs: descentMs,
    restBefore: [sample(-500, { depth: 180 - restElbow, elbow: restElbow })],
  };
}

test('pull-up: good rep has no warnings', () => {
  assert.deepEqual(warnings(pullUp.evaluate(pullUpRep({}))), []);
});

test('pull-up: chin below the bar is flagged', () => {
  assert.ok(warnings(pullUp.evaluate(pullUpRep({ noseY: 0.3 }))).includes('sali col mento sopra la sbarra'));
});

test('pull-up: partial bottom is flagged', () => {
  assert.ok(warnings(pullUp.evaluate(pullUpRep({ restElbow: 140 }))).includes('distendi bene le braccia'));
});

test('pull-up: dropping fast is flagged', () => {
  assert.ok(warnings(pullUp.evaluate(pullUpRep({ descentMs: 400 }))).includes('scendi controllato'));
});

test('pull-up: no rest window does not crash', () => {
  const rep = { ...pullUpRep({}), restBefore: [] };
  assert.deepEqual(warnings(pullUp.evaluate(rep)), []);
});

// ---------- registry ----------
test('getExercise finds every exercise and rejects unknown ids', () => {
  for (const e of EXERCISES) assert.equal(getExercise(e.id), e);
  assert.throws(() => getExercise('panca'));
});
