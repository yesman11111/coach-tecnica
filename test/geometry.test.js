import { test } from 'node:test';
import assert from 'node:assert/strict';
import { angleAt, angleFromVertical, pickSide, isVisible, createSmoother, LM } from '../src/geometry.js';

const p = (x, y, visibility = 1) => ({ x, y, visibility });
const close = (a, b, eps = 0.5) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test('angleAt returns 90 for a right angle', () => {
  close(angleAt(p(0, 0), p(0, 1), p(1, 1)), 90);
});

test('angleAt returns 180 for a straight line', () => {
  close(angleAt(p(0, 0), p(0, 1), p(0, 2)), 180);
});

test('angleAt returns NaN when two points coincide', () => {
  assert.ok(Number.isNaN(angleAt(p(0, 0), p(0, 0), p(1, 1))));
});

test('angleFromVertical is 0 when standing straight', () => {
  // spalla sopra l'anca (y minore = più in alto)
  close(angleFromVertical(p(0.5, 0.6), p(0.5, 0.3)), 0);
});

test('angleFromVertical is 90 when torso is horizontal, on either side', () => {
  close(angleFromVertical(p(0.5, 0.6), p(0.8, 0.6)), 90);
  close(angleFromVertical(p(0.5, 0.6), p(0.2, 0.6)), 90);
});

test('angleFromVertical is 45 halfway', () => {
  close(angleFromVertical(p(0.5, 0.6), p(0.6, 0.5)), 45);
});

test('pickSide prefers the more visible side', () => {
  const lm = Array.from({ length: 33 }, () => p(0, 0, 0.1));
  for (const i of [LM.RIGHT.SHOULDER, LM.RIGHT.HIP, LM.RIGHT.KNEE, LM.RIGHT.ANKLE]) lm[i] = p(0, 0, 0.9);
  assert.equal(pickSide(lm), LM.RIGHT);
});

test('isVisible checks every index against the threshold', () => {
  const lm = [p(0, 0, 0.9), p(0, 0, 0.3)];
  assert.equal(isVisible(lm, [0]), true);
  assert.equal(isVisible(lm, [0, 1]), false);
  assert.equal(isVisible(lm, [5]), false);
});

test('createSmoother moves towards the new value and ignores NaN', () => {
  const smooth = createSmoother(0.5);
  assert.equal(smooth(10), 10);
  assert.equal(smooth(20), 15);
  assert.equal(smooth(NaN), 15);
});
