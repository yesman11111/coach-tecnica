import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCalibration, repRange, personalRomWarning, CALIBRATION_KEY } from '../src/calibration.js';
import { compactFrame, createFrameLog, buildSetData, setFileBase, KEY_POINTS } from '../src/share.js';
import { historyToText, localDay } from '../src/history.js';
import { createAdaptiveDepth } from '../src/tracker.js';

function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
}

const clean = (rom, low = 20) => ({ clean: true, range: { rom, low, high: low + rom } });

test('repRange prefers the raw depth and needs two values', () => {
  assert.deepEqual(repRange([{ depth: 10 }, { depth: 70 }, { depth: 40 }]), { rom: 60, low: 10, high: 70 });
  assert.deepEqual(repRange([{ depth: 0, depthRaw: 90 }, { depth: 100, depthRaw: 125 }]), { rom: 35, low: 90, high: 125 });
  assert.equal(repRange([{ depth: 5 }]), null);
  assert.equal(repRange([{ depth: NaN }, { depth: NaN }]), null);
});

test('calibration activates after 6 clean reps and uses medians', () => {
  const cal = createCalibration(memoryStorage());
  cal.learn('leg-press', [clean(80), clean(82), { clean: false, range: { rom: 40, low: 20, high: 60 } }, clean(4)]);
  assert.deepEqual(cal.profile('leg-press'), { ready: false, count: 2, needed: 6 });
  cal.learn('leg-press', [clean(78), clean(84), clean(80), clean(90)]);
  const p = cal.profile('leg-press');
  assert.equal(p.ready, true);
  assert.equal(p.count, 6);
  assert.equal(p.rom, 81);
  assert.equal(p.low, 20);
  cal.learn('leg-press', []);
  assert.equal(cal.profile('leg-press').count, 6);
});

test('personal warning only for clearly shorter reps', () => {
  const profile = { ready: true, rom: 80 };
  assert.equal(personalRomWarning(profile, { rom: 70 }), null);
  const w = personalRomWarning(profile, { rom: 56 });
  assert.equal(w.msg, 'Più corta del tuo solito (−30%)');
  assert.equal(personalRomWarning({ ready: false }, { rom: 10 }), null);
  assert.equal(personalRomWarning(profile, null), null);
});

test('calibration can forget today, reset one exercise and survives bad data', () => {
  const storage = memoryStorage();
  const cal = createCalibration(storage);
  cal.learn('a', [clean(50), clean(50)], '2026-12-10T10:00:00Z');
  cal.learn('a', [clean(60)], '2026-12-11T10:00:00Z');
  cal.learn('b', [clean(30)], '2026-12-11T10:00:00Z');
  cal.forgetWhere((at) => at.startsWith('2026-12-11'));
  assert.equal(cal.profile('a').count, 2);
  assert.equal(cal.profile('b').count, 0);
  cal.reset('a');
  assert.equal(cal.profile('a').count, 0);
  storage.setItem(CALIBRATION_KEY, '[1,2]');
  assert.equal(cal.profile('a').count, 0);
  storage.setItem(CALIBRATION_KEY, '{rotto');
  assert.equal(cal.profile('a').count, 0);
});

test('calibration keeps working when storage is full', () => {
  const full = { getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem: () => {} };
  assert.doesNotThrow(() => createCalibration(full).learn('a', [clean(50)]));
});

test('adaptive depth seeded with the personal range counts from the first rep', () => {
  const a = createAdaptiveDepth(12, { low: 90, high: 125 });
  assert.equal(a.next(90), 0);
  assert.equal(a.next(125), 100);
  a.reset();
  assert.ok(Math.abs(a.next(107.5) - 50) < 1e-9);
});

test('compact frames keep key points and rounded metrics', () => {
  const lm = Array.from({ length: 33 }, (_, i) => ({ x: i / 100 + 0.00049, y: 0.5, visibility: 0.987 }));
  const f = compactFrame(1234.6, { knee: 92.345, depth: NaN }, lm);
  assert.equal(f.t, 1235);
  assert.deepEqual(f.m, { knee: 92.3, depth: null });
  assert.equal(f.lm.length, KEY_POINTS.length);
  assert.deepEqual(f.lm[1], [0.11, 0.5, 0.99]);
  assert.equal(compactFrame(0, undefined, undefined).lm, null);
});

test('frame log caps, copies and resets', () => {
  const log = createFrameLog();
  for (let i = 0; i < 9005; i++) log.push({ t: i });
  assert.equal(log.frames.length, 9000);
  const copy = log.frames;
  log.reset();
  assert.equal(log.frames.length, 0);
  assert.equal(copy.length, 9000);
});

test('set data is relative to the first frame and aligned to the video', () => {
  const result = {
    exerciseId: 'leg-press', setNumber: 2, load: 120,
    summary: { exerciseName: 'Leg press', total: 1, clean: 1, issues: [] },
    compare: { msg: 'Serie 2: 1 su 7' }, fatigue: null, sides: null,
    recording: { startedAt: 1000 },
    reps: [{ index: 1, startT: 3500, liftMs: 812.4, lossPct: null, range: { rom: 80.04, low: 10, high: 90.04 }, feedback: [{ level: 'ok', msg: 'Profondità ok' }] }],
  };
  const data = buildSetData(result, [{ t: 3000, m: {}, lm: null }, { t: 3033, m: {}, lm: null }], { at: 'x', day: 'lun', target: '120 kg · 8/7/7' });
  assert.equal(data.videoOffsetSec, 2);
  assert.deepEqual(data.frames.map((f) => f.t), [0, 33]);
  assert.equal(data.reps[0].startMs, 500);
  assert.equal(data.reps[0].liftMs, 812);
  assert.equal(data.reps[0].range.rom, 80);
  assert.deepEqual(data.reps[0].feedback, ['ok: Profondità ok']);
  assert.equal(buildSetData({ ...result, recording: null, reps: [] }, [], {}).videoOffsetSec, null);
  assert.equal(setFileBase('rdl', 3, new Date(2026, 11, 14, 9, 5)), '2026-12-14_0905_rdl_s3');
});

test('history export groups sets by local day', () => {
  assert.equal(historyToText([]), 'Storico vuoto');
  const text = historyToText([
    { at: new Date(2026, 11, 14, 10, 5).toISOString(), day: 'lun', exerciseId: 'rdl', setNumber: 1, load: 27.5, reps: 8, clean: 8, issues: [] },
    { at: new Date(2026, 11, 14, 10, 0).toISOString(), day: 'lun', exerciseId: 'leg-press', setNumber: 1, load: 120, reps: 8, clean: 6, targetReps: 8, rir: 'RIR ~1', issues: ['Discesa veloce'], sides: null },
    { at: new Date(2026, 11, 16, 18, 0).toISOString(), day: 'mer', exerciseId: 'pull-up', setNumber: 1, load: 0, reps: 10, clean: 10 },
  ], (id) => id.toUpperCase());
  const lines = text.split('\n');
  assert.equal(lines[2], '14/12 (lun)');
  assert.equal(lines[3], 'LEG-PRESS s1: 120 kg × 8 (6 pulite) · obiettivo 8 · RIR ~1 · errori: Discesa veloce');
  assert.equal(lines[4], 'RDL s1: 27,5 kg × 8 (8 pulite)');
  assert.equal(lines[7], 'PULL-UP s1: corpo libero × 10 (10 pulite)');
  assert.equal(localDay(new Date(2026, 0, 5, 0, 30)), '2026-01-05');
});

// ---------- correzioni dalla prima serie reale (alzate posteriori, 11/12) ----------
import { summarize } from '../src/repEngine.js';
import { liftDuration } from '../src/fatigue.js';
import { phaseAtLeast } from '../src/exercises/checks.js';

test('rise and fall times leave out the pause at the top', () => {
  const s = (t, d) => ({ t, depth: d });
  const rep = summarize([s(0, 0), s(500, 50), s(1000, 95), s(2000, 100), s(3000, 96), s(3500, 50), s(4000, 10)]);
  assert.equal(rep.riseMs, 1000);
  assert.equal(rep.fallMs, 1000);
  assert.equal(rep.eccentricMs, 2000);
});

test('adaptive first rep: the peak follows the raw depth, not the normalized 100s', () => {
  const s = (t, raw) => ({ t, depth: 100, depthRaw: raw });
  const rep = summarize([{ t: 0, depth: 0, depthRaw: 1.4 }, s(100, 1.9), s(500, 3.0), s(900, 3.5), { t: 2000, depth: 10, depthRaw: 1.5 }]);
  assert.equal(rep.peak.t, 900);
  assert.equal(rep.riseMs, 900);
});

test('lift duration prefers movement time and drops impossible values', () => {
  assert.equal(liftDuration({ riseMs: 900, eccentricMs: 2500 }, 'toPeak'), 900);
  assert.equal(liftDuration({ fallMs: 1100, concentricMs: 3000 }, 'fromPeak'), 1100);
  assert.ok(Number.isNaN(liftDuration({ riseMs: 16 }, 'toPeak')));
});

test('phase checks use movement time with a scaled limit', () => {
  const check = phaseAtLeast('concentricMs', 1200, 'Ritorno veloce');
  assert.equal(check({ concentricMs: 2500, fallMs: 1000 }), null); // 1000 ≥ 900
  assert.ok(check({ concentricMs: 2500, fallMs: 800 }));
  assert.ok(check({ concentricMs: 1000 })); // senza tempi di movimento: soglia piena
});

test('calibration accepts a smaller minimum for ratio-based exercises', () => {
  const cal = createCalibration(memoryStorage());
  cal.learn('rear-delt-cable', [clean(1.8), clean(1.9)], 'x');
  assert.equal(cal.profile('rear-delt-cable').count, 0);
  cal.learn('rear-delt-cable', [clean(1.8), clean(1.9)], 'x', 0.5);
  assert.equal(cal.profile('rear-delt-cable').count, 2);
});
