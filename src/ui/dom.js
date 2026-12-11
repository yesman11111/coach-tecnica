// Piccoli aiuti per il DOM (solo textContent, mai innerHTML).

export const $ = (id) => document.getElementById(id);

export function h(tag, { className, text, attrs } = {}, children = []) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  for (const [k, v] of Object.entries(attrs ?? {})) node.setAttribute(k, String(v));
  node.append(...children);
  return node;
}

export function setStatus(el, text, isError = false) {
  el.textContent = text;
  el.classList.toggle('is-error', isError);
}

export function show(screenId) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('is-active', s.id === screenId);
  window.scrollTo(0, 0);
}

/** "27,5" o "27.5" → 27.5; vuoto → null. */
export function parseLoad(value) {
  const text = String(value ?? '').trim().replace(',', '.');
  if (!text) return null;
  const n = Number(text);
  return Number.isFinite(n) && n >= 0 && n <= 500 ? n : null;
}
