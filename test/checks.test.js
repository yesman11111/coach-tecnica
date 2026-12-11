import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  peakAtMost, peakAtLeast, peakLowerThan, restReachesAtLeast, restReachesAtMost,
  rangeAtMost, rangeAtLeast, phaseAtLeast, evaluateWith,
} from '../src/exercises/checks.js';
import { wristSpread, maxAbduction, frontKnee } from '../src/exercises/measures.js';
import { LM } from '../src/geometry.js';

const rep = {
  peak: { a: 50, wy: 0.4, sy: 0.3 },
  samples: [{ a: 10 }, { a: 50 }, { a: NaN }, { a: 30 }],
  restBefore: [{ a: 140 }, { a: 160 }],
  eccentricMs: 800,
  concentricMs: 2000,
  durationMs: 2800,
};

test('peak checks compare the peak value', () => {
  assert.equal(peakAtMost('a', 60, 'x')(rep), null);
  assert.equal(peakAtMost('a', 40, (v) => `v${v}`, 's')(rep).msg, 'v50');
  assert.equal(peakAtLeast('a', 60, 'basso', 's').speech, undefined);
  assert.equal(peakAtLeast('a', 60, 'basso', 's')(rep).msg, 'basso');
  assert.equal(peakAtLeast('a', 40, 'x')(rep), null);
});

test('peakLowerThan uses image y (down is bigger)', () => {
  assert.equal(peakLowerThan('wy', 'sy', 0.05, 'x')(rep), null);
  assert.ok(peakLowerThan('wy', 'sy', 0.2, 'x')(rep));
});

test('rest checks use the best value before the rep', () => {
  assert.equal(restReachesAtLeast('a', 155, 'x')(rep), null);
  assert.ok(restReachesAtLeast('a', 170, 'x')(rep));
  assert.equal(restReachesAtMost('a', 145, 'x')(rep), null);
  assert.ok(restReachesAtMost('a', 100, 'x')(rep));
  assert.equal(restReachesAtLeast('a', 1, 'x')({ restBefore: [] }), null);
  assert.equal(restReachesAtMost('a', 1, 'x')({ restBefore: [{ a: NaN }] }), null);
});

test('range checks ignore NaN and need two samples', () => {
  assert.equal(rangeAtMost('a', 40, 'x')(rep), null);
  assert.equal(rangeAtMost('a', 30, (v) => `${v}`)(rep).msg, '40');
  assert.equal(rangeAtLeast('a', 30, 'x')(rep), null);
  assert.ok(rangeAtLeast('a', 50, 'x')(rep));
  assert.equal(rangeAtMost('a', 1, 'x')({ samples: [{ a: 1 }] }), null);
  assert.equal(rangeAtLeast('a', 1, 'x')({ samples: [] }), null);
});

test('phase check shows the seconds', () => {
  assert.equal(phaseAtLeast('eccentricMs', 1000, 'Discesa veloce')(rep).msg, 'Discesa veloce (0.8")');
  assert.equal(phaseAtLeast('concentricMs', 1000, 'x')(rep), null);
  assert.equal(phaseAtLeast('eccentricMs', 1000, (ms) => `${ms}ms`)(rep).msg, '800ms');
});

test('evaluateWith returns ok when nothing is wrong', () => {
  assert.deepEqual(evaluateWith([() => null])(rep), [{ level: 'ok', msg: 'Ripetizione pulita' }]);
  assert.equal(evaluateWith([peakAtMost('a', 1, 'x', 's')])(rep)[0].speech, 's');
});

test('two-sided measures', () => {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 }));
  lm[LM.LEFT.SHOULDER] = { x: 0.6, y: 0.3 };
  lm[LM.RIGHT.SHOULDER] = { x: 0.4, y: 0.3 };
  lm[LM.LEFT.WRIST] = { x: 0.8, y: 0.3 };
  lm[LM.RIGHT.WRIST] = { x: 0.2, y: 0.3 };
  assert.ok(Math.abs(wristSpread(lm) - 3) < 1e-9);
  lm[LM.RIGHT.SHOULDER] = { x: 0.59, y: 0.3 };
  assert.ok(Number.isNaN(wristSpread(lm)));

  lm[LM.LEFT.HIP] = { x: 0.6, y: 0.6 };
  lm[LM.LEFT.ELBOW] = { x: 0.75, y: 0.3 };
  lm[LM.RIGHT.HIP] = { x: 0.4, y: 0.6 };
  lm[LM.RIGHT.SHOULDER] = { x: 0.4, y: 0.3 };
  lm[LM.RIGHT.ELBOW] = { x: 0.4, y: 0.45 };
  assert.ok(Math.abs(maxAbduction(lm) - 90) < 1e-6);

  lm[LM.LEFT.KNEE] = { x: 0.6, y: 0.8 };
  lm[LM.LEFT.ANKLE] = { x: 0.6, y: 1.0 };
  lm[LM.RIGHT.KNEE] = { x: 0.5, y: 0.6 };
  lm[LM.RIGHT.ANKLE] = { x: 0.5, y: 0.8 };
  assert.ok(Math.abs(frontKnee(lm) - 90) < 1e-6);
});
