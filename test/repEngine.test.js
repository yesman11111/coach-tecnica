import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRepEngine } from '../src/repEngine.js';

/** Simula una ripetizione: profondità che sale fino a peak e torna a 0, un frame ogni stepMs. */
function repFrames(t0, { peak = 90, frames = 20, stepMs = 100 } = {}) {
  const half = frames / 2;
  return Array.from({ length: frames + 1 }, (_, i) => ({
    t: t0 + i * stepMs,
    depth: i <= half ? (peak * i) / half : (peak * (frames - i)) / half,
  }));
}

test('counts one rep for a full movement', () => {
  const engine = createRepEngine({ restMax: 30, activeMin: 60 });
  const done = repFrames(0).map((f) => engine.push(f)).filter(Boolean);
  assert.equal(done.length, 1);
  assert.equal(done[0].index, 1);
  assert.equal(done[0].peakDepth, 90);
  assert.equal(engine.count, 1);
});

test('measures eccentric and concentric time around the peak', () => {
  const engine = createRepEngine({ restMax: 30, activeMin: 60 });
  const [rep] = repFrames(0, { frames: 20, stepMs: 100 }).map((f) => engine.push(f)).filter(Boolean);
  // depth = 9·i: parte dall'ultimo frame sotto 30 (i=3, t=300), picco a t=1000,
  // chiude al primo frame di nuovo sotto 30 (i=17, t=1700)
  assert.equal(rep.peak.t, 1000);
  assert.equal(rep.eccentricMs, 700);
  assert.equal(rep.concentricMs, 700);
});

test('ignores a partial movement that never reaches activeMin', () => {
  const engine = createRepEngine({ restMax: 30, activeMin: 60 });
  const done = repFrames(0, { peak: 50 }).map((f) => engine.push(f)).filter(Boolean);
  assert.equal(done.length, 0);
  assert.equal(engine.count, 0);
});

test('does not double count jitter around a single threshold', () => {
  const engine = createRepEngine({ restMax: 30, activeMin: 60 });
  const jitter = [0, 61, 55, 62, 58, 63, 40, 61, 25].map((depth, i) => ({ t: i * 200, depth }));
  const done = jitter.map((f) => engine.push(f)).filter(Boolean);
  assert.equal(done.length, 1);
});

test('drops movements shorter than minRepMs', () => {
  const engine = createRepEngine({ restMax: 30, activeMin: 60, minRepMs: 600 });
  const done = repFrames(0, { frames: 4, stepMs: 50 }).map((f) => engine.push(f)).filter(Boolean);
  assert.equal(done.length, 0);
});

test('counts consecutive reps and passes the rest window before each', () => {
  const engine = createRepEngine({ restMax: 30, activeMin: 60 });
  const frames = [...repFrames(0), ...repFrames(3000)];
  const done = frames.map((f) => engine.push(f)).filter(Boolean);
  assert.deepEqual(done.map((r) => r.index), [1, 2]);
  assert.ok(done[1].restBefore.length > 0);
  assert.ok(done[1].restBefore.every((s) => s.depth < 30));
});

test('skips frames with non-finite depth', () => {
  const engine = createRepEngine({ restMax: 30, activeMin: 60 });
  assert.equal(engine.push({ t: 0, depth: NaN }), null);
  assert.equal(engine.state, 'rest');
});

test('reset clears the count', () => {
  const engine = createRepEngine({ restMax: 30, activeMin: 60 });
  repFrames(0).forEach((f) => engine.push(f));
  engine.reset();
  assert.equal(engine.count, 0);
  assert.equal(engine.state, 'rest');
});

test('rejects inverted thresholds', () => {
  assert.throws(() => createRepEngine({ restMax: 60, activeMin: 30 }));
});
