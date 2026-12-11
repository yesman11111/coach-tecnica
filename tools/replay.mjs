import fs from 'node:fs';
const root = new URL('../src', import.meta.url).pathname;
const { createTracker } = await import(`${root}/tracker.js`);
const { getExercise } = await import(`${root}/exercises/index.js`);
const { createFatigueMonitor, liftDuration } = await import(`${root}/fatigue.js`);
const { repRange, createCalibration } = await import(`${root}/calibration.js`);
const d = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const ex = getExercise(d.exercise.id);
const tracker = createTracker(ex);
const fatigue = createFatigueMonitor();
const reps = [];
for (const f of d.frames) {
  if (!f.lm) { tracker.update(undefined, f.t); continue; }
  const lm = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
  d.keyPoints.forEach((i, k) => { const [x, y, v] = f.lm[k]; lm[i] = { x, y, visibility: v }; });
  const r = tracker.update(lm, f.t).rep;
  if (!r) continue;
  const lift = liftDuration(r, ex.lift);
  const fa = fatigue.push(lift);
  reps.push({ i: r.index, startS: (r.samples[0].t / 1000).toFixed(1), liftMs: Math.round(lift), riseMs: r.riseMs, fallMs: r.fallMs, loss: fa.lossPct, rir: fa.rir?.label, rom: repRange(r.samples)?.rom.toFixed(2), fb: r.feedback.map((x) => x.msg).join(' | ') });
}
console.table(reps);
console.log('fatica finale', fatigue.final);
const mem = new Map(); const cal = createCalibration({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: () => {} });
cal.learn(ex.id, reps.map((r) => ({ clean: !/Apertura|veloce/.test(r.fb), range: { rom: +r.rom, low: 0, high: +r.rom } })), 'x', ex.adaptive?.minRange);
console.log('taratura', cal.profile(ex.id));
