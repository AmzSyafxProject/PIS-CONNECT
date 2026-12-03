import { html } from '../../components/html.js';
import { icon } from '../../components/icons.js';
import { t } from '../../i18n/index.js';
import { CAT_ICON } from '../../utils/constants.js';
import { fmtDateTime } from '../../utils/formatting.js';
import { effectivePriority } from './aduan.service.js';

const TONE = { received: '', review: 'warn', progress: 'aduan', resolved: 'ok', rejected: 'danger' };
export const statusBadge = (s) => html`<span class="badge ${TONE[s]}"><span class="dot"></span>${t('st.' + s)}</span>`;
export const prioBadge = (c) => { const p = effectivePriority(c); return html`<span class="badge ${p === 'urgent' ? 'danger' : p === 'high' ? 'warn' : ''}">${t('pr.' + p)}</span>`; };
export const catThumb = (c) => c.imageId ? html`<div class="cthumb"><img data-img=${c.imageId} alt=${c.title} loading="lazy"></div>` : html`<div class="cthumb">${icon(CAT_ICON[c.category] || 'dots', 'xl')}</div>`;
export const statusSteps = (s) => { const flow = ['received', 'review', 'progress', 'resolved']; const i = s === 'rejected' ? 0 : flow.indexOf(s); return html`<div class="status-steps" role="img" aria-label=${t('st.' + s)}>${flow.map((_, k) => html`<i class=${k <= i && s !== 'rejected' ? 'on' : ''} style=${s === 'rejected' ? 'background:var(--danger)' : ''}></i>`)}</div>`; };
export function timelineView(c) {
  const flow = ['received', 'review', 'progress', 'resolved'];
  const doneStatuses = new Set(c.timeline.filter((e) => e.kind !== 'note').map((e) => e.status));
  const pending = c.status === 'rejected' || c.status === 'resolved' ? [] : flow.filter((s) => !doneStatuses.has(s));
  return html`<div class="timeline">${c.timeline.map((e) => html`<div class="tl-item ${e.status === 'rejected' && e.kind !== 'note' ? 'rejected' : 'done'}"><span class="tl-dot"></span><div class="row between"><b>${e.kind === 'note' ? t('aduan.actionNote') : t('st.' + e.status)}</b><span class="muted xs">${fmtDateTime(e.at)}</span></div><div class="muted small">${e.by}</div>${e.note ? html`<div class="small" style="margin-top:4px">${e.note}</div>` : ''}</div>`)}${pending.map((s) => html`<div class="tl-item pending"><span class="tl-dot"></span><b>${t('st.' + s)}</b></div>`)}</div>`;
}
