import { html, raw } from '../../components/html.js';
import { icon } from '../../components/icons.js';
import { pageHeader, tabs, chips, emptyState, back, table, field, opts, demoTag } from '../../components/ui.js';
import { vs, searchBox, selectBox, chipAttrs } from '../../components/viewstate.js';
import { act, onForm } from '../../components/actions.js';
import { openModal, closeModal, confirmDialog } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { t } from '../../i18n/index.js';
import { defineRoutes, href, go } from '../../router.js';
import { db } from '../../services/database.service.js';
import { refresh, view, state } from '../../state.js';
import * as C from './campus.service.js';
import { ANN_CATS, EVENT_CATS, NEWS_CATS, FAC_CATS } from '../../utils/constants.js';
import { by, matches, isoDow, ymd, dayStart } from '../../utils/helpers.js';
import { fmtDate, fmtTime, fmtMonth, timeAgo, fmtDateTime, fmtShort } from '../../utils/formatting.js';
import { validate, showErrors, formData } from '../../utils/validation.js';

const TABS = [['overview', 'grid'], ['timetable', 'clock'], ['announcements', 'megaphone'], ['events', 'calendar'], ['calendar', 'calendar'], ['exams', 'exam'], ['facilities', 'building'], ['contacts', 'contact'], ['news', 'news']];
const tabBar = (active) => tabs(TABS.map(([k, ic]) => ({ key: k, icon: ic, label: t('campus.' + k), href: href('student', 'campus', k) })), active, 'campus');
const PRI = { urgent: 3, important: 2, normal: 1 };
const priBadge = (p) => p === 'normal' ? '' : html`<span class="badge ${p === 'urgent' ? 'danger' : 'warn'}">${t('pri.' + p)}</span>`;
const DAYS = [1, 2, 3, 4, 5, 6, 7];

// ---------- Overview + campus-wide search ----------
async function overview({ user }) {
  const [an, ev, nw, bm] = await Promise.all([db.all('announcements'), db.all('events'), db.all('news'), C.bookmarkSet(user.id)]);
  const tiles = [['timetable', 'clock', null], ['announcements', 'megaphone', an.length], ['events', 'calendar', ev.filter((e) => e.end > Date.now()).length], ['calendar', 'calendar', null], ['exams', 'exam', null], ['facilities', 'building', null], ['contacts', 'contact', null], ['news', 'news', nw.length]];
  const saved = [...bm];
  return html`${pageHeader({ title: t('nav.campus'), sub: t('campus.sub') })}${tabBar('overview')}
    <form class="toolbar" data-form="campusSearch" role="search"><div class="search"><span></span>${icon('search', 'sm')}<input class="input" name="q" type="search" placeholder=${t('search.campusWide')} aria-label=${t('search.campusWide')}></div><button class="btn btn-campus" type="submit">${t('common.search')}</button></form>
    <div class="grid-4 stagger">${tiles.map(([k, ic, n]) => html`<a class="card card-pad hover" href=${href('student', 'campus', k)}><span class="avatar" style="background:var(--campus-soft);color:var(--campus);border-radius:14px">${icon(ic)}</span><h3 style="margin-top:12px">${t('campus.' + k)}</h3><p class="muted small">${t('campus.d.' + k)}${n != null ? ` · ${n}` : ''}</p></a>`)}</div>
    <section class="card card-pad" style="margin-top:20px"><div class="card-head"><h2>${icon('bookmark')} ${t('campus.bookmarks')}</h2></div>
      ${saved.length ? html`<div class="chips">${saved.map((k) => { const [type, id] = k.split(':'); const it = type === 'announcement' ? an.find((x) => x.id === id) : type === 'news' ? nw.find((x) => x.id === id) : ev.find((x) => x.id === id); return it ? html`<a class="chip" href=${href('student', 'campus', type === 'announcement' ? 'announcements' : type === 'news' ? 'news' : 'events', id)}>${icon('bookmark', 'sm')} ${it.title}</a>` : ''; })}</div>` : html`<p class="muted small">${t('campus.noBookmarks')}</p>`}</section>`;
}
async function search({ args }) {
  const q = args[0] || ''; const r = await C.campusSearch(q);
  const total = Object.values(r).reduce((s, a) => s + a.length, 0);
  const group = (key, ic, items, render) => items.length ? html`<section class="card card-pad" style="margin-bottom:16px"><div class="card-head"><h2>${icon(ic)} ${t('campus.' + key)} <span class="badge">${items.length}</span></h2></div>${items.slice(0, 6).map(render)}</section>` : '';
  return html`${back(href('student', 'campus'))}${pageHeader({ title: t('search.results'), sub: t('search.for', { q, n: total }) })}
    <form class="toolbar" data-form="campusSearch" role="search"><div class="search">${icon('search', 'sm')}<input class="input" name="q" type="search" value=${q} aria-label=${t('common.search')}></div><button class="btn btn-campus" type="submit">${t('common.search')}</button></form>
    ${total === 0 ? emptyState({ title: t('search.none'), body: t('search.noneBody') }) : ''}
    ${group('announcements', 'megaphone', r.announcements, (a) => html`<a class="list-row" href=${href('student', 'campus', 'announcements', a.id)}><div class="grow"><div class="title strong">${a.title}</div><div class="muted xs">${timeAgo(a.at)}</div></div>${priBadge(a.priority)}</a>`)}
    ${group('events', 'calendar', r.events, (e) => html`<a class="list-row" href=${href('student', 'campus', 'events', e.id)}><div class="grow"><div class="title strong">${e.title}</div><div class="muted xs">${fmtDateTime(e.start)} · ${e.venue}</div></div></a>`)}
    ${group('news', 'news', r.news, (n) => html`<a class="list-row" href=${href('student', 'campus', 'news', n.id)}><div class="grow"><div class="title strong">${n.title}</div><div class="muted xs">${n.summary}</div></div></a>`)}
    ${group('facilities', 'building', r.facilities, (f) => html`<a class="list-row" href=${href('student', 'campus', 'facilities')}><div class="grow"><div class="title strong">${f.name}</div><div class="muted xs">${f.location}</div></div></a>`)}
    ${group('contacts', 'contact', r.contacts, (c) => html`<a class="list-row" href=${href('student', 'campus', 'contacts')}><div class="grow"><div class="title strong">${c.name}</div><div class="muted xs">${c.phone}</div></div></a>`)}`;
}

// ---------- Timetable ----------
const slotForm = (s = {}) => html`<form data-form="slot" data-id=${s.id || ''} novalidate>${field({ name: 'subject', label: t('tt.subject'), value: s.subject || '', required: true })}
  <div class="form-row">${field({ name: 'code', label: t('tt.code'), value: s.code || '' })}${field({ name: 'day', label: t('tt.day'), type: 'select', value: s.day || 1, options: DAYS.map((d) => ({ value: d, label: t('day.' + d) })) })}</div>
  <div class="form-row">${field({ name: 'start', label: t('tt.start'), type: 'time', value: s.start || '09:00', required: true })}${field({ name: 'end', label: t('tt.end'), type: 'time', value: s.end || '10:00', required: true })}</div>
  <div class="form-row">${field({ name: 'lecturer', label: t('tt.lecturer'), value: s.lecturer || '' })}${field({ name: 'venue', label: t('tt.venue'), value: s.venue || '' })}</div>
  <div class="row" style="justify-content:flex-end;margin-top:6px"><button type="button" class="btn btn-ghost" data-act="closeModal">${t('common.cancel')}</button><button class="btn btn-primary" type="submit">${t('common.save')}</button></div></form>`;
async function timetable({ user }) {
  const s = vs('tt', { mode: 'week', day: isoDow(Date.now()) > 5 ? 1 : isoDow(Date.now()) });
  const rows = await C.myTimetable(user); const today = isoDow(Date.now());
  const days = DAYS.filter((d) => d <= 5 || rows.some((r) => r.day === d));
  const slot = (r) => html`<div class="tt-slot ${r.scope === 'personal' ? 'personal' : ''}"><b>${r.subject}${r.code ? html` <span class="muted xs">${r.code}</span>` : ''}</b><div class="xs">${icon('clock', 'sm')} ${r.start}–${r.end}</div>${r.venue ? html`<div class="xs">${icon('pin', 'sm')} ${r.venue}</div>` : ''}${r.lecturer ? html`<div class="xs">${icon('user', 'sm')} ${r.lecturer}</div>` : ''}
    ${r.scope === 'personal' ? html`<div class="row" style="gap:6px;margin-top:6px"><span class="badge indigo">${t('tt.personal')}</span><button class="btn btn-ghost btn-sm" data-act="editSlot" data-id=${r.id} aria-label=${t('common.edit')}>${icon('edit', 'sm')}</button><button class="btn btn-ghost btn-sm" data-act="delSlot" data-id=${r.id} aria-label=${t('common.delete')}>${icon('trash', 'sm')}</button></div>` : demoTag(r)}</div>`;
  return html`${back(href('student', 'campus'))}${pageHeader({ title: t('campus.timetable'), sub: `${user.course} · ${t('f.semester')} ${user.semester}`, actions: html`<button class="btn btn-campus" data-act="addSlot">${icon('plus', 'sm')} ${t('tt.add')}</button>` })}${tabBar('timetable')}
    <div class="toolbar">${chips([{ value: 'week', label: t('tt.week') }, { value: 'day', label: t('tt.dayView') }], s.mode, 'vset', raw(chipAttrs('tt', 'mode')))}</div>
    ${s.mode === 'week' ? html`<div class="tt-grid" style=${`grid-template-columns:repeat(${days.length},minmax(0,1fr))`}>${days.map((d) => html`<div class="tt-day ${d === today ? 'today' : ''}"><h4>${t('day.' + d)} ${d === today ? html`<span class="badge campus">${t('common.today')}</span>` : ''}</h4>${rows.filter((r) => r.day === d).map(slot)}${rows.some((r) => r.day === d) ? '' : html`<p class="muted xs">${t('tt.free')}</p>`}</div>`)}</div>`
    : html`${chips(days.map((d) => ({ value: d, label: t('dayS.' + d) })), s.day, 'vset', raw(chipAttrs('tt', 'day')))}<div class="stack" style="margin-top:14px;max-width:640px">${rows.filter((r) => r.day === Number(s.day)).map(slot)}${rows.some((r) => r.day === Number(s.day)) ? '' : emptyState({ icon: 'calendar', title: t('tt.free'), body: '' })}</div>`}`;
}
act({
  addSlot: () => openModal({ title: t('tt.add'), body: slotForm() }),
  editSlot: async (el) => openModal({ title: t('tt.edit'), body: slotForm(await db.get('timetables', el.dataset.id)) }),
  delSlot: async (el, ) => { if (await confirmDialog({ message: t('confirm.delete'), danger: true, confirmLabel: t('common.delete') })) { await C.deletePersonalSlot(state.user, el.dataset.id); toast(t('common.deleted'), 'success'); refresh(); } }
});

// ---------- Announcements ----------
async function announcements({ user, args }) {
  if (args[0]) return annDetail(user, args[0]);
  const s = vs('ann', { q: '', cat: 'all', pri: 'all', show: 'all', sort: 'new' });
  const [all, reads, bm] = await Promise.all([db.all('announcements'), C.readSet(user.id), C.bookmarkSet(user.id)]);
  let list = all.filter((a) => matches(s.q, a.title, a.body) && (s.cat === 'all' || a.category === s.cat) && (s.pri === 'all' || a.priority === s.pri) && (s.show === 'all' || (s.show === 'unread' ? !reads.has(a.id) : bm.has('announcement:' + a.id))));
  list = list.sort(s.sort === 'old' ? by((a) => a.at) : s.sort === 'pri' ? by((a) => PRI[a.priority] * 1e15 + a.at, -1) : by((a) => a.at, -1));
  return html`${back(href('student', 'campus'))}${pageHeader({ title: t('campus.announcements'), sub: t('campus.d.announcements') })}${tabBar('announcements')}
    <div class="toolbar">${searchBox('ann', 'q', s.q, t('ann.search'))}${selectBox('ann', 'cat', s.cat, [{ value: 'all', label: t('common.allCats') }, ...ANN_CATS.map((c) => ({ value: c, label: t('acat.' + c) }))])}${selectBox('ann', 'pri', s.pri, [{ value: 'all', label: t('ann.anyPri') }, ...['urgent', 'important', 'normal'].map((p) => ({ value: p, label: t('pri.' + p) }))])}${selectBox('ann', 'sort', s.sort, [{ value: 'new', label: t('sort.newest') }, { value: 'old', label: t('sort.oldest') }, { value: 'pri', label: t('sort.priority') }])}</div>
    <div class="toolbar">${chips([{ value: 'all', label: t('common.all') }, { value: 'unread', label: t('common.unread') }, { value: 'bookmarked', label: t('campus.bookmarked') }], s.show, 'vset', raw(chipAttrs('ann', 'show')))}</div>
    <section class="card card-pad">${list.length ? list.map((a) => html`<a class="list-row ${reads.has(a.id) ? '' : 'unread'}" href=${href('student', 'campus', 'announcements', a.id)}>${reads.has(a.id) ? html`<span style="width:9px"></span>` : html`<span class="unread-dot" title=${t('common.unread')}></span>`}<div class="grow"><div class="title">${a.title}</div><div class="muted small clamp-2">${a.body}</div><div class="row" style="gap:8px;margin-top:6px"><span class="badge campus">${t('acat.' + a.category)}</span>${priBadge(a.priority)}<span class="muted xs">${fmtDate(a.at)}</span>${bm.has('announcement:' + a.id) ? icon('bookmark', 'sm') : ''}${demoTag(a)}</div></div></a>`) : emptyState({ title: t('empty.title'), body: t('empty.body') })}</section>`;
}
async function annDetail(user, id) {
  const a = await db.get('announcements', id);
  if (!a) return emptyState({ icon: 'search', title: t('err.404'), body: '', action: html`<a class="btn btn-primary" href=${href('student', 'campus', 'announcements')}>${t('common.back')}</a>` });
  const wasUnread = !(await C.readSet(user.id)).has(id); if (wasUnread) await C.markRead(user.id, id);
  const bm = (await C.bookmarkSet(user.id)).has('announcement:' + id);
  return html`${back(href('student', 'campus', 'announcements'), t('campus.announcements'))}<article class="card card-pad" style="max-width:780px"><div class="row" style="gap:8px;margin-bottom:10px"><span class="badge campus">${t('acat.' + a.category)}</span>${priBadge(a.priority)}${demoTag(a)}</div><h1>${a.title}</h1><p class="muted small" style="margin:6px 0 18px">${a.author} · ${fmtDateTime(a.at)}</p><p class="pre-wrap">${a.body}</p><hr class="divider"><div class="row"><button class="btn ${bm ? 'btn-soft' : 'btn-ghost'}" data-act="bookmark" data-type="announcement" data-id=${id}>${icon('bookmark', 'sm')} ${bm ? t('campus.saved') : t('campus.save')}</button></div></article>`;
}

// ---------- Events ----------
async function events({ user, args }) {
  if (args[0]) return eventDetail(user, args[0]);
  const s = vs('ev', { cat: 'all', when: 'up' });
  const [all, regs] = await Promise.all([db.all('events'), db.all('eventRegs')]);
  const mine = new Set(regs.filter((r) => r.userId === user.id).map((r) => r.eventId));
  const list = all.filter((e) => (s.cat === 'all' || e.category === s.cat) && (s.when === 'all' || (s.when === 'up' ? e.end > Date.now() : s.when === 'mine' ? mine.has(e.id) : e.end <= Date.now()))).sort(by((e) => e.start, s.when === 'past' ? -1 : 1));
  return html`${back(href('student', 'campus'))}${pageHeader({ title: t('campus.events'), sub: t('campus.d.events') })}${tabBar('events')}
    <div class="toolbar">${chips([{ value: 'up', label: t('ev.upcoming') }, { value: 'mine', label: t('ev.registered') }, { value: 'past', label: t('ev.past') }, { value: 'all', label: t('common.all') }], s.when, 'vset', raw(chipAttrs('ev', 'when')))}${selectBox('ev', 'cat', s.cat, [{ value: 'all', label: t('common.allCats') }, ...EVENT_CATS.map((c) => ({ value: c, label: t('ecat.' + c) }))])}</div>
    ${list.length ? html`<div class="grid-3 stagger" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">${list.map((e) => html`<a class="card card-pad hover" href=${href('student', 'campus', 'events', e.id)}><div class="row" style="gap:14px;align-items:flex-start"><div class="date-chip"><b>${new Date(e.start).getDate()}</b><span>${fmtDate(e.start, { month: 'short' })}</span></div><div class="grow"><h3 class="clamp-2">${e.title}</h3><div class="muted small" style="margin-top:4px">${icon('clock', 'sm')} ${fmtTime(e.start)} – ${fmtTime(e.end)}</div><div class="muted small">${icon('pin', 'sm')} ${e.venue}</div></div></div><div class="row between" style="margin-top:12px"><span class="badge campus">${t('ecat.' + e.category)}</span>${mine.has(e.id) ? html`<span class="badge ok">${icon('check', 'sm')} ${t('ev.going')}</span>` : demoTag(e)}</div></a>`)}</div>` : emptyState({ icon: 'calendar', title: t('empty.title'), body: t('empty.body') })}`;
}
async function eventDetail(user, id) {
  const e = await db.get('events', id); if (!e) return emptyState({ icon: 'search', title: t('err.404'), body: '' });
  const regs = await db.where('eventRegs', (r) => r.eventId === id); const going = regs.some((r) => r.userId === user.id);
  const bm = (await C.bookmarkSet(user.id)).has('event:' + id);
  return html`${back(href('student', 'campus', 'events'), t('campus.events'))}<article class="card card-pad" style="max-width:780px"><div class="row" style="gap:8px;margin-bottom:10px"><span class="badge campus">${t('ecat.' + e.category)}</span>${going ? html`<span class="badge ok">${t('ev.going')}</span>` : ''}${demoTag(e)}</div><h1>${e.title}</h1>
    <div class="stack" style="margin:16px 0;gap:8px"><div>${icon('calendar', 'sm')} ${fmtDate(e.start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div><div>${icon('clock', 'sm')} ${fmtTime(e.start)} – ${fmtTime(e.end)}</div><div>${icon('pin', 'sm')} ${e.venue}</div><div>${icon('users', 'sm')} ${t('ev.spots', { n: regs.length, max: e.capacity || '∞' })}</div></div><p class="pre-wrap">${e.desc}</p><hr class="divider">
    <div class="row"><button class="btn ${going ? 'btn-ghost' : 'btn-primary'}" data-act=${going ? 'unreg' : 'reg'} data-id=${id}>${going ? t('ev.cancelReg') : t('ev.register')}</button><button class="btn ${bm ? 'btn-soft' : 'btn-ghost'}" data-act="bookmark" data-type="event" data-id=${id}>${icon('bookmark', 'sm')} ${bm ? t('campus.saved') : t('campus.save')}</button></div><p class="xs muted" style="margin-top:12px">${t('ev.sim')}</p></article>`;
}
act({
  bookmark: async (el) => { const on = await C.toggleBookmark(state.user.id, el.dataset.type, el.dataset.id); toast(t(on ? 'campus.saved' : 'campus.unsaved'), 'success'); refresh(); },
  reg: async (el) => { const ev = await db.get('events', el.dataset.id); await C.registerEvent(state.user, ev); toast(t('ev.registeredOk'), 'success'); refresh(); },
  unreg: async (el) => { const ev = await db.get('events', el.dataset.id); await C.unregisterEvent(state.user, ev); toast(t('ev.unregOk'), 'info'); refresh(); }
});

// ---------- Academic calendar ----------
async function calendar({ user }) {
  const now = new Date(); const s = vs('cal', { y: now.getFullYear(), m: now.getMonth(), sel: ymd(Date.now()) });
  const [entries, evs, exams] = await Promise.all([db.all('calendar'), db.all('events'), db.where('exams', (e) => e.course === user.course && Number(e.semester) === Number(user.semester))]);
  const items = []; // {date, title, kind, sub}
  entries.forEach((c) => { const end = c.endDate || c.date; for (let d = dayStart(c.date); d <= dayStart(end); d += 86400000) items.push({ date: ymd(d), title: c.title, kind: c.type === 'semester' ? 's' : c.type === 'deadline' ? 'x' : '', sub: t('ctype.' + c.type) + (c.desc ? ' · ' + c.desc : ''), demo: c.demo }); });
  evs.forEach((e) => items.push({ date: ymd(e.start), title: e.title, kind: 'e', sub: `${t('campus.events')} · ${fmtTime(e.start)} · ${e.venue}`, link: href('student', 'campus', 'events', e.id) }));
  exams.forEach((e) => items.push({ date: ymd(e.start), title: e.subject, kind: 'x', sub: `${t('campus.exams')} · ${fmtTime(e.start)} · ${e.venue}`, link: href('student', 'campus', 'exams') }));
  const first = new Date(s.y, s.m, 1); const offset = isoDow(first.getTime()) - 1; const dim = new Date(s.y, s.m + 1, 0).getDate();
  const cells = []; for (let i = 0; i < offset; i++) cells.push(null); for (let d = 1; d <= dim; d++) cells.push(d);
  const today = ymd(Date.now()); const key = (d) => `${s.y}-${String(s.m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const sel = items.filter((i) => i.date === s.sel);
  return html`${back(href('student', 'campus'))}${pageHeader({ title: t('campus.calendar'), sub: t('campus.d.calendar') })}${tabBar('calendar')}
    <div class="split"><section class="card card-pad"><div class="card-head"><button class="btn-icon sm" data-act="calNav" data-v="-1" aria-label=${t('common.prev')}>${icon('chevL', 'sm')}</button><h2>${fmtMonth(s.y, s.m)}</h2><div class="row" style="gap:6px"><button class="btn btn-ghost btn-sm" data-act="calNav" data-v="0">${t('common.today')}</button><button class="btn-icon sm" data-act="calNav" data-v="1" aria-label=${t('common.next')}>${icon('chevR', 'sm')}</button></div></div>
      <div class="cal" role="grid">${[1, 2, 3, 4, 5, 6, 7].map((d) => html`<div class="dow">${t('dayS.' + d)}</div>`)}${cells.map((d) => d === null ? html`<div></div>` : html`<button class="day ${key(d) === today ? 'today' : ''} ${key(d) === s.sel ? 'sel' : ''}" data-act="calSel" data-v=${key(d)} aria-label=${key(d)}><span>${d}</span><span class="dots">${[...new Set(items.filter((i) => i.date === key(d)).map((i) => i.kind))].slice(0, 3).map((k) => html`<i class=${k}></i>`)}</span></button>`)}</div>
      <div class="legend" style="margin-top:14px"><span><i style="background:var(--market)"></i>${t('ctype.semester')}</span><span><i style="background:var(--danger)"></i>${t('cal.deadlineExam')}</span><span><i style="background:var(--aduan)"></i>${t('campus.events')}</span><span><i style="background:var(--campus)"></i>${t('ctype.academic')}</span></div></section>
    <section class="card card-pad"><div class="card-head"><h3>${fmtDate(new Date(s.sel + 'T00:00:00').getTime(), { weekday: 'long', day: 'numeric', month: 'long' })}</h3></div>${sel.length ? sel.map((i) => html`<div class="list-row"><div class="grow"><div class="title strong">${i.link ? html`<a href=${i.link}>${i.title}</a>` : i.title}</div><div class="muted xs">${i.sub}</div></div>${demoTag(i)}</div>`) : html`<p class="muted">${t('cal.nothing')}</p>`}</section></div>`;
}
act({
  calNav: (el) => { const s = vs('cal'); const v = Number(el.dataset.v); if (v === 0) { const n = new Date(); s.y = n.getFullYear(); s.m = n.getMonth(); s.sel = ymd(Date.now()); } else { s.m += v; if (s.m < 0) { s.m = 11; s.y--; } if (s.m > 11) { s.m = 0; s.y++; } } refresh(); },
  calSel: (el) => { vs('cal').sel = el.dataset.v; refresh(); }
});

// ---------- Exams ----------
async function exams({ user }) {
  const s = vs('ex', { all: 'mine' });
  const rows = (await db.all('exams')).filter((e) => s.all === 'all' || (e.course === user.course && Number(e.semester) === Number(user.semester))).sort(by((e) => e.start));
  return html`${back(href('student', 'campus'))}${pageHeader({ title: t('campus.exams'), sub: s.all === 'all' ? t('exam.allCourses') : `${user.course} · ${t('f.semester')} ${user.semester}` })}${tabBar('exams')}
    <div class="toolbar">${chips([{ value: 'mine', label: t('exam.mine') }, { value: 'all', label: t('exam.all') }], s.all, 'vset', raw(chipAttrs('ex', 'all')))}</div>
    <section class="card">${table([{ label: t('tt.subject'), render: (e) => html`<div class="strong">${e.subject}</div><div class="muted xs">${e.code}${s.all === 'all' ? ' · ' + e.course : ''}</div>` }, { label: t('common.date'), render: (e) => fmtDate(e.start, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) }, { label: t('common.time'), render: (e) => `${fmtTime(e.start)} – ${fmtTime(e.start + e.durationMin * 60000)}` }, { label: t('tt.venue'), render: (e) => e.venue }, { label: t('common.status'), render: (e) => e.start < Date.now() ? html`<span class="badge">${t('ev.past')}</span>` : html`<span class="badge campus">${t('exam.in', { n: Math.max(0, Math.ceil((e.start - Date.now()) / 86400000)) })}</span>` }], rows, { empty: emptyState({ icon: 'exam', title: t('exam.none'), body: '' }) })}</section><p class="xs muted" style="margin-top:10px">${t('demo.sampleData')}</p>`;
}

// ---------- Facilities ----------
const FAC_CAT_MAP = [[/library/i, 'library'], [/gym/i, 'gym'], [/court|futsal|badminton/i, 'court'], [/lab|class/i, 'classroom'], [/laundry|lounge|cafeteria/i, 'cleanliness']];
async function facilities() {
  const s = vs('fac', { cat: 'all', q: '' });
  const list = (await db.all('facilities')).filter((f) => (s.cat === 'all' || f.category === s.cat) && matches(s.q, f.name, f.desc, f.location));
  const tone = { open: 'ok', closed: 'danger', maintenance: 'warn' };
  return html`${back(href('student', 'campus'))}${pageHeader({ title: t('campus.facilities'), sub: t('campus.d.facilities') })}${tabBar('facilities')}
    <div class="toolbar">${searchBox('fac', 'q', s.q, t('common.search'))}${selectBox('fac', 'cat', s.cat, [{ value: 'all', label: t('common.allCats') }, ...FAC_CATS.map((c) => ({ value: c, label: t('fcat.' + c) }))])}</div>
    ${list.length ? html`<div class="grid-3 stagger" style="grid-template-columns:repeat(auto-fill,minmax(290px,1fr))">${list.map((f) => html`<article class="card card-pad"><div class="row between"><h3>${f.name}</h3><span class="badge ${tone[f.status]}"><span class="dot"></span>${t('fs.' + f.status)}</span></div><p class="muted small" style="margin:8px 0">${f.desc}</p><div class="small stack" style="gap:4px"><div>${icon('pin', 'sm')} ${f.location}</div><div>${icon('clock', 'sm')} ${f.hours}</div></div><div class="row between" style="margin-top:12px"><span class="badge">${t('fcat.' + f.category)}</span><button class="btn btn-ghost btn-sm" data-act="reportFac" data-id=${f.id}>${icon('flag', 'sm')} ${t('fac.report')}</button></div></article>`)}</div>` : emptyState({ title: t('empty.title'), body: t('empty.body') })}`;
}
act({ reportFac: async (el) => { const f = await db.get('facilities', el.dataset.id); const cat = (FAC_CAT_MAP.find(([re]) => re.test(f.name)) || [0, 'others'])[1]; view.aduanPrefill = { category: cat, location: f.name }; go('student/aduan/new'); } });

// ---------- Contacts ----------
async function contacts() {
  const s = vs('ct', { q: '' }); const list = (await db.all('contacts')).filter((c) => matches(s.q, c.name, c.office, c.phone, c.email));
  const groups = ['emergency', 'admin', 'academic', 'support'];
  return html`${back(href('student', 'campus'))}${pageHeader({ title: t('campus.contacts'), sub: t('campus.d.contacts') })}${tabBar('contacts')}
    <div class="toolbar">${searchBox('ct', 'q', s.q, t('common.search'))}</div>
    ${groups.map((g) => { const items = list.filter((c) => c.group === g); return items.length ? html`<section class="card card-pad" style="margin-bottom:16px"><div class="card-head"><h2>${t('cgrp.' + g)}</h2></div>${items.map((c) => html`<div class="list-row"><span class="ico ${g === 'emergency' ? 'danger' : ''}">${icon('phone', 'sm')}</span><div class="grow"><div class="title strong">${c.name} ${demoTag(c)}</div><div class="muted small">${c.office} · ${c.hours}</div><div class="small"><a style="color:var(--primary)" href=${'mailto:' + c.email}>${c.email}</a></div></div><a class="btn btn-soft btn-sm" href=${'tel:' + c.phone.replace(/[^+\d]/g, '')}>${icon('phone', 'sm')} ${c.phone}</a></div>`)}</section>` : ''; })}
    ${list.length ? '' : emptyState({ title: t('empty.title'), body: t('empty.body') })}<p class="xs muted">${t('demo.sampleContacts')}</p>`;
}

// ---------- News ----------
async function news({ user, args }) {
  if (args[0]) { const n = await db.get('news', args[0]); if (!n) return emptyState({ icon: 'search', title: t('err.404'), body: '' }); await C.markRead(user.id, n.id); const bm = (await C.bookmarkSet(user.id)).has('news:' + n.id);
    return html`${back(href('student', 'campus', 'news'), t('campus.news'))}<article class="card card-pad" style="max-width:780px"><div class="row" style="gap:8px;margin-bottom:10px"><span class="badge campus">${t('ncat.' + n.category)}</span>${demoTag(n)}</div><h1>${n.title}</h1><p class="muted small" style="margin:6px 0 18px">${n.author} · ${fmtDateTime(n.at)}</p><p class="strong" style="margin-bottom:12px">${n.summary}</p><p class="pre-wrap">${n.body}</p><hr class="divider"><button class="btn ${bm ? 'btn-soft' : 'btn-ghost'}" data-act="bookmark" data-type="news" data-id=${n.id}>${icon('bookmark', 'sm')} ${bm ? t('campus.saved') : t('campus.save')}</button></article>`; }
  const s = vs('nw', { q: '', cat: 'all', sort: 'new' });
  const list = (await db.all('news')).filter((n) => matches(s.q, n.title, n.summary, n.body) && (s.cat === 'all' || n.category === s.cat)).sort(by((n) => n.at, s.sort === 'old' ? 1 : -1));
  return html`${back(href('student', 'campus'))}${pageHeader({ title: t('campus.news'), sub: t('campus.d.news') })}${tabBar('news')}
    <div class="toolbar">${searchBox('nw', 'q', s.q, t('common.search'))}${selectBox('nw', 'cat', s.cat, [{ value: 'all', label: t('common.allCats') }, ...NEWS_CATS.map((c) => ({ value: c, label: t('ncat.' + c) }))])}${selectBox('nw', 'sort', s.sort, [{ value: 'new', label: t('sort.newest') }, { value: 'old', label: t('sort.oldest') }])}</div>
    ${list.length ? html`<div class="grid-2 stagger">${list.map((n) => html`<a class="card card-pad hover" href=${href('student', 'campus', 'news', n.id)}><div class="row" style="gap:8px;margin-bottom:8px"><span class="badge campus">${t('ncat.' + n.category)}</span><span class="muted xs">${fmtDate(n.at)}</span>${demoTag(n)}</div><h3>${n.title}</h3><p class="muted small clamp-2" style="margin-top:6px">${n.summary}</p></a>`)}</div>` : emptyState({ title: t('empty.title'), body: t('empty.body') })}`;
}

onForm({
  campusSearch: (f) => { const q = new FormData(f).get('q').toString().trim(); if (q) go(`student/campus/search/${encodeURIComponent(q)}`); },
  slot: async (f) => {
    const d = formData(f); const errs = validate(d, { subject: ['required', ['max', 60]], start: ['required'], end: ['required'] });
    if (!showErrors(f, errs)) return;     await C.savePersonalSlot(state.user, d, f.dataset.id || null); closeModal(); toast(t('common.saved'), 'success'); refresh();
  }
});
defineRoutes('student', { campus: ({ user, args }) => ({ overview, timetable, announcements, events, calendar, exams, facilities, contacts, news, search }[args[0] || 'overview'] || overview)({ user, args: args.slice(1) }) });
void fmtShort; void opts;
