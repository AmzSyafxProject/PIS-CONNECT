import { esc } from './html.js';
import { icon } from './icons.js';

const ICONS = { success: 'check', error: 'alert', warn: 'alert', info: 'info', push: 'bell' };
export function toast(message, type = 'info', opts = {}) {
  const host = document.getElementById('toasts'); if (!host) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  el.innerHTML = `<div class="ti">${icon(ICONS[type] || 'info').s}</div><div class="grow">${opts.title ? `<b>${esc(opts.title)}</b>` : ''}${esc(message)}</div>`;
  if (opts.href) { el.style.cursor = 'pointer'; el.addEventListener('click', () => { location.hash = opts.href; el.remove(); }); }
  host.appendChild(el);
  while (host.children.length > 4) host.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, opts.ms || (type === 'error' ? 5200 : 3400));
}
export const ok = (m, o) => toast(m, 'success', o);
export const fail = (m, o) => toast(m, 'error', o);
export const warn = (m, o) => toast(m, 'warn', o);
