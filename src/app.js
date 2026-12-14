import { DAYS, EXERCISES, getExercise, defaultDay } from './exercises/index.js';
import { createTracker } from './tracker.js';
import { createPersonLock } from './person.js';
import { loadPoseLandmarker } from './pose.js';
import { createVoice } from './voice.js';
import { buildSummary, summaryToText, repSpeech } from './setSummary.js';
import { createFatigueMonitor, liftDuration } from './fatigue.js';
import { getTarget, formatTarget, formatLoad, formatClock, targetRepsFor, compareWithTarget, TARGETS_WEEK } from './targets.js';
import { createRestTimer } from './restTimer.js';
import { compareSides } from './sides.js';
import { createSetRecorder, recordingSupported } from './recorder.js';
import { createHistory, historyToText, localDay, shortDate } from './history.js';
import { createCalibration, repRange, personalRomWarning } from './calibration.js';
import { createFrameLog, compactFrame, buildSetData, setFileBase, sendToCoach } from './share.js';
import { $, h, setStatus, show, parseLoad } from './ui/dom.js';
import { drawOverlay, setFeedback, popCount, setRir } from './ui/live.js';
import * as summaryView from './ui/summaryView.js';
import { renderHistory } from './ui/historyView.js';

const voice = createVoice();
const history = createHistory();
const calibration = createCalibration();
const frameLog = createFrameLog();
const person = createPersonLock();
const NOT_VISIBLE_GRACE_MS = 1200; // avviso "non ti vedo" solo se dura
const DEFAULT_REST_SEC = 90;

const state = {
  dayId: defaultDay(),
  exercise: EXERCISES[0],
  target: null,
  setNumber: 1,
  load: null,
  landmarker: null,
  tracker: null,
  fatigue: null,
  recorder: null,
  recording: null,
  reps: [],
  stream: null,
  wakeLock: null,
  running: false,
  source: 'camera', // 'camera' | 'file'
  lastVisibleAt: 0,
  position: 'waiting', // 'waiting' | 'ready' | 'finished'
  result: null,
  historyBack: 'screen-setup',
  historyExerciseId: null,
  profile: null,
  frames: [],
};

const rest = createRestTimer({
  onTick: (s) => summaryView.setRestClock(s),
  onWarning: () => voice.speak('dieci secondi'),
  onDone: () => {
    summaryView.restDone();
    voice.speak(`Si riparte: serie ${state.setNumber}`);
    releaseScreen();
  },
});

// ---------- scelta giorno ed esercizio ----------
function renderDayTabs() {
  const tabs = $('day-tabs');
  for (const day of DAYS) {
    const btn = h('button', { className: 'day-tab', text: day.label.slice(0, 3), attrs: { type: 'button', role: 'tab', 'aria-label': day.label } });
    btn.dataset.day = day.id;
    btn.addEventListener('click', () => selectDay(day.id));
    tabs.append(btn);
  }
  selectDay(state.dayId);
}

function selectDay(dayId) {
  const day = DAYS.find((d) => d.id === dayId) ?? DAYS[0];
  state.dayId = day.id;
  for (const btn of $('day-tabs').children) btn.setAttribute('aria-selected', String(btn.dataset.day === day.id));
  renderExerciseList(day);
}

function renderExerciseList(day) {
  const list = $('exercise-list');
  for (const old of list.querySelectorAll('.exercise-option')) old.remove();
  day.exercises.forEach((ex, i) => {
    const input = h('input', { attrs: { type: 'radio', name: 'exercise', value: ex.id } });
    input.checked = i === 0;
    input.addEventListener('change', () => selectExercise(ex.id));
    const target = formatTarget(getTarget(day.id, ex.id));
    const text = h('span', { className: 'option-text' }, [
      h('span', { text: ex.name }),
      ...(target ? [h('small', { className: 'option-target', text: target })] : []),
    ]);
    list.append(h('label', { className: 'exercise-option' }, [input, text, h('span', { className: 'num', text: String(i + 1).padStart(2, '0') })]));
  });
  selectExercise(day.exercises[0].id);
}

/** Serie già fatte oggi per questo esercizio: la prossima riparte da lì. */
function setsDoneToday(exerciseId) {
  const today = localDay();
  return history.forExercise(exerciseId).filter((e) => localDay(new Date(e.at)) === today && e.day === state.dayId).length;
}

function selectExercise(id) {
  state.exercise = getExercise(id);
  state.target = getTarget(state.dayId, id);
  state.setNumber = setsDoneToday(id) + 1;
  $('camera-hint').textContent = state.exercise.cameraHint;
  $('opt-load').value = state.target?.load ? String(state.target.load).replace('.', ',') : '';
  renderTargetInfo();
}

function renderTargetInfo() {
  const t = state.target;
  const p = calibration.profile(state.exercise.id);
  const calib = p.ready
    ? `Taratura personale attiva (${p.count} ripetizioni pulite)`
    : `Taratura personale: ${p.count} di ${p.needed} ripetizioni pulite`;
  const lines = [];
  if (t) {
    const goal = targetRepsFor(t, state.setNumber);
    lines.push(
      h('strong', { text: `${TARGETS_WEEK}: ${formatTarget(t)} · recupero ${formatClock(t.restSec)}` }),
      h('span', { text: goal ? `Prossima: serie ${state.setNumber} di ${t.reps.length}, obiettivo ${goal}` : `Serie previste fatte (${t.reps.length})` }),
      ...(t.note ? [h('span', { className: 'note', text: t.note })] : []),
    );
  }
  lines.push(h('span', { className: 'note', text: calib }));
  $('target-info').replaceChildren(...lines);
}

async function initModel() {
  const status = $('setup-status');
  setStatus(status, 'Carico il modello di riconoscimento (solo la prima volta, ~10 MB)…');
  try {
    state.landmarker = await loadPoseLandmarker();
    setStatus(status, '');
    $('btn-start').disabled = false;
    $('btn-start').textContent = 'Inizia la serie';
  } catch (err) {
    console.error(err);
    setStatus(status, 'Non riesco a caricare il modello. Controlla la connessione e ricarica la pagina.', true);
    $('btn-start').textContent = 'Non disponibile';
  }
}

// ---------- sorgenti video ----------
async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Questo browser non dà accesso alla fotocamera (serve una pagina https).');
  }
  const facingMode = $('opt-front').checked ? 'user' : 'environment';
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
  });
  const video = $('video');
  video.srcObject = stream;
  video.removeAttribute('src');
  await video.play();
  state.stream = stream;
  video.parentElement.classList.toggle('is-mirrored', facingMode === 'user');
}

async function startFile(file) {
  const video = $('video');
  video.srcObject = null;
  video.src = URL.createObjectURL(file);
  video.loop = false;
  await video.play();
  video.parentElement.classList.remove('is-mirrored');
}

function stopSources() {
  state.stream?.getTracks().forEach((t) => t.stop());
  state.stream = null;
  const video = $('video');
  video.pause();
  if (video.src) URL.revokeObjectURL(video.src);
  video.removeAttribute('src');
  video.srcObject = null;
}

async function keepScreenOn() {
  if (state.wakeLock) return;
  try {
    state.wakeLock = (await navigator.wakeLock?.request('screen')) ?? null;
  } catch (err) {
    console.warn('Wake lock non disponibile', err);
  }
}

function releaseScreen() {
  state.wakeLock?.release?.().catch(() => {});
  state.wakeLock = null;
}

function discardRecording() {
  if (state.recording?.url) URL.revokeObjectURL(state.recording.url);
  state.recording = null;
  $('review-video').removeAttribute('src');
}

// ---------- serie ----------
async function beginSet(source, file) {
  rest.stop();
  summaryView.hideRest();
  discardRecording();
  voice.enabled = $('opt-voice').checked;
  voice.prime();
  state.load = parseLoad($('opt-load').value);
  state.source = source;
  state.reps = [];
  state.profile = calibration.profile(state.exercise.id);
  state.tracker = createTracker(state.exercise, { seed: state.profile.ready ? state.profile : null });
  frameLog.reset();
  person.reset();
  state.position = 'waiting';
  state.fatigue = createFatigueMonitor();
  state.lastVisibleAt = performance.now();
  $('hud-exercise').textContent = state.exercise.name;
  $('hud-target').textContent = source === 'camera' ? hudTargetText() : 'Analisi video';
  $('hud-count').textContent = '0';
  setRir(null);
  setFeedback('Mettiti in posizione', null);
  show('screen-live');
  try {
    if (source === 'camera') await startCamera();
    else await startFile(file);
  } catch (err) {
    console.error(err);
    show('screen-setup');
    setStatus($('setup-status'), cameraErrorMessage(err), true);
    return;
  }
  startRecording(source);
  await keepScreenOn();
  state.running = true;
  requestAnimationFrame(loop);
}

function startRecording(source) {
  state.recorder = source === 'camera' && $('opt-record').checked ? createSetRecorder($('video'), $('overlay')) : null;
  try {
    state.recorder?.start(performance.now());
  } catch (err) {
    console.warn('Registrazione non disponibile', err);
    state.recorder = null;
  }
}

function hudTargetText() {
  const load = formatLoad(state.load);
  const goal = targetRepsFor(state.target, state.setNumber);
  const parts = [`Serie ${state.setNumber}${state.target ? ` di ${state.target.reps.length}` : ''}`];
  if (load) parts.push(load);
  if (goal) parts.push(`obiettivo ${goal}`);
  return parts.join(' · ');
}

function cameraErrorMessage(err) {
  if (err?.name === 'NotAllowedError') return 'Permesso fotocamera negato: abilitalo in Impostazioni › Safari › Fotocamera.';
  if (err?.name === 'NotFoundError') return 'Nessuna fotocamera trovata.';
  return err?.message || 'Non riesco ad avviare il video.';
}

function loop() {
  if (!state.running) return;
  const video = $('video');
  if (video.readyState >= 2 && !video.paused) {
    const now = performance.now();
    const result = state.landmarker.detectForVideo(video, now);
    const landmarks = person.pick(result.landmarks, now);
    const t = state.source === 'file' ? video.currentTime * 1000 : now;
    drawOverlay(landmarks);
    state.recorder?.drawFrame();
    const frame = state.tracker.update(landmarks, t);
    frameLog.push(compactFrame(t, frame.metrics, landmarks));
    handleFrame(frame, now);
  }
  if (state.source === 'file' && video.ended) {
    finishSet();
    return;
  }
  requestAnimationFrame(loop);
}

function handleFrame(frame, now) {
  if (!frame.visible) {
    if (now - state.lastVisibleAt > NOT_VISIBLE_GRACE_MS) setFeedback('Non ti vedo bene: inquadra tutto il corpo', 'warn');
    return;
  }
  state.lastVisibleAt = now;
  $('hud-metric').textContent = state.exercise.liveLabel(frame.metrics);
  showPosition(frame);
  if (frame.rep) onRep(frame.rep);
}

/** Messaggi di posizione: si conta solo quando sei fermo in posizione; a fine serie si smette. */
function showPosition(frame) {
  const next = frame.finished ? 'finished' : frame.ready ? 'ready' : 'waiting';
  if (next === state.position) return;
  state.position = next;
  if (next === 'finished') {
    setFeedback('Serie finita: premi Fine', 'ok');
  } else if (next === 'ready') {
    if (state.reps.length === 0) {
      setFeedback('In posizione: vai!', 'ok');
      voice.speak('vai');
    }
  } else {
    setFeedback('Mettiti in posizione e resta fermo un attimo', null);
  }
}

function onRep(rep) {
  const { index } = rep;
  const range = repRange(rep.samples);
  const hasWarn = rep.feedback.some((f) => f.level === 'warn');
  const personal = hasWarn ? null : personalRomWarning(state.profile, range);
  const feedback = personal ? [personal] : rep.feedback;
  const liftMs = liftDuration(rep, state.exercise.lift);
  const fatigue = state.fatigue.push(liftMs);
  const sides = state.exercise.bilateral?.classify(rep) ?? [];
  state.reps = [...state.reps, { index, feedback, liftMs, lossPct: fatigue.lossPct, startT: rep.samples[0].t, sides, range }];

  popCount(index);
  setRir(fatigue.rir?.label);
  const warn = feedback.find((f) => f.level === 'warn');
  if (fatigue.alert && !warn) setFeedback(fatigue.alert.msg, 'warn');
  else setFeedback(warn ? warn.msg : 'Ripetizione pulita', warn ? 'warn' : 'ok');

  const goal = state.source === 'camera' ? targetRepsFor(state.target, state.setNumber) : null;
  const extras = [fatigue.alert?.speech, index === goal ? 'obiettivo raggiunto' : null].filter(Boolean);
  voice.speak([repSpeech(index, feedback), ...extras].join(', '));
}

async function stopRecorder() {
  const recorder = state.recorder;
  state.recorder = null;
  if (!recorder) return null;
  try {
    return await recorder.stop();
  } catch (err) {
    console.warn('Registrazione non salvata', err);
    return null;
  }
}

async function finishSet() {
  if (!state.running) return;
  state.running = false; // ferma il loop prima di chiudere la registrazione
  const recording = await stopRecorder();
  stopSources();

  const result = buildResult(recording);
  state.result = result;
  state.recording = recording;
  const counts = state.source === 'camera' && result.reps.length > 0;
  state.frames = frameLog.frames;
  if (counts) {
    calibration.learn(
      state.exercise.id,
      result.reps.map((r) => ({ clean: r.feedback.every((f) => f.level !== 'warn'), range: r.range })),
      new Date().toISOString(),
      state.exercise.adaptive?.minRange,
    );
    result.saved = history.add(historyEntry(result));
    state.setNumber += 1;
  }
  summaryView.renderSummary(result);
  show('screen-summary');
  $('btn-again').textContent = counts ? `Inizia serie ${state.setNumber}` : 'Nuova serie';

  const speech = [`Fine serie, ${result.reps.length} ripetizioni`];
  if (result.compare?.goal) speech.push(result.compare.diff >= 0 ? 'obiettivo raggiunto' : `obiettivo ${result.compare.goal}`);
  voice.speak(speech.join(', '));

  if (counts) {
    const seconds = state.target?.restSec ?? DEFAULT_REST_SEC;
    summaryView.showRest(seconds);
    rest.start(seconds);
  } else {
    releaseScreen();
  }
}

function buildResult(recording) {
  const reps = state.reps;
  const isCamera = state.source === 'camera';
  return {
    exerciseId: state.exercise.id,
    at: new Date().toISOString(),
    day: state.dayId,
    target: state.target ? formatTarget(state.target) : null,
    summary: buildSummary(state.exercise.name, reps),
    reps,
    compare: isCamera && state.target ? compareWithTarget(state.target, state.setNumber, reps.length) : null,
    sides: state.exercise.bilateral ? compareSides(reps.map((r) => r.sides), state.exercise.bilateral) : null,
    fatigue: state.fatigue.final,
    recording,
    load: state.load,
    setNumber: state.setNumber,
    setLabel: isCamera ? `serie ${state.setNumber}${state.load != null ? ` · ${formatLoad(state.load)}` : ''}` : 'video',
  };
}

function historyEntry(result) {
  return {
    at: new Date().toISOString(),
    day: state.dayId,
    exerciseId: result.exerciseId,
    setNumber: result.setNumber,
    load: result.load,
    reps: result.summary.total,
    clean: result.summary.clean,
    targetReps: result.compare?.goal ?? null,
    lossPct: result.fatigue?.lossPct ?? null,
    rir: result.fatigue?.rir.label ?? null,
    issues: result.summary.issues.map((i) => i.label),
    sides: result.sides?.msg ?? null,
  };
}

async function copySummary() {
  const r = state.result;
  const lines = [
    summaryToText(r.summary),
    r.load != null ? `Carico: ${formatLoad(r.load)}` : null,
    r.compare?.msg,
    r.fatigue ? `Fatica stimata: ${r.fatigue.rir.label}` : null,
    r.sides?.msg,
  ];
  const text = lines.filter(Boolean).join('\n');
  try {
    await navigator.clipboard.writeText(text);
    setStatus($('copy-status'), 'Copiato: incollalo nella chat con il coach.');
  } catch (err) {
    console.warn(err);
    setStatus($('copy-status'), text);
  }
}

async function shareSet() {
  const r = state.result;
  if (!r) return;
  const status = $('copy-status');
  setStatus(status, 'Preparo i file…');
  try {
    const data = buildSetData(r, state.frames, { at: r.at, day: r.day, target: r.target });
    const outcome = await sendToCoach({ base: setFileBase(r.exerciseId, r.setNumber, new Date(r.at)), data, video: r.recording });
    const msg = {
      shared: 'Fatto. Se hai scelto "Salva su File" › iCloud Drive › Coach tecnica, il coach li trova sul Mac.',
      downloaded: 'File scaricati: spostali nella cartella iCloud Drive › Coach tecnica.',
      cancelled: '',
    };
    setStatus(status, msg[outcome]);
  } catch (err) {
    console.error(err);
    setStatus(status, 'Non sono riuscito a preparare i file.', true);
  }
}

function openHistory(from) {
  state.historyBack = from;
  openHistoryExercise(state.exercise.id);
  setStatus($('history-status'), '');
  show('screen-history');
}

async function exportHistory() {
  const nameOf = (id) => EXERCISES.find((e) => e.id === id)?.name ?? id;
  const text = historyToText(history.all(), nameOf);
  try {
    await navigator.clipboard.writeText(text);
    setStatus($('history-status'), 'Storico copiato: incollalo nella chat con il coach.');
  } catch (err) {
    console.warn(err);
    setStatus($('history-status'), text);
  }
}

/** Cancella l'ultima seduta salvata (oggi, oppure la più recente: es. le prove della sera prima). */
function clearLastSession() {
  const days = history.all().map((e) => localDay(new Date(e.at)));
  if (!days.length) {
    setStatus($('history-status'), 'Non ci sono serie salvate.');
    return;
  }
  const last = days.sort().at(-1);
  const onLast = (at) => localDay(new Date(at)) === last;
  const count = days.filter((d) => d === last).length;
  const when = last === localDay() ? 'di oggi' : `del ${shortDate(last)}`;
  const what = count === 1 ? 'la serie' : `le ${count} serie`;
  if (!window.confirm(`Cancellare ${what} ${when}? Anche la taratura imparata quel giorno viene tolta.`)) return;
  history.removeWhere((e) => onLast(e.at));
  calibration.forgetWhere(onLast);
  openHistoryExercise(state.historyExerciseId);
  state.setNumber = setsDoneToday(state.exercise.id) + 1;
  setStatus($('history-status'), count === 1 ? `Cancellata la serie ${when}.` : `Cancellate ${count} serie ${when}.`);
}

function openHistoryExercise(id) {
  state.historyExerciseId = id;
  renderHistory(history, id, openHistoryExercise);
}

function resetCalibration() {
  const id = state.historyExerciseId;
  const name = EXERCISES.find((e) => e.id === id)?.name ?? id;
  if (!window.confirm(`Azzerare la taratura personale di ${name}? Ricomincia a impararla dalle prossime serie.`)) return;
  calibration.reset(id);
  setStatus($('history-status'), `Taratura di ${name} azzerata.`);
}

function backToSetup() {
  rest.stop();
  summaryView.hideRest();
  releaseScreen();
  renderTargetInfo();
  show('screen-setup');
}

async function cancelSet() {
  state.running = false;
  const rec = await stopRecorder();
  if (rec?.url) URL.revokeObjectURL(rec.url);
  stopSources();
  releaseScreen();
  show('screen-setup');
}

// ---------- eventi ----------
function bindEvents() {
  $('btn-start').addEventListener('click', () => beginSet('camera'));
  $('file-video').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!state.landmarker) {
      setStatus($('setup-status'), 'Aspetta che il modello finisca di caricare.', true);
      return;
    }
    beginSet('file', file);
  });
  $('btn-finish').addEventListener('click', finishSet);
  $('btn-cancel').addEventListener('click', cancelSet);
  $('btn-again').addEventListener('click', () => beginSet('camera'));
  $('btn-copy').addEventListener('click', copySummary);
  $('btn-home').addEventListener('click', backToSetup);
  $('btn-rest-add').addEventListener('click', () => rest.add(30));
  $('btn-rest-skip').addEventListener('click', () => {
    rest.stop();
    summaryView.hideRest();
    releaseScreen();
  });
  $('btn-history').addEventListener('click', () => openHistory('screen-setup'));
  $('btn-summary-history').addEventListener('click', () => openHistory('screen-summary'));
  $('btn-history-back').addEventListener('click', () => {
    renderTargetInfo();
    show(state.historyBack);
  });
  $('btn-share').addEventListener('click', shareSet);
  $('btn-export').addEventListener('click', exportHistory);
  $('btn-clear-today').addEventListener('click', clearLastSession);
  $('btn-reset-calibration').addEventListener('click', resetCalibration);
  $('opt-load').addEventListener('change', () => {
    const raw = $('opt-load').value;
    const invalid = raw.trim() !== '' && parseLoad(raw) === null;
    setStatus($('setup-status'), invalid ? 'Carico non valido: scrivi solo il numero (es. 27,5).' : '', invalid);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && (state.running || rest.running)) {
      state.wakeLock = null; // il sistema lo rilascia quando la pagina va in background
      keepScreenOn();
    }
  });
}

if (!recordingSupported()) {
  $('opt-record').checked = false;
  $('opt-record').disabled = true;
}
renderDayTabs();
bindEvents();
initModel();
