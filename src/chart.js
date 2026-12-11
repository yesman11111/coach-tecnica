// Grafico a linea in SVG per l'andamento di un esercizio. La geometria è pura (testabile),
// il disegno crea elementi SVG senza innerHTML.

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Coordinate dei punti dentro il riquadro, con un margine. */
export function chartPoints(values, { width, height, pad = 12 }) {
  if (!values.length) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const stepX = values.length > 1 ? (width - pad * 2) / (values.length - 1) : 0;
  return values.map((v, i) => ({
    x: values.length > 1 ? pad + i * stepX : width / 2,
    y: max === min ? height / 2 : pad + (1 - (v - min) / span) * (height - pad * 2),
  }));
}

export function linePath(points) {
  return points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
}

function el(name, attrs) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

/** @param {Array<{ label: string, value: number }>} data */
export function renderLineChart(data, { width = 340, height = 150, title = '' } = {}) {
  const svg = el('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart', role: 'img', 'aria-label': title });
  const points = chartPoints(data.map((d) => d.value), { width, height: height - 18 });
  for (const frac of [0.25, 0.5, 0.75]) {
    svg.append(el('line', { x1: 0, x2: width, y1: (height - 18) * frac, y2: (height - 18) * frac, class: 'chart-grid' }));
  }
  if (points.length > 1) svg.append(el('path', { d: linePath(points), class: 'chart-line' }));
  points.forEach((p, i) => {
    const last = i === points.length - 1;
    svg.append(el('circle', { cx: p.x, cy: p.y, r: last ? 5 : 3.5, class: last ? 'chart-dot is-last' : 'chart-dot' }));
    const showLabel = last || i === 0 || points.length <= 6;
    if (showLabel) {
      const label = el('text', { x: p.x, y: height - 4, class: 'chart-label', 'text-anchor': 'middle' });
      label.textContent = data[i].label;
      svg.append(label);
    }
  });
  return svg;
}
