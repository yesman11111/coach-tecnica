// Disegno dello scheletro e aggiornamento dell'HUD durante la serie.

import { $ } from './dom.js';
import { SKELETON } from '../pose.js';

const JOINTS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const MIN_VISIBILITY = 0.5;

export function drawOverlay(landmarks) {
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
    if ((p.visibility ?? 0) < MIN_VISIBILITY || (q.visibility ?? 0) < MIN_VISIBILITY) continue;
    ctx.beginPath();
    ctx.moveTo(p.x * w, p.y * h);
    ctx.lineTo(q.x * w, q.y * h);
    ctx.stroke();
  }
  for (const i of JOINTS) {
    const p = landmarks[i];
    if ((p.visibility ?? 0) < MIN_VISIBILITY) continue;
    ctx.beginPath();
    ctx.arc(p.x * w, p.y * h, ctx.lineWidth * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function setFeedback(text, level) {
  const el = $('hud-feedback');
  el.textContent = text;
  el.classList.toggle('is-ok', level === 'ok');
  el.classList.toggle('is-warn', level === 'warn');
}

export function popCount(n) {
  const count = $('hud-count');
  count.textContent = String(n);
  count.classList.remove('is-pop');
  void count.offsetWidth; // riavvia l'animazione
  count.classList.add('is-pop');
}

export function setRir(label) {
  const el = $('hud-rir');
  el.textContent = label ?? '';
  el.hidden = !label;
}
