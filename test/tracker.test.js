import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTracker } from '../src/tracker.js';
import { legPress } from '../src/exercises/legPress.js';
import { LM } from '../src/geometry.js';

/** Landmark sintetici di profilo sinistro con il ginocchio all'angolo dato. */
function legPressPose(kneeDeg, visibility = 0.95) {
  const lm = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0.05 }));
  const knee = { x: 0.5, y: 0.5 };
  const hip = { x: 0.3, y: 0.5 }; // coscia orizzontale verso sinistra
  const rad = (kneeDeg * Math.PI) / 180;
  const ankle = { x: knee.x - 0.2 * Math.cos(rad), y: knee.y + 0.2 * Math.sin(rad) };
  lm[LM.LEFT.HIP] = { ...hip, visibility };
  lm[LM.LEFT.KNEE] = { ...knee, visibility };
  lm[LM.LEFT.ANKLE] = { ...ankle, visibility };
  lm[LM.LEFT.SHOULDER] = { x: 0.2, y: 0.3, visibility };
  return lm;
}

test('tracker counts a leg press rep from landmarks and evaluates it', () => {
  const tracker = createTracker(legPress);
  const angles = [165, 165, 165, 165, 165, 165, 150, 130, 110, 95, 88, 88, 95, 115, 135, 155, 165, 165, 165];
  const reps = angles
    .map((deg, i) => tracker.update(legPressPose(deg), i * 250))
    .map((f) => f.rep)
    .filter(Boolean);
  assert.equal(reps.length, 1);
  assert.equal(tracker.count, 1);
  assert.ok(reps[0].feedback.some((f) => f.level === 'ok'));
});

test('tracker reports not visible when landmarks are missing or hidden', () => {
  const tracker = createTracker(legPress);
  assert.equal(tracker.update(undefined, 0).visible, false);
  assert.equal(tracker.update(legPressPose(160, 0.2), 0).visible, false);
});

test('tracker reset clears the count', () => {
  const tracker = createTracker(legPress);
  [165, 120, 90, 120, 165, 165].forEach((d, i) => tracker.update(legPressPose(d), i * 400));
  tracker.reset();
  assert.equal(tracker.count, 0);
});
