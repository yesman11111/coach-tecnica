import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSummary, summaryToText, repSpeech } from '../src/setSummary.js';

const ok = { level: 'ok', msg: 'Profondità ok (90°)' };
const shallow = { level: 'warn', msg: 'Poco profonda: ginocchio a 120°', speech: 'scendi di più' };
const fast = { level: 'warn', msg: 'Discesa veloce (0.6")', speech: 'scendi più lento' };

test('buildSummary groups warnings by type with rep numbers', () => {
  const s = buildSummary('Leg press', [
    { index: 1, feedback: [ok] },
    { index: 2, feedback: [shallow] },
    { index: 3, feedback: [shallow, fast] },
  ]);
  assert.equal(s.total, 3);
  assert.equal(s.clean, 1);
  assert.deepEqual(s.issues.map((i) => i.reps), [[2, 3], [3]]);
  assert.equal(s.issues[1].label, 'Discesa veloce');
});

test('summaryToText lists issues, or says none', () => {
  const withIssues = summaryToText(buildSummary('Leg press', [{ index: 1, feedback: [shallow] }]), new Date(2026, 11, 14));
  assert.match(withIssues, /Leg press – 14\/12/);
  assert.match(withIssues, /Ripetizioni: 1 \(pulite: 0\)/);
  assert.match(withIssues, /rip\. 1/);
  const clean = summaryToText(buildSummary('Trazioni', [{ index: 1, feedback: [ok] }]));
  assert.match(clean, /Nessun errore/);
});

test('repSpeech says the count and the first warning only', () => {
  assert.equal(repSpeech(4, [ok]), '4');
  assert.equal(repSpeech(5, [shallow, fast]), '5, scendi di più');
});
