import { DAYS, EXERCISES, getExercise, defaultDay } from './exercises/index.js';
import { createTracker } from './tracker.js';
import { loadPoseLandmarker, SKELETON } from './pose.js';
import { createVoice } from './voice.js';
import { buildSummary, summaryToText, repSpeech } from './setSummary.js';

const $ = (id) => document.getElementById(id);
const voice = createVoice();
const NOT_VISIBLE_GRACE_MS = 1200; // avviso "non ti vedo" solo se dura

const state = {
  exercise: EXERCISES[0],
  landmarker: null,
  tracker: null,
  reps: [],
  stream: null,
  wakeLock: null,
  running: false,
  source: 'camera', // 'camera' | 'file'
  lastVisibleAt: 0,
};

// ---------- schermate ----------
function show(screenId) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('is-active', s.id === screenId);
}

function setStatus(el, text, isError = false) {
  el.textContent = text;
  el.classList.toggle('is-error', isError);
}

// ---------- setup ----------
function renderDayTabs() {
  const tabs = $('day-tabs');
  const today = defaultDay();
  DAYS.forEach((day) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'day-tab';
    btn.role = 'tab';
    btn.dataset.day = day.id;
    btn.textContent = day.label.slice(0, 3);
    btn.setAttribute('aria-label', day.label);
    btn.addEventListener('click', () => selectDay(day.id));
    tabs.append(btn);
  });
  selectDay(today);
}

function selectDay(dayId) {
  const day = DAYS.find((d) => d.id === dayId) ?? DAYS[0];
  for (const btn of $('day-tabs').children) btn.setAttribute('aria-selected', String(btn.dataset.day === day.id));
  renderExerciseList(day.exercises);
}

function renderExerciseList(exercises) {
  const list = $('exercise-list');
  for (const old of list.querySelectorAll('.exercise-option')) old.remove();
  exercises.forEach((ex, i) => {
    const label = document.createElement('label');
    label.className = 'exercise-option';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'exercise';
    input.value = ex.id;
    input.checked = i === 0;
    input.addEventListener('change', () => selectExercise(ex.id));
    const name = document.createElement('span');
    name.textContent = ex.name;
    const num = document.createElement('span');
    num.className = 'num';
    num.textContent = String(i + 1).padStart(2, '0');
    label.append(input, name, num);
    list.append(label);
  });
  selectExercise(exercises[0].id);
}

function selectExercise(id) {
  state.exercise = getExercise(id);
  $('camera-hint').textContent = state.exercise.cameraHint;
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
  $('video').parentElement.classList.toggle('is-mirrored', facingMode === 'user');
}

async function startFile(file) {
  const video = $('video');
  video.srcObject = null;
  video.src = URL.createObjectURL(file);
  video.loop = false;
  await video.play();
  $('video').parentElement.classList.remove('is-mirrored');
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
  try {
    state.wakeLock = await navigator.wakeLock?.request('screen');
  } catch (err) {
    console.warn('Wake lock non disponibile', err);
  }
}

// ---------- serie ----------
async function beginSet(source, file) {
  voice.enabled = $('opt-voice').checked;
  voice.prime();
  state.source = source;
  state.reps = [];
  state.tracker = createTracker(state.exercise);
  state.lastVisibleAt = performance.now();
  $('hud-exercise').textContent = state.exercise.name;
  $('hud-count').textContent = '0';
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
  await keepScreenOn();
  state.running = true;
  requestAnimationFrame(loop);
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
    const landmarks = result.landmarks?.[0];
    const t = state.source === 'file' ? video.currentTime * 1000 : now;
    drawOverlay(landmarks);
    handleFrame(state.tracker.update(landmarks, t), now);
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
  if (!frame.rep) return;

  const { index, feedback } = frame.rep;
  state.reps = [...state.reps, { index, feedback, peakDepth: frame.rep.peakDepth }];
  const count = $('hud-count');
  count.textContent = String(index);
  count.classList.remove('is-pop');
  void count.offsetWidth; // riavvia l'animazione
  count.classList.add('is-pop');

  const warn = feedback.find((f) => f.level === 'warn');
  setFeedback(warn ? warn.msg : 'Ripetizione pulita', warn ? 'warn' : 'ok');
  voice.speak(repSpeech(index, feedback));
}

function setFeedback(text, level) {
  const el = $('hud-feedback');
  el.textContent = text;
  el.classList.toggle('is-ok', level === 'ok');
  el.classList.toggle('is-warn', level === 'warn');
}

function drawOverlay(landmarks) {
  const canvas = $('overlay');
  const video = $('video');
  const w = video.videoWidth || canvas.clientWidth;
  const h = video.videoHeight || canvas.clientHeight;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  if (!landmarks) return;
  ctx.lineWidth = Math.max(3, w / 220);
  ctx.strokeStyle = 'rgba(212, 255, 58, 0.9)';
  ctx.fillStyle = '#f2f0ea';
  for (const [a, b] of SKELETON) {
    const p = landmarks[a];
    const q = landmarks[b];
    if ((p.visibility ?? 0) < 0.5 || (q.visibility ?? 0) < 0.5) continue;
    ctx.beginPath();
    ctx.moveTo(p.x * w, p.y * h);
    ctx.lineTo(q.x * w, q.y * h);
    ctx.stroke();
  }
  for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
    const p = landmarks[i];
    if ((p.visibility ?? 0) < 0.5) continue;
    ctx.beginPath();
    ctx.arc(p.x * w, p.y * h, ctx.lineWidth * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function endRunning() {
  state.running = false;
  stopSources();
  state.wakeLock?.release?.().catch(() => {});
  state.wakeLock = null;
}

function finishSet() {
  endRunning();
  renderSummary(buildSummary(state.exercise.name, state.reps));
  show('screen-summary');
  voice.speak(`Fine serie, ${state.reps.length} ripetizioni`);
}

// ---------- riepilogo ----------
function renderSummary(summary) {
  state.lastSummary = summary;
  $('summary-exercise').textContent = summary.exerciseName;
  $('summary-total').textContent = String(summary.total);
  $('summary-clean').textContent = summary.total ? `${summary.clean} pulite su ${summary.total}` : 'Nessuna ripetizione rilevata';

  const issues = $('summary-issues');
  issues.replaceChildren(
    ...summary.issues.map((issue) => {
      const li = document.createElement('li');
      li.textContent = `${issue.label} – rip. ${issue.reps.join(', ')}`;
      return li;
    }),
  );

  const reps = $('summary-reps');
  reps.replaceChildren(
    ...state.reps.map((rep) => {
      const li = document.createElement('li');
      const n = document.createElement('strong');
      n.textContent = String(rep.index);
      const text = document.createElement('span');
      for (const f of rep.feedback) {
        const line = document.createElement('div');
        line.className = f.level;
        line.textContent = f.msg;
        text.append(line);
      }
      li.append(n, text);
      return li;
    }),
  );
  setStatus($('copy-status'), '');
}

async function copySummary() {
  const text = summaryToText(state.lastSummary);
  try {
    await navigator.clipboard.writeText(text);
    setStatus($('copy-status'), 'Copiato: incollalo nella chat con il coach.');
  } catch (err) {
    console.warn(err);
    setStatus($('copy-status'), text);
  }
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
  $('btn-cancel').addEventListener('click', () => {
    endRunning();
    show('screen-setup');
  });
  $('btn-again').addEventListener('click', () => beginSet('camera'));
  $('btn-copy').addEventListener('click', copySummary);
  $('btn-home').addEventListener('click', () => show('screen-setup'));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state.running) keepScreenOn();
  });
}

renderDayTabs();
bindEvents();
initModel();
