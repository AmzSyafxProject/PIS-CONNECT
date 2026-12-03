import { raw } from './html.js';

// Hub & Orbit mark: open ring = connected campus · three nodes = Campus / Aduan / Market · hub = student.
export const logoMark = (size = 40, cls = '') => raw(
  `<svg class="logo-mark ${cls}" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="PIS Connect">` +
  `<path d="M53.91 30.08A22 22 0 1 1 44.62 13.98" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" opacity=".6"/>` +
  `<g class="orbit"><circle cx="32" cy="10" r="5.5" fill="#0EA5E9"/><circle cx="51.05" cy="43" r="5.5" fill="#F97316"/><circle cx="12.95" cy="43" r="5.5" fill="#10B981"/></g>` +
  `<circle cx="32" cy="32" r="7.5" fill="#4F46E5"/><circle cx="32" cy="32" r="2.6" fill="#fff"/></svg>`
);
export const loader = () => raw(`<div class="loader" role="status" aria-label="Loading">${logoMark(56).s}</div>`);
