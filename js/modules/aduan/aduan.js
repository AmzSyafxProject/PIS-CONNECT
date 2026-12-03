import { html, raw } from '../../components/html.js';
import { icon } from '../../components/icons.js';
import { pageHeader, tabs, chips, emptyState, back, field, opts, toggle, imgUpload, kv, demoTag } from '../../components/ui.js';
import { vs, searchBox, selectBox, chipAttrs } from '../../components/viewstate.js';
import { act, onForm, onInput } from '../../components/actions.js';
import { openModal, closeModal } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { t } from '../../i18n/index.js';
import { defineRoutes, href, go } from '../../router.js';
import { db } from '../../services/database.service.js';
import { refresh, view, state } from '../../state.js';
import * as A from './aduan.service.js';
import { statusBadge, prioBadge, catThumb, statusSteps, timelineView } from './shared.js';
import { COMPLAINT_CATS, COMPLAINT_STATUS, PRIORITIES, CAT_ICON } from '../../utils/constants.js';
import { by, matches } from '../../utils/helpers.js';
import { fmtDate, fmtDateTime, timeAgo } from '../../utils/formatting.js';
import { validate, showErrors, formData, validateImage } from '../../utils/validation.js';

const tabBar = (active, mine) => tabs([{ key: 'feed', icon: 'users', label: t('aduan.feed'), href: href('student', 'aduan') }, { key: 'mine', icon: 'flag', label: t('aduan.mine'), href: href('student', 'aduan', 'mine'), count: mine }, { key: 'new', icon: 'plus', label: t('aduan.new'), href: href('student', 'aduan', 'new') }], active, 'aduan');
const users = async () => Object.fromEntries((await db.all('users')).map((u) => [u.id, u]));

function card(c, { user, uMap, comments, showMeToo = true }) {
  const on = c.supporters.includes(user.id);
  return html`<article class="card complaint hover"><a href=${href('student', 'aduan', 'view', c.id)} aria-label=${c.title}>${catThumb(c)}</a><div class="stack" style="gap:6px;min-width:0"><div class="row between" style="align-items:flex-start;gap:8px"><a class="grow" href=${href('student', 'aduan', 'view', c.id)}><h3 class="clamp-2">${c.title}</h3></a>${statusBadge(c.status)}</div>
    <div class="muted xs">${c.id} · ${t('cat.' + c.category)} · ${icon('pin', 'sm')} ${c.location}</div><div class="muted xs">${A.reporterLabel(c, user, uMap, t)} · ${timeAgo(c.createdAt)} ${demoTag(c)}</div>
    <div class="row between" style="margin-top:2px"><div class="row" style="gap:8px">${showMeToo ? html`<button class="metoo ${on ? 'on' : ''}" data-act="metoo" data-id=${c.id} ${c.ownerId === user.id ? raw('disabled title="' + t('aduan.ownMeToo') + '"') : ''} aria-pressed=${String(on)}>${icon('hand', 'sm')} ${t('aduan.metoo')} · ${c.supporters.length}</button>` : html`<span class="badge">${icon('hand', 'sm')} ${c.supporters.length}</span>`}<span class="muted xs">${icon('message', 'sm')} ${comments[c.id] || 0}</span></div>${prioBadge(c)}</div></div></article>`;
}
async function list(user, mine) {
  const s = vs('adu' + (mine ? 'm' : 'f'), { q: '', cat: 'all', st: 'all' });
  const ns = 'adu' + (mine ? 'm' : 'f');
  const [all, uMap, cm] = await Promise.all([db.all('complaints'), users(), db.all('comments')]);
  const comments = cm.reduce((m, x) => { m[x.complaintId] = (m[x.complaintId] || 0) + 1; return m; }, {});
  const myCount = all.filter((c) => c.ownerId === user.id).length;
  const rows = all.filter((c) => (mine ? c.ownerId === user.id : true) && matches(s.q, c.title, c.description, c.location, c.id) && (s.cat === 'all' || c.category === s.cat) && (s.st === 'all' || c.status === s.st)).sort(by((c) => c.updatedAt, -1));
  return html`${pageHeader({ title: t('nav.aduan'), sub: t(mine ? 'aduan.mineSub' : 'aduan.feedSub'), actions: html`<a class="btn btn-aduan" href=${href('student', 'aduan', 'new')}>${icon('plus', 'sm')} ${t('aduan.new')}</a>` })}${tabBar(mine ? 'mine' : 'feed', myCount)}
    <div class="toolbar">${searchBox(ns, 'q', s.q, t('aduan.search'))}${selectBox(ns, 'cat', s.cat, [{ value: 'all', label: t('common.allCats') }, ...COMPLAINT_CATS.map((c) => ({ value: c, label: t('cat.' + c) }))])}</div>
    <div class="toolbar">${chips([{ value: 'all', label: t('common.all') }, ...COMPLAINT_STATUS.map((x) => ({ value: x, label: t('st.' + x) }))], s.st, 'vset', raw(chipAttrs(ns, 'st')))}</div>
    ${rows.length ? html`<div class="grid-2 stagger" style="grid-template-columns:repeat(auto-fill,minmax(360px,1fr))">${rows.map((c) => card(c, { user, uMap, comments }))}</div>` : emptyState({ icon: 'flag', title: t(mine ? 'aduan.noneMine' : 'empty.title'), body: t(mine ? 'aduan.noneMineBody' : 'empty.body'), action: mine ? html`<a class="btn btn-aduan" href=${href('student', 'aduan', 'new')}>${t('aduan.new')}</a>` : '' })}`;
}

async function newForm(user) {
  const pre = view.aduanPrefill || {}; view.aduanPrefill = null; const settings = state.settings;
  const facilities = await db.all('facilities'); const myCount = (await db.where('complaints', (c) => c.ownerId === user.id)).length;
  return html`${pageHeader({ title: t('nav.aduan'), sub: t('aduan.newSub') })}${tabBar('new', myCount)}
    <div class="split"><form class="card card-pad" data-form="aduanNew" novalidate>
      ${field({ name: 'title', label: t('aduan.title'), required: true, attrs: 'data-input="aduanSuggest" maxlength="90"', placeholder: t('aduan.titlePh') })}
      <div class="field"><span class="label">${t('aduan.category')} <span class="req">*</span></span><div class="cat-grid" role="radiogroup">${COMPLAINT_CATS.map((c) => html`<label class="cat-tile">${raw(`<input type="radio" name="category" value="${c}" ${(pre.category || 'toilet') === c ? 'checked' : ''} data-input="aduanSuggest">`)}${icon(CAT_ICON[c], 'lg')}<span>${t('cat.' + c)}</span></label>`)}</div></div>
      ${field({ name: 'location', label: t('aduan.location'), required: true, value: pre.location || '', attrs: 'list="loc-list" maxlength="80"', placeholder: t('aduan.locationPh') })}<datalist id="loc-list">${facilities.map((f) => html`<option value=${f.name}></option>`)}</datalist>
      ${field({ name: 'description', label: t('aduan.description'), type: 'textarea', required: true, attrs: 'data-input="aduanSuggest" maxlength="600"', rows: 5, placeholder: t('aduan.descPh') })}
      <div class="field"><span class="label">${t('aduan.photo')}</span>${imgUpload('photo', { label: t('aduan.addPhoto') })}<div class="err" data-err="photo"></div></div>
      <div class="field"><label for="f_priority">${t('aduan.priority')}</label><select class="select" id="f_priority" name="priority" data-input="aduanPrioTouch">${PRIORITIES.map((p) => html`<option value=${p} ${p === 'medium' ? raw('selected') : ''}>${t('pr.' + p)}</option>`)}</select><div class="hint" id="prio-hint">${t('aduan.prioHint')}</div></div>
      ${settings?.allowAnonymous === false ? '' : toggle('anonymous', t('aduan.anonymous'), !!user.prefs?.privacy?.anonDefault, t('aduan.anonHint'))}
      <button class="btn btn-aduan btn-block" type="submit" style="margin-top:8px">${icon('send', 'sm')} ${t('aduan.submit')}</button></form>
      <aside class="card card-pad sticky-card tint-aduan"><h3>${icon('info', 'sm')} ${t('aduan.tipsTitle')}</h3><ul class="stack small" style="margin-top:10px;gap:8px">${[1, 2, 3, 4].map((i) => html`<li>• ${t('aduan.tip' + i)}</li>`)}</ul><hr class="divider"><div class="small muted">${t('aduan.flow')}</div></aside></div>`;
}
onInput({
  aduanSuggest: (el) => {
    const f = el.closest('form'); const sel = f.elements.priority; if (!sel || sel.dataset.touched === '1') return;
    const p = A.suggestPriority(f.elements.title.value, f.elements.description.value, f.elements.category.value);
    sel.value = p; const h = document.getElementById('prio-hint'); if (h) h.textContent = t('aduan.prioSuggested', { p: t('pr.' + p) });
  },
  aduanPrioTouch: (el) => { el.dataset.touched = '1'; }
});

async function detail(user, id) {
  const c = await db.get('complaints', id);
  if (!c) return emptyState({ icon: 'search', title: t('err.404'), body: '', action: html`<a class="btn btn-primary" href=${href('student', 'aduan')}>${t('common.back')}</a>` });
  const [uMap, cms] = await Promise.all([users(), db.where('comments', (x) => x.complaintId === id)]);
  cms.sort(by((x) => x.at));
  const on = c.supporters.includes(user.id);
  return html`${back(href('student', 'aduan', c.ownerId === user.id ? 'mine' : ''), t('nav.aduan'))}
    <div class="split"><div class="stack">
      <section class="card card-pad"><div class="row between" style="align-items:flex-start"><div><div class="muted small">${c.id} ${demoTag(c)}</div><h1>${c.title}</h1></div>${statusBadge(c.status)}</div><div style="margin:14px 0">${statusSteps(c.status)}</div>
        ${c.imageId ? html`<div style="border-radius:var(--r-md);overflow:hidden;margin-bottom:14px;max-height:360px"><img data-img=${c.imageId} alt=${c.title} style="width:100%;object-fit:cover"></div>` : ''}
        <p class="pre-wrap">${c.description}</p><hr class="divider">
        ${kv([[t('aduan.category'), t('cat.' + c.category)], [t('aduan.location'), c.location], [t('aduan.submitted'), fmtDateTime(c.createdAt)], [t('aduan.reporter'), A.reporterLabel(c, user, uMap, t)], [t('aduan.priority'), prioBadge(c)], [t('aduan.affected'), t('aduan.nAffected', { n: c.supporters.length + 1 })]])}
        <div class="row" style="margin-top:14px"><button class="metoo ${on ? 'on' : ''}" data-act="metoo" data-id=${c.id} ${c.ownerId === user.id ? raw('disabled') : ''}>${icon('hand', 'sm')} ${t('aduan.metoo')} · ${c.supporters.length}</button></div></section>
      <section class="card card-pad"><div class="card-head"><h2>${icon('message')} ${t('aduan.comments')} (${cms.length})</h2></div>
        ${cms.map((m) => html`<div class="comment"><span class="avatar sm">${(uMap[m.userId]?.name || '?')[0]}</span><div class="bubble"><b class="small">${m.userId === user.id ? t('common.you') : (uMap[m.userId]?.role === 'admin' ? uMap[m.userId].name : (c.anonymous && m.userId === c.ownerId ? t('aduan.anonymous') : uMap[m.userId]?.name))}</b> <span class="muted xs">${timeAgo(m.at)}</span><div class="pre-wrap">${m.text}</div></div></div>`)}
        <form class="row" style="margin-top:10px;flex-wrap:nowrap" data-form="aduanComment" data-id=${c.id}><input class="input" name="text" maxlength="400" placeholder=${t('aduan.commentPh')} aria-label=${t('aduan.commentPh')} required><button class="btn btn-primary" type="submit" aria-label=${t('common.send')}>${icon('send', 'sm')}</button></form></section></div>
      <aside class="card card-pad sticky-card"><h2 style="margin-bottom:14px">${icon('clock')} ${t('aduan.tracking')}</h2>${timelineView(c)}</aside></div>`;
}

act({
  metoo: async (el) => { const on = await A.toggleMeToo(state.user, el.dataset.id); toast(t(on ? 'aduan.metooOn' : 'aduan.metooOff'), 'success'); refresh(); },
  trackNew: (el) => { closeModal(); go(`student/aduan/view/${el.dataset.id}`); }
});
onForm({
  aduanNew: async (f) => {
    const d = formData(f);
    const errs = validate(d, { title: ['required', ['min', 5], ['max', 90]], description: ['required', ['min', 10], ['max', 600]], location: ['required', ['min', 2]], category: ['required'] });
    const file = f.elements.photo?.files?.[0]; const ie = validateImage(file); if (ie) errs.photo = ie;
    if (!showErrors(f, errs)) return;
    const c = await A.createComplaint(state.user, { ...d, anonymous: d.anonymous === true || d.anonymous === 'on', file });
    openModal({ title: t('aduan.done'), size: 'sm', body: html`<div class="empty" style="padding:10px"><div class="ico" style="background:var(--market-soft);color:var(--market)">${icon('check', 'lg')}</div><h3>${t('aduan.doneTitle')}</h3><p>${t('aduan.doneBody')}</p><div class="badge aduan num" style="font-size:1rem;padding:6px 14px">${c.id}</div></div>`, actions: html`<button class="btn btn-ghost" data-act="closeModal">${t('common.close')}</button><button class="btn btn-aduan" data-act="trackNew" data-id=${c.id}>${t('aduan.track')}</button>` });
    f.reset(); refresh();
  },
  aduanComment: async (f) => { const d = formData(f); await A.addComment(state.user, f.dataset.id, d.text || ''); refresh(); }
});
defineRoutes('student', { aduan: async ({ user, args }) => args[0] === 'new' ? newForm(user) : args[0] === 'view' ? detail(user, args[1]) : list(user, args[0] === 'mine') });
void fmtDate; void opts;
