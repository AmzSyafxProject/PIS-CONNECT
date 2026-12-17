import { html, raw } from './html.js';
import { icon } from './icons.js';
import { t } from '../i18n/index.js';
import { CAT_EMOJI } from '../utils/constants.js';
import { initials } from '../utils/helpers.js';

export const pageHeader = ({ title, sub, actions }) => html`<div class="page-head"><div><h1>${title}</h1>${sub ? html`<p>${sub}</p>` : ''}</div>${actions ? html`<div class="actions">${actions}</div>` : ''}</div>`;
export const back = (href, label) => html`<a class="back" href=${href}>${icon('chevL', 'sm')} ${label || t('common.back')}</a>`;
export const tabs = (items, active, mod = '') => html`<nav class="tabs" aria-label="Sections">${items.map((i) => html`<a class="tab ${mod} ${i.key === active ? 'active' : ''}" href=${i.href} ${i.key === active ? raw('aria-current="page"') : ''}>${i.icon ? icon(i.icon, 'sm') : ''}<span>${i.label}</span>${i.count != null ? html`<em class="n">${i.count}</em>` : ''}</a>`)}</nav>`;
export const chips = (items, active, act, extra = '') => html`<div class="chip-scroll" role="group">${items.map((i) => html`<button type="button" class="chip ${String(i.value) === String(active) ? 'active' : ''}" data-act=${act} data-v=${i.value} ${raw(extra)} aria-pressed=${String(String(i.value) === String(active))}>${i.label}</button>`)}</div>`;
export const emptyState = ({ icon: ic = 'search', title, body, action }) => html`<div class="empty"><div class="ico">${icon(ic, 'lg')}</div><h3>${title || t('empty.title')}</h3><p>${body || t('empty.body')}</p>${action || ''}</div>`;
export const skeletonList = (n = 4) => html`<div class="stack">${Array.from({ length: n }, () => html`<div class="skeleton" style="height:72px"></div>`)}</div>`;
export const avatar = (u, size = '') => {
  const name = u?.name || '?';
  return html`<span class="avatar ${size}">${u?.avatarId ? html`<img data-img=${u.avatarId} alt="">` : initials(name)}</span>`;
};
export const stars = (rating, count) => {
  const r = Math.round((rating || 0) * 2) / 2;
  return html`<span class="stars" aria-label=${t('rating.of', { n: (rating || 0).toFixed(1) })}>${[1, 2, 3, 4, 5].map((i) => html`<span class=${i <= r + 0.25 ? '' : 'off'}>${icon('star')}</span>`)}${rating ? html`<span style="margin-left:4px">${rating.toFixed(1)}</span>` : ''}${count != null ? html`<span class="muted xs" style="font-weight:500"> (${count})</span>` : ''}</span>`;
};
export const starsInput = (name, value = 0) => html`<div class="stars-input" role="radiogroup" aria-label=${t('rating.label')}>${[1, 2, 3, 4, 5].map((i) => html`<button type="button" class=${i <= value ? 'on' : ''} data-act="setStar" data-v=${i} aria-label=${i}>${icon('star')}</button>`)}<input type="hidden" name=${name} value=${value}></div>`;
export const statCard = ({ label, value, sub, ic = 'chart', tone = 'indigo', money: isMoney }) => html`<div class="card card-pad stat"><div class="lbl"><span class="ico ${tone}" style="background:var(--${tone === 'indigo' ? 'indigo-soft' : tone + '-soft'})">${icon(ic, 'sm')}</span>${label}</div><div class="val num" ${isMoney ? '' : raw(`data-count="${Number(value) || 0}"`)}>${isMoney ? value : '0'}</div>${sub ? html`<div class="sub">${sub}</div>` : ''}</div>`;
export const demoTag = (rec) => rec?.demo ? html`<span class="demo-tag" title=${t('demo.tagTip')}>${t('demo.tag')}</span>` : '';

// Product visual: uploaded image if present, otherwise a coloured emoji tile.
export const productVisual = (p) => p.imageIds?.[0]
  ? html`<div class="pimg"><img data-img=${p.imageIds[0]} alt=${p.name} loading="lazy" decoding="async"></div>`
  : html`<div class="pimg" style=${`background:${p.color || 'var(--market-soft)'}`}><span aria-hidden="true">${p.emoji || CAT_EMOJI[p.category] || '📦'}</span></div>`;

// Form fields ---------------------------------------------------------
export const opts = (list, labelFn) => list.map((v) => ({ value: v, label: labelFn ? labelFn(v) : v }));
export function field({ name, label, type = 'text', value = '', required = false, placeholder = '', options, rows = 4, hint, attrs = '', autocomplete }) {
  const id = 'f_' + name; let ctl;
  const common = raw(`id="${id}" name="${name}" ${required ? 'required' : ''} ${attrs}`);
  if (type === 'select') ctl = html`<select class="select" ${common}>${options.map((o) => html`<option value=${o.value} ${String(o.value) === String(value) ? raw('selected') : ''}>${o.label}</option>`)}</select>`;
  else if (type === 'textarea') ctl = html`<textarea class="textarea" ${common} rows=${rows} placeholder=${placeholder}>${value}</textarea>`;
  else if (type === 'password') ctl = html`<div class="pw-wrap"><input class="input" type="password" ${common} placeholder=${placeholder} autocomplete=${autocomplete || 'current-password'}><button type="button" class="pw-toggle" data-act="togglePw" aria-label=${t('auth.showPw')}>${icon('eye')}</button></div>`;
  else ctl = html`<input class="input" type=${type} ${common} value=${value} placeholder=${placeholder} ${autocomplete ? raw(`autocomplete="${autocomplete}"`) : ''}>`;
  return html`<div class="field"><label for=${id}>${label}${required ? html` <span class="req" aria-hidden="true">*</span>` : ''}</label>${ctl}${hint ? html`<div class="hint">${hint}</div>` : ''}<div class="err" data-err=${name} role="alert"></div></div>`;
}
export const toggle = (name, label, checked = false, sub = '', attrs = '') => html`<div class="row between" style="padding:10px 0"><div><div class="strong">${label}</div>${sub ? html`<div class="muted small">${sub}</div>` : ''}</div><label class="switch"><input type="checkbox" name=${name} ${checked ? raw('checked') : ''} ${raw(attrs)} aria-label=${label}><span></span></label></div>`;
export const table = (cols, rows, { empty } = {}) => rows.length === 0 ? (empty || emptyState({})) : html`<div class="tbl-wrap"><table class="tbl stack"><thead><tr>${cols.map((c) => html`<th>${c.label}</th>`)}</tr></thead><tbody>${rows.map((r) => html`<tr>${cols.map((c, i) => html`<td data-label=${c.label} class=${i === 0 ? 'first' : ''}>${c.render(r)}</td>`)}</tr>`)}</tbody></table></div>`;
export const kv = (pairs) => html`<dl class="kv">${pairs.filter(Boolean).map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl>`;
export const imgUpload = (name, { multiple = false, label, maxFiles } = {}) => html`<div class="upload"><input type="file" name=${name} accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,image/heic,image/heif,image/tiff,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp,.heic,.heif,.tif,.tiff" ${multiple ? raw('multiple') : ''} data-change="previewFiles" ${maxFiles ? raw(`data-max-files="${Number(maxFiles)}"`) : ''} aria-label=${label || t('upload.choose')}><div>${icon('upload', 'lg')}<div class="strong">${label || t('upload.choose')}</div><div class="hint">${t('upload.hint')}</div></div></div><div class="preview-row" data-preview=${name}></div>`;

export function animateNumbers(root = document) {
  const els = root.querySelectorAll('[data-count]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  els.forEach((el) => {
    const target = Number(el.dataset.count) || 0;
    if (reduce || target === 0) { el.textContent = target.toLocaleString(); return; }
    const t0 = performance.now(), dur = 700;
    const tick = (n) => { const p = Math.min(1, (n - t0) / dur); el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))).toLocaleString(); if (p < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
}
