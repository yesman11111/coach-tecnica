import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFatigueMonitor, liftDuration, rirFromLoss } from '../src/fatigue.js';
import {
  getTarget, formatTarget, formatLoad, targetRepsFor, compareWithTarget, formatClock,
} from '../src/targets.js';
import { createRestTimer } from '../src/restTimer.js';
import { byMovement, byFrontLeg, compareSides } from '../src/sides.js';
import { createHistory, estimateOneRepMax, progressByDay, shortDate, HISTORY_KEY } from '../src/history.js';
import { chartPoints, linePath } from '../src/chart.js';
import { worstRep, seekTime, fileExtension } from '../src/recorder.js';
import { parseLoad } from '../src/ui/dom.js';
import { DAYS } from '../src/exercises/index.js';

// ---------- fatica ----------
test('fatigue: no estimate during the baseline reps', () => {
  const f = createFatigueMonitor();
  assert.equal(f.push(1000).rir, null);
  assert.equal(f.push(900).rir, null);
  assert.equal(f.final, null);
});

test('fatigue: slowing down lowers the RIR and alerts once per level', () => {
  const f = createFatigueMonitor();
  f.push(1000);
  f.push(900); // riferimento: la più veloce delle prime due
  assert.equal(f.push(950).rir.rir, 3);
  const r1 = f.push(1250); // -28%
  assert.equal(r1.rir.label, 'RIR ~1');
  assert.equal(r1.alert.speech, 'ancora una o due');
  assert.equal(f.push(1260).alert, null); // stesso livello: niente ripetizione
  const r2 = f.push(1600); // -44%
  assert.equal(r2.alert.speech, 'vicino al cedimento');
  assert.equal(r2.rir.rir, 0);
  assert.equal(f.final.lossPct, 44);
  f.reset();
  assert.equal(f.final, null);
});

test('fatigue: a straight jump to failure announces failure, then nothing lower', () => {
  const f = createFatigueMonitor();
  f.push(800);
  f.push(800);
  assert.equal(f.push(1500).alert.speech, 'vicino al cedimento');
  assert.equal(f.push(1100).alert, null);
});

test('fatigue: ignores invalid durations and picks the lifting phase', () => {
  const f = createFatigueMonitor();
  assert.equal(f.push(0).lossPct, null);
  assert.equal(f.push(NaN).lossPct, null);
  const rep = { eccentricMs: 700, concentricMs: 1800 };
  assert.equal(liftDuration(rep, 'toPeak'), 700);
  assert.equal(liftDuration(rep, 'fromPeak'), 1800);
  assert.equal(liftDuration(rep), 700);
  assert.equal(rirFromLoss(18).label, 'RIR ~2');
});

// ---------- obiettivi ----------
test('every exercise of every day has a target', () => {
  for (const day of DAYS) {
    for (const ex of day.exercises) assert.ok(getTarget(day.id, ex.id), `${day.id}:${ex.id}`);
  }
  assert.equal(getTarget('lun', 'flies'), null);
});

test('targets format and compare', () => {
  const lp = { load: 120, reps: [8, 7, 7], restSec: 150, note: '' }; // fisso: i carichi reali cambiano ogni settimana
  assert.equal(formatTarget(lp), '120 kg · 8/7/7');
  assert.ok(formatTarget(getTarget('lun', 'leg-press')));
  assert.equal(formatTarget({ load: 0, reps: [10, 9, 8], restSec: 120, note: '' }), 'corpo libero · 10/9/8');
  assert.equal(formatTarget({ load: null, reps: [12, 12], restSec: 60, note: '' }), '12/12');
  assert.ok(formatTarget(getTarget('mer', 'pull-up')).startsWith('corpo libero'));
  assert.equal(formatTarget(null), '');
  assert.equal(formatLoad(27.5), '27,5 kg');
  assert.equal(formatLoad(null), '');
  assert.equal(targetRepsFor(lp, 2), 7);
  assert.equal(targetRepsFor(lp, 4), null);
  assert.equal(targetRepsFor(null, 1), null);
  assert.equal(compareWithTarget(lp, 1, 9).msg, 'Serie 1: 9 su 8 (+1), obiettivo raggiunto');
  assert.equal(compareWithTarget(lp, 2, 7).msg, 'Serie 2: 7 su 7 (=), obiettivo raggiunto');
  assert.equal(compareWithTarget(lp, 3, 5).diff, -2);
  assert.match(compareWithTarget(lp, 4, 6).msg, /Serie extra/);
  assert.equal(compareWithTarget(null, 1, 6).msg, '');
  assert.equal(formatClock(150), '2:30');
  assert.equal(formatClock(9.2), '0:10');
  assert.equal(formatClock(-3), '0:00');
});

test('cable loads in the targets respect 5 kg steps', () => {
  const cables = ['lateral-cable', 'lat-neutral', 'cable-curl', 'french-press', 'pushdown-rope', 'standing-cable-press', 'cable-row', 'flies', 'low-high-flies', 'rear-delt-cable', 'lat-wide', 'pullover', 'pushdown-bar'];
  for (const day of DAYS) {
    for (const ex of day.exercises) {
      const t = getTarget(day.id, ex.id);
      if (cables.includes(ex.id) && t.load) assert.equal(t.load % 5, 0, `${day.id}:${ex.id}`);
    }
  }
});

// ---------- recupero ----------
function fakeClock() {
  let now = 0;
  let fn = null;
  return {
    now: () => now,
    every: (f) => { fn = f; return 1; },
    cancel: () => { fn = null; },
    advance(ms) { now += ms; fn?.(); },
    get active() { return fn !== null; },
  };
}

test('rest timer ticks, warns at 10 seconds and finishes', () => {
  const clock = fakeClock();
  const ticks = [];
  let warned = 0;
  let done = 0;
  const timer = createRestTimer({ onTick: (s) => ticks.push(s), onWarning: () => warned++, onDone: () => done++, ...clock });
  timer.start(30);
  assert.equal(ticks[0], 30);
  assert.equal(timer.running, true);
  clock.advance(15000);
  assert.equal(warned, 0);
  clock.advance(6000);
  assert.equal(warned, 1);
  clock.advance(1000);
  assert.equal(warned, 1);
  clock.advance(9000);
  assert.equal(done, 1);
  assert.equal(ticks.at(-1), 0);
  assert.equal(timer.running, false);
});

test('rest timer +30 extends and re-arms the warning; stop cancels', () => {
  const clock = fakeClock();
  let warned = 0;
  let done = 0;
  const timer = createRestTimer({ onTick: () => {}, onWarning: () => warned++, onDone: () => done++, ...clock });
  timer.add(30); // fermo: non fa niente
  timer.start(12);
  clock.advance(3000);
  assert.equal(warned, 1);
  timer.add(30); // mancano 39"
  clock.advance(25000);
  assert.equal(warned, 1);
  clock.advance(5000); // mancano 9"
  assert.equal(warned, 2);
  timer.stop();
  clock.advance(60000);
  assert.equal(done, 0);
});

// ---------- lati ----------
const samples = (pairs) => pairs.map(([l, r]) => ({ elbowL: l, elbowR: r }));

test('byMovement: arm that moved, both arms, or none', () => {
  const cfg = byMovement('elbowL', 'elbowR', { better: 'lower' });
  assert.deepEqual(cfg.classify({ samples: samples([[170, 170], [60, 168], [170, 171]]) }), [{ side: 'sx', value: 60 }]);
  assert.deepEqual(cfg.classify({ samples: samples([[170, 170], [55, 70], [170, 170]]) }), [{ side: 'sx', value: 55 }, { side: 'dx', value: 70 }]);
  assert.deepEqual(cfg.classify({ samples: samples([[170, NaN], [160, NaN]]) }), []);
  const ext = byMovement('elbowL', 'elbowR', { better: 'higher' });
  assert.deepEqual(ext.classify({ samples: samples([[80, 90], [165, 90], [80, 90]]) }), [{ side: 'sx', value: 165 }]);
});

test('byFrontLeg uses the more horizontal thigh', () => {
  const cfg = byFrontLeg();
  assert.deepEqual(cfg.classify({ peak: { thighL: 80, thighR: 20, kneeL: 92, kneeR: 100 } }), [{ side: 'sx', value: 92 }]);
  assert.deepEqual(cfg.classify({ peak: { thighL: 10, thighR: 85, kneeL: 100, kneeR: 95 } }), [{ side: 'dx', value: 95 }]);
  assert.deepEqual(cfg.classify({ peak: { thighL: NaN, thighR: 85, kneeL: 1, kneeR: 1 } }), []);
});

test('compareSides finds the weaker side or says they are balanced', () => {
  const cfg = { better: 'lower' };
  const uneven = compareSides([[{ side: 'sx', value: 100 }], [{ side: 'sx', value: 104 }], [{ side: 'dx', value: 90 }], [{ side: 'dx', value: 90 }]], cfg);
  assert.equal(uneven.weaker, 'sx');
  assert.equal(uneven.gap, 12);
  assert.match(uneven.msg, /la sinistra fa meno escursione/);
  const even = compareSides([[{ side: 'sx', value: 92 }, { side: 'dx', value: 95 }]], cfg);
  assert.equal(even.weaker, null);
  assert.match(even.msg, /lati equilibrati/);
  const repsGap = compareSides([[{ side: 'sx', value: 92 }], [{ side: 'sx', value: 92 }], [{ side: 'dx', value: 93 }]], cfg);
  assert.match(repsGap.msg, /ripetizioni diverse/);
  assert.equal(compareSides([[{ side: 'sx', value: 92 }], []], cfg).msg, null);
  const higher = compareSides([[{ side: 'sx', value: 170 }], [{ side: 'dx', value: 150 }]], { better: 'higher' });
  assert.equal(higher.weaker, 'dx');
});

// ---------- storico ----------
function memoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, v),
    removeItem: (k) => data.delete(k),
  };
}

test('history saves, filters and survives broken data', () => {
  const storage = memoryStorage();
  const h = createHistory(storage);
  assert.deepEqual(h.all(), []);
  assert.equal(h.add({ at: '2026-12-14T09:00:00Z', exerciseId: 'leg-press', reps: 8, load: 120, clean: 7 }), true);
  h.add({ at: '2026-12-14T09:05:00Z', exerciseId: 'rdl', reps: 8, load: 30, clean: 8 });
  assert.equal(h.forExercise('leg-press').length, 1);
  assert.throws(() => h.add({ reps: 3 }), /non valida/);
  storage.setItem(HISTORY_KEY, '{rotto');
  assert.deepEqual(h.all(), []);
  storage.setItem(HISTORY_KEY, JSON.stringify([{ nope: 1 }, { at: 'x', exerciseId: 'a', reps: 1 }]));
  assert.equal(h.all().length, 1);
  h.clear();
  assert.deepEqual(h.all(), []);
});

test('history reports a failed save instead of throwing', () => {
  const full = { getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); }, removeItem: () => {} };
  assert.equal(createHistory(full).add({ at: '2026-12-14', exerciseId: 'x', reps: 1 }), false);
});

test('progress by day uses estimated 1RM, or reps for bodyweight', () => {
  assert.equal(estimateOneRepMax(120, 8), 152);
  assert.equal(estimateOneRepMax(0, 8), null);
  assert.equal(estimateOneRepMax(100, 0), null);
  const p = progressByDay([
    { at: '2026-12-21T09:00:00Z', load: 120, reps: 9 },
    { at: '2026-12-14T09:00:00Z', load: 120, reps: 8 },
    { at: '2026-12-14T09:04:00Z', load: 120, reps: 7 },
  ]);
  assert.deepEqual(p.map((d) => d.date), ['2026-12-14', '2026-12-21']);
  assert.equal(p[0].value, 152);
  assert.equal(p[0].sets, 2);
  assert.equal(p[0].totalReps, 15);
  assert.equal(p[1].unit, 'kg');
  const bw = progressByDay([{ at: '2026-12-16T09:00:00Z', load: 0, reps: 10 }, { at: '2026-12-16T09:03:00Z', load: 0, reps: 9 }]);
  assert.deepEqual([bw[0].value, bw[0].unit], [10, 'rip']);
  assert.equal(shortDate('2026-12-04'), '4/12');
});

// ---------- grafico ----------
test('chart points fit the box; flat series sits in the middle', () => {
  const pts = chartPoints([100, 110, 120], { width: 200, height: 100, pad: 10 });
  assert.deepEqual(pts.map((p) => Math.round(p.x)), [10, 100, 190]);
  assert.equal(pts[0].y, 90);
  assert.equal(pts[2].y, 10);
  assert.deepEqual(chartPoints([5, 5], { width: 100, height: 80 }).map((p) => p.y), [40, 40]);
  assert.deepEqual(chartPoints([7], { width: 100, height: 80 }), [{ x: 50, y: 40 }]);
  assert.deepEqual(chartPoints([], { width: 1, height: 1 }), []);
  assert.equal(linePath([{ x: 1, y: 2 }, { x: 3, y: 4 }]), 'M1.0 2.0 L3.0 4.0');
});

// ---------- registrazione ----------
test('worst rep has the most warnings, then the slowest', () => {
  const warn = { level: 'warn', msg: 'x' };
  const ok = { level: 'ok', msg: 'ok' };
  assert.equal(worstRep([{ index: 1, feedback: [ok] }]), null);
  const reps = [
    { index: 1, feedback: [warn], liftMs: 900 },
    { index: 2, feedback: [warn, warn], liftMs: 800 },
    { index: 3, feedback: [warn, warn], liftMs: 1200 },
  ];
  assert.equal(worstRep(reps).index, 3);
  assert.equal(seekTime({ startT: 7000 }, 2000), 4.5);
  assert.equal(seekTime({ startT: 2100 }, 2000), 0);
  assert.equal(fileExtension('video/mp4;codecs=avc1'), 'mp4');
  assert.equal(fileExtension('video/webm'), 'webm');
});

test('parseLoad accepts commas and rejects nonsense', () => {
  assert.equal(parseLoad('27,5'), 27.5);
  assert.equal(parseLoad(' 120 '), 120);
  assert.equal(parseLoad(''), null);
  assert.equal(parseLoad('abc'), null);
  assert.equal(parseLoad('-5'), null);
  assert.equal(parseLoad('900'), null);
  assert.equal(parseLoad(undefined), null);
});
