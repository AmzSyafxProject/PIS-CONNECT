import { html, esc, Safe } from './html.js';
import { icon } from './icons.js';
import { t } from '../i18n/index.js';

let stack = [];
const root = () => document.getElementById('modal-root');

function build({ title, body, actions = '', size = '', drawer = false, onClose }) {
  const wrap = document.createElement('div');
  wrap.className = 'overlay' + (drawer ? ' drawer-o' : '');
  const id = 'm' + Math.random().toString(36).slice(2, 7);
  wrap.innerHTML = `<div class="${drawer ? 'drawer' : 'modal ' + size}" role="dialog" aria-modal="true" aria-labelledby="${id}">
    <div class="modal-head"><h2 id="${id}">${esc(title)}</h2><button class="btn-icon sm" data-act="closeModal" aria-label="${esc(t('common.close'))}">${icon('x').s}</button></div>
    <div class="modal-body">${body instanceof Safe ? body.s : esc(body)}</div>
    ${actions ? `<div class="modal-foot">${actions instanceof Safe ? actions.s : actions}</div>` : ''}</div>`;
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) closeModal(); });
  const prev = document.activeElement;
  root().appendChild(wrap);
  stack.push({ wrap, onClose, prev });
  const focusable = wrap.querySelector('input:not([type=hidden]),select,textarea,button.btn-primary,button.btn-danger') || wrap.querySelector('button');
  setTimeout(() => focusable?.focus(), 30);
  return wrap;
}
export function openModal(opts) { return build(opts); }
export const openDrawer = (opts) => build({ ...opts, drawer: true });
export function closeModal(result) {
  const top = stack.pop(); if (!top) return;
  top.wrap.remove(); top.onClose?.(result); try { top.prev?.focus?.(); } catch { /* ignore */ }
}
export const closeAll = () => { while (stack.length) closeModal(); };
export const hasModal = () => stack.length > 0;
export const topModal = () => stack[stack.length - 1]?.wrap || null;

export function confirmDialog({ title, message, confirmLabel, danger = false }) {
  return new Promise((resolve) => {
    let settled = false;
    const wrap = build({
      title: title || t('common.confirm'), size: 'sm',
      body: html`<p>${message}</p>`,
      actions: html`<button class="btn btn-ghost" data-act="modalResult" data-v="0">${t('common.cancel')}</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-act="modalResult" data-v="1">${confirmLabel || t('common.confirm')}</button>`,
      onClose: (r) => { if (!settled) { settled = true; resolve(r === true); } }
    });
    wrap.dataset.confirm = '1';
  });
}
export const modalResult = (el) => closeModal(el.dataset.v === '1');
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && stack.length) closeModal(); });
