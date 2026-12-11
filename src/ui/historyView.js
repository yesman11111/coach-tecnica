// Schermata storico: andamento di un esercizio e ultime serie.

import { $, h } from './dom.js';
import { EXERCISES } from '../exercises/index.js';
import { progressByDay, shortDate, estimateOneRepMax } from '../history.js';
import { renderLineChart } from '../chart.js';
import { formatLoad } from '../targets.js';

const LAST_SETS = 15;

function setLine(e) {
  const load = e.load > 0 ? `${formatLoad(e.load)} × ` : '';
  const parts = [`${shortDate(e.at.slice(0, 10))} · serie ${e.setNumber ?? '–'}`, `${load}${e.reps} rip. (${e.clean} pulite)`];
  if (e.targetReps) parts.push(`obiettivo ${e.targetReps}`);
  if (e.rir) parts.push(e.rir);
  return parts.join(' · ');
}

export function renderHistory(history, exerciseId, onChange) {
  const all = history.all();
  const withData = new Set(all.map((e) => e.exerciseId));
  const select = $('history-exercise');
  select.replaceChildren(
    ...EXERCISES.map((ex) => h('option', { text: withData.has(ex.id) ? ex.name : `${ex.name} (vuoto)`, attrs: { value: ex.id } })),
  );
  select.value = exerciseId;
  select.onchange = () => onChange(select.value);

  const entries = all.filter((e) => e.exerciseId === exerciseId);
  const progress = progressByDay(entries);
  const chartBox = $('history-chart');
  const stats = $('history-stats');
  if (!entries.length) {
    chartBox.replaceChildren(h('p', { className: 'empty', text: 'Ancora nessuna serie salvata per questo esercizio.' }));
    stats.textContent = '';
    $('history-list').replaceChildren();
    return;
  }

  const unit = progress[0].unit;
  const title = unit === 'kg' ? 'Massimale stimato per seduta (kg)' : 'Ripetizioni migliori per seduta';
  chartBox.replaceChildren(
    h('p', { className: 'chart-title', text: title }),
    renderLineChart(progress.map((p) => ({ label: shortDate(p.date), value: p.value })), { title }),
  );
  const first = progress[0].value;
  const last = progress[progress.length - 1].value;
  const delta = Math.round((last - first) * 10) / 10;
  const best = unit === 'kg'
    ? Math.max(...entries.map((e) => estimateOneRepMax(e.load, e.reps) ?? 0))
    : Math.max(...entries.map((e) => e.reps));
  stats.textContent = `${progress.length} sedute · ${entries.length} serie · migliore ${best} ${unit}`
    + (progress.length > 1 ? ` · ${delta >= 0 ? '+' : ''}${String(delta).replace('.', ',')} ${unit} dalla prima` : '');

  $('history-list').replaceChildren(
    ...entries.slice(-LAST_SETS).reverse().map((e) => h('li', { text: setLine(e) })),
  );
}
