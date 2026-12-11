// Schermata di fine serie: risultato, confronto con l'obiettivo, fatica, lati, video, recupero.

import { $, h, setStatus } from './dom.js';
import { formatClock } from '../targets.js';
import { worstRep, seekTime, fileExtension } from '../recorder.js';

function renderLines(result) {
  const lines = [];
  if (result.compare?.msg) lines.push({ text: result.compare.msg, level: result.compare.diff >= 0 ? 'ok' : 'warn' });
  if (result.fatigue) {
    lines.push({ text: `Fatica stimata: ${result.fatigue.rir.label} (rallentamento ${result.fatigue.lossPct}%)`, level: 'info' });
  }
  if (result.sides?.msg) lines.push({ text: result.sides.msg, level: result.sides.weaker ? 'warn' : 'ok' });
  $('summary-lines').replaceChildren(...lines.map((l) => h('li', { className: `line-${l.level}`, text: l.text })));
}

function renderIssues(summary) {
  $('summary-issues').replaceChildren(
    ...summary.issues.map((issue) => h('li', { text: `${issue.label} – rip. ${issue.reps.join(', ')}` })),
  );
}

function renderReps(reps, onSeek) {
  $('summary-reps').replaceChildren(
    ...reps.map((rep) => {
      const lines = rep.feedback.map((f) => h('div', { className: f.level, text: f.msg }));
      if (rep.lossPct != null && rep.lossPct >= 15) lines.push(h('div', { className: 'info', text: `Più lenta del ${rep.lossPct}%` }));
      const body = h('span', {}, lines);
      const num = h('strong', { text: String(rep.index) });
      if (!onSeek) return h('li', {}, [num, body]);
      const btn = h('button', { className: 'rep-seek', attrs: { type: 'button', 'aria-label': `Rivedi la ripetizione ${rep.index}` } }, [num, body]);
      btn.addEventListener('click', () => onSeek(rep));
      return h('li', {}, [btn]);
    }),
  );
}

function renderVideo(result) {
  const section = $('summary-video');
  const video = $('review-video');
  const rec = result.recording;
  section.hidden = !rec;
  if (!rec) {
    video.removeAttribute('src');
    return null;
  }
  video.src = rec.url;
  const date = new Date().toISOString().slice(0, 10);
  const save = $('btn-save-video');
  save.href = rec.url;
  save.download = `serie-${result.exerciseId}-${date}.${fileExtension(rec.mime)}`;

  const seek = (rep) => {
    video.currentTime = seekTime(rep, rec.startedAt);
    video.play().catch(() => {});
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const worst = worstRep(result.reps);
  const btn = $('btn-worst');
  btn.hidden = !worst;
  btn.textContent = worst ? `Rivedi la peggiore (rip. ${worst.index})` : '';
  btn.onclick = worst ? () => seek(worst) : null;
  return seek;
}

export function renderSummary(result) {
  const { summary } = result;
  $('summary-exercise').textContent = `${summary.exerciseName}${result.setLabel ? ` · ${result.setLabel}` : ''}`;
  $('summary-total').textContent = String(summary.total);
  $('summary-clean').textContent = summary.total ? `${summary.clean} pulite su ${summary.total}` : 'Nessuna ripetizione rilevata';
  renderLines(result);
  renderIssues(summary);
  const seek = renderVideo(result);
  renderReps(result.reps, seek);
  setStatus($('copy-status'), result.saved === false ? 'Attenzione: lo storico non è stato salvato (memoria del browser piena?).' : '', result.saved === false);
}

// ---------- recupero ----------
export function showRest(seconds) {
  $('rest').hidden = false;
  $('rest').classList.remove('is-done');
  setRestClock(seconds);
}

export function setRestClock(seconds) {
  $('rest-clock').textContent = formatClock(seconds);
}

export function restDone() {
  $('rest').classList.add('is-done');
  $('rest-label').textContent = 'Si riparte';
}

export function hideRest() {
  $('rest').hidden = true;
  $('rest-label').textContent = 'Recupero';
}
