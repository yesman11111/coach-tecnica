// Riepilogo di una serie: conta le ripetizioni e gli errori ricorrenti, produce il testo da copiare.

/** @param {Array<{ index: number, feedback: Array<{ level: string, msg: string, speech?: string }> }>} reps */
export function buildSummary(exerciseName, reps) {
  const warnings = new Map();
  for (const rep of reps) {
    for (const f of rep.feedback) {
      if (f.level !== 'warn') continue;
      const key = f.speech ?? f.msg;
      const prev = warnings.get(key) ?? { label: f.msg.replace(/\s*\(.*\)$/, ''), reps: [] };
      warnings.set(key, { ...prev, reps: [...prev.reps, rep.index] });
    }
  }
  const clean = reps.filter((r) => r.feedback.every((f) => f.level !== 'warn')).length;
  return { exerciseName, total: reps.length, clean, issues: [...warnings.values()] };
}

export function summaryToText(summary, now = new Date()) {
  const date = now.toLocaleDateString('it-IT', { day: 'numeric', month: 'numeric' });
  const lines = [
    `${summary.exerciseName} – ${date}`,
    `Ripetizioni: ${summary.total} (pulite: ${summary.clean})`,
  ];
  if (summary.issues.length === 0) {
    lines.push('Nessun errore rilevato');
  } else {
    for (const issue of summary.issues) {
      lines.push(`• ${issue.label}: rip. ${issue.reps.join(', ')}`);
    }
  }
  return lines.join('\n');
}

/** Frase breve da pronunciare a fine ripetizione: numero + primo errore. */
export function repSpeech(index, feedback) {
  const firstWarn = feedback.find((f) => f.level === 'warn' && f.speech);
  return firstWarn ? `${index}, ${firstWarn.speech}` : `${index}`;
}
