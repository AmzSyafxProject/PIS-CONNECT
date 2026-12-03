import { html, raw } from '../../components/html.js';
import { icon } from '../../components/icons.js';
import { pageHeader, chips, emptyState, back, field, kv, demoTag, opts } from '../../components/ui.js';
import { vs, searchBox, selectBox, chipAttrs } from '../../components/viewstate.js';
import { act, onForm } from '../../components/actions.js';
import { toast } from '../../components/toast.js';
import { t } from '../../i18n/index.js';
import { href } from '../../router.js';
import { db } from '../../services/database.service.js';
import { refresh, state } from '../../state.js';
import * as A from '../aduan/aduan.service.js';
import { statusBadge, prioBadge, catThumb, timelineView } from '../aduan/shared.js';
import { COMPLAINT_STATUS, COMPLAINT_CATS, PRIORITIES, CAT_ICON } from '../../utils/constants.js';
import { by, matches } from '../../utils/helpers.js';
import { fmtDateTime, timeAgo } from '../../utils/formatting.js';
import { validate, showErrors, formData } from '../../utils/validation.js';

const who = (c, uMap) => (c.anonymous ? t('aduan.anonymousUser') : uMap[c.ownerId]?.name || t('common.unknown'));
const PRI_RANK = { urgent: 4, high: 3, medium: 2, low: 1 };

export async function complaintsPage({ args }) {
  if (args[0]) return detail(args[0]);
  const s = vs('ad_c', { q: '', st: 'open', cat: 'all', pri: 'all', sort: 'new' });
  const [all, users] = await Promise.all([db.all('complaints'), db.all('users')]); const uMap = Object.fromEntries(users.map((u) => [u.id, u]));
  const open = (c) => ['received', 'review', 'progress'].includes(c.status);
  let rows = all.filter((c) => (s.st === 'all' || (s.st === 'open' ? open(c) : c.status === s.st)) && (s.cat === 'all' || c.category === s.cat) && (s.pri === 'all' || A.effectivePriority(c) === s.pri) && matches(s.q, c.id, c.title, c.location, c.description));
  const sorters = { new: by((c) => c.createdAt, -1), old: by((c) => c.createdAt), pri: (a, b) => PRI_RANK[A.effectivePriority(b)] - PRI_RANK[A.effectivePriority(a)] || b.createdAt - a.createdAt, support: by((c) => c.supporters.length, -1) };
  rows = rows.sort(sorters[s.sort]);
  const count = (k) => all.filter((c) => (k === 'open' ? open(c) : k === 'all' ? true : c.status === k)).length;
  return html`${pageHeader({ title: t('nav.complaints'), sub: t('admin.complaintsSub') })}
    <div class="toolbar">${searchBox('ad_c', 'q', s.q, t('admin.searchComplaints'))}${selectBox('ad_c', 'cat', s.cat, [{ value: 'all', label: t('common.allCategories') }, ...COMPLAINT_CATS.map((c) => ({ value: c, label: t('cat.' + c) }))], t('f.category'))}${selectBox('ad_c', 'pri', s.pri, [{ value: 'all', label: t('common.allPriorities') }, ...PRIORITIES.map((p) => ({ value: p, label: t('pr.' + p) }))], t('f.priority'))}${selectBox('ad_c', 'sort', s.sort, [{ value: 'new', label: t('sort.newest') }, { value: 'old', label: t('sort.oldest') }, { value: 'pri', label: t('sort.priority') }, { value: 'support', label: t('sort.supporters') }], t('sort.label'))}</div>
    <div class="toolbar">${chips(['open', ...COMPLAINT_STATUS, 'all'].map((k) => ({ value: k, label: `${k === 'open' ? t('aduan.openAll') : k === 'all' ? t('common.all') : t('st.' + k)} (${count(k)})` })), s.st, 'vset', raw(chipAttrs('ad_c', 'st')))}</div>
    ${rows.length ? html`<div class="stack stagger">${rows.map((c) => html`<a class="card card-pad hover" href=${href('admin', 'complaints', c.id)}><div class="row" style="gap:14px;flex-wrap:nowrap;align-items:flex-start">${catThumb(c)}<div class="grow" style="min-width:0"><div class="row between"><b class="clamp-2">${c.title}</b><span style="flex:none">${statusBadge(c.status)}</span></div><div class="muted xs">${c.id} · ${t('cat.' + c.category)} · ${c.location} · ${who(c, uMap)} · ${timeAgo(c.createdAt)} ${demoTag(c)}</div><div class="row" style="gap:8px;margin-top:6px">${prioBadge(c)}<span class="badge">${icon('hand', 'sm')} ${c.supporters.length}</span></div></div></div></a>`)}</div>` : emptyState({ icon: 'aduan', title: t('admin.noComplaints'), body: t('empty.body') })}`;
}

async function detail(id) {
  const c = await db.get('complaints', id);
  if (!c) return emptyState({ icon: 'search', title: t('err.404'), body: '', action: html`<a class="btn btn-primary" href=${href('admin', 'complaints')}>${t('common.back')}</a>` });
  const [owner, comments, users] = await Promise.all([db.get('users', c.ownerId), db.where('comments', (m) => m.complaintId === id), db.all('users')]); const uMap = Object.fromEntries(users.map((u) => [u.id, u]));
  return html`${back(href('admin', 'complaints'), t('nav.complaints'))}<div class="split"><div class="stack">
    <section class="card card-pad"><div class="row between" style="align-items:flex-start"><div><div class="muted xs num">${c.id} ${demoTag(c)}</div><h1>${c.title}</h1></div><div class="row" style="gap:8px">${prioBadge(c)}${statusBadge(c.status)}</div></div>
      ${c.imageId ? html`<div class="detail-img"><img data-img=${c.imageId} alt=${c.title}></div>` : ''}<p class="pre-wrap" style="margin:12px 0">${c.description}</p>
      ${kv([[t('f.category'), `${t('cat.' + c.category)}`], [t('f.location'), c.location], [t('aduan.reportedBy'), who(c, { [c.ownerId]: owner })], [t('aduan.submitted'), fmtDateTime(c.createdAt)], [t('aduan.supporters'), c.supporters.length], [t('aduan.priorityStudent'), t('pr.' + c.priority)], c.adminPriority ? [t('aduan.priorityAdmin'), t('pr.' + c.adminPriority)] : null])}</section>
    <section class="card card-pad"><h3 style="margin-bottom:10px">${t('aduan.updateStatus')}</h3><div class="chips" style="margin-bottom:12px">${['review', 'progress', 'resolved'].filter((s) => s !== c.status).map((s) => html`<button class="chip" data-act="admQuick" data-id=${c.id} data-s=${s}>${t('st.' + s)}</button>`)}</div>
      <form class="stack" data-form="admStatus" data-id=${c.id} novalidate>${field({ name: 'status', label: t('aduan.status'), type: 'select', value: c.status, options: COMPLAINT_STATUS.map((s) => ({ value: s, label: t('st.' + s) })) })}${field({ name: 'note', label: t('aduan.noteToStudent'), type: 'textarea', rows: 3, hint: t('aduan.rejectNoteHint'), attrs: 'maxlength="300"' })}<div class="row" style="justify-content:flex-end"><button class="btn btn-primary" type="submit">${t('aduan.applyStatus')}</button></div></form></section>
    <section class="card card-pad"><div class="grid-2"><form class="stack" data-form="admPriority" data-id=${c.id}>${field({ name: 'priority', label: t('aduan.setPriority'), type: 'select', value: A.effectivePriority(c), options: PRIORITIES.map((p) => ({ value: p, label: t('pr.' + p) })) })}<button class="btn btn-ghost" type="submit">${t('common.save')}</button></form>
      <form class="stack" data-form="admNote" data-id=${c.id} novalidate>${field({ name: 'note', label: t('aduan.addNote'), type: 'textarea', rows: 2, attrs: 'maxlength="300"' })}<button class="btn btn-ghost" type="submit">${t('aduan.postNote')}</button></form></div></section>
    ${comments.length ? html`<section class="card card-pad"><h3 style="margin-bottom:10px">${t('aduan.comments')} (${comments.length})</h3>${comments.sort(by((m) => m.at)).map((m) => html`<div class="comment"><span class="avatar sm">${(uMap[m.userId]?.name || '?')[0]}</span><div class="bubble"><b class="small">${uMap[m.userId]?.name || t('common.unknown')}</b> <span class="muted xs">${timeAgo(m.at)}</span><div class="small">${m.text}</div></div></div>`)}</section>` : ''}</div>
    <aside class="card card-pad sticky-card"><h2 style="margin-bottom:14px">${icon('clock')} ${t('aduan.tracking')}</h2>${timelineView(c)}</aside></div>`;
}

act({ admQuick: async (el) => { await A.setStatus(state.user, el.dataset.id, el.dataset.s, ''); toast(t('aduan.statusUpdated'), 'success'); refresh(); } });
onForm({
  admStatus: async (f) => { const d = formData(f); if (d.status === 'rejected' && !showErrors(f, validate(d, { note: ['required'] }))) return; showErrors(f, {}); await A.setStatus(state.user, f.dataset.id, d.status, d.note || ''); toast(t('aduan.statusUpdated'), 'success'); refresh(); },
  admPriority: async (f) => { await A.setPriority(state.user, f.dataset.id, formData(f).priority); toast(t('common.saved'), 'success'); refresh(); },
  admNote: async (f) => { const d = formData(f); if (!showErrors(f, validate(d, { note: ['required'] }))) return; await A.addNote(state.user, f.dataset.id, d.note); toast(t('aduan.noteAdded'), 'success'); refresh(); }
});
void CAT_ICON; void opts;
