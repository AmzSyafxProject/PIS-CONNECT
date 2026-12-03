import { raw, esc } from './html.js';
import { t } from '../i18n/index.js';

// Lightweight SVG charts rendered from real database values. Hover shows tooltips via [data-tip].
const PALETTE = ['#4F46E5', '#0EA5E9', '#F97316', '#10B981', '#E11D48', '#8B5CF6', '#F59E0B', '#64748B'];
const nice = (max) => { if (max <= 5) return 5; const p = Math.pow(10, Math.floor(Math.log10(max))); return Math.ceil(max / p) * p; };

export function barChart(items, { color = '#4F46E5', height = 220, fmt = (v) => v, horizontal = false } = {}) {
  if (!items.length) return raw(`<div class="muted small">${esc(t('empty.title'))}</div>`);
  const W = 520, H = height, padL = 38, padB = 34, padT = 12, padR = 8;
  const max = nice(Math.max(...items.map((i) => i.value), 1));
  const bw = (W - padL - padR) / items.length;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Bar chart">`;
  for (let i = 0; i <= 4; i++) {
    const y = padT + (H - padT - padB) * (1 - i / 4);
    s += `<line class="grid-line" x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text x="${padL - 6}" y="${y + 4}" text-anchor="end">${fmt(Math.round(max * i / 4 * 10) / 10)}</text>`;
  }
  items.forEach((it, i) => {
    const h = (H - padT - padB) * (it.value / max), x = padL + i * bw + bw * 0.18, w = bw * 0.64, y = H - padB - h;
    s += `<rect class="bar" x="${x}" y="${y}" width="${w}" height="${Math.max(h, 0)}" rx="6" fill="${it.color || color}" data-tip="${esc(it.label)}: ${esc(fmt(it.value))}"/>`;
    const lbl = it.label.length > 9 ? it.label.slice(0, 8) + '…' : it.label;
    s += `<text x="${x + w / 2}" y="${H - padB + 16}" text-anchor="middle">${esc(lbl)}</text>`;
  });
  return raw(s + '</svg>');
}

export function lineChart(points, { color = '#4F46E5', height = 220, fmt = (v) => v } = {}) {
  if (!points.length) return raw('');
  const W = 520, H = height, padL = 38, padB = 30, padT = 14, padR = 14;
  const max = nice(Math.max(...points.map((p) => p.value), 1));
  const step = (W - padL - padR) / Math.max(points.length - 1, 1);
  const xy = points.map((p, i) => [padL + i * step, padT + (H - padT - padB) * (1 - p.value / max)]);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Line chart">`;
  for (let i = 0; i <= 4; i++) {
    const y = padT + (H - padT - padB) * (1 - i / 4);
    s += `<line class="grid-line" x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text x="${padL - 6}" y="${y + 4}" text-anchor="end">${fmt(Math.round(max * i / 4 * 10) / 10)}</text>`;
  }
  const d = xy.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  s += `<path class="area" d="${d} L${xy[xy.length - 1][0]},${H - padB} L${xy[0][0]},${H - padB}Z" fill="${color}"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
  const every = Math.ceil(points.length / 7);
  xy.forEach((p, i) => {
    s += `<circle class="pt" cx="${p[0]}" cy="${p[1]}" r="5" fill="${color}" stroke="#fff" stroke-width="2" data-tip="${esc(points[i].label)}: ${esc(fmt(points[i].value))}"/>`;
    if (i % every === 0) s += `<text x="${p[0]}" y="${H - 8}" text-anchor="middle">${esc(points[i].label)}</text>`;
  });
  return raw(s + '</svg>');
}

export function donutChart(items, { label = '' } = {}) {
  const total = items.reduce((a, b) => a + b.value, 0);
  const R = 52, C = 2 * Math.PI * R;
  let off = 0, s = `<svg viewBox="0 0 150 150" role="img" aria-label="Donut chart"><circle cx="75" cy="75" r="${R}" fill="none" stroke="var(--line)" stroke-width="20"/>`;
  items.forEach((it, i) => {
    if (!it.value) return;
    const len = C * it.value / total;
    s += `<circle class="seg" cx="75" cy="75" r="${R}" fill="none" stroke="${it.color || PALETTE[i % PALETTE.length]}" stroke-width="20" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 75 75)" data-tip="${esc(it.label)}: ${it.value}"/>`;
    off += len;
  });
  s += `<text class="donut-center" x="75" y="80" text-anchor="middle">${total}</text>${label ? `<text x="75" y="98" text-anchor="middle" style="font-size:10px">${esc(label)}</text>` : ''}</svg>`;
  const legend = `<div class="legend" style="flex-direction:column;gap:8px">${items.map((it, i) => `<span><i style="background:${it.color || PALETTE[i % PALETTE.length]}"></i>${esc(it.label)} · <b>${it.value}</b></span>`).join('')}</div>`;
  return raw(`<div class="donut-wrap">${s}${legend}</div>`);
}
export const PAL = PALETTE;

// Global tooltip handler (call once)
export function initTooltips() {
  const tip = document.getElementById('tooltip'); if (!tip) return;
  document.addEventListener('mousemove', (e) => {
    const el = e.target.closest?.('[data-tip]');
    if (!el) { tip.hidden = true; return; }
    tip.textContent = el.dataset.tip; tip.hidden = false;
    tip.style.left = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = (e.clientY + 16) + 'px';
  });
  document.addEventListener('mouseleave', () => { tip.hidden = true; });
}
