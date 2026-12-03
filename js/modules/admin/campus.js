// Admin → Campus content management. One config-driven CRUD screen for 8 entity types.
import { html, raw } from '../../components/html.js';
import { icon } from '../../components/icons.js';
import { pageHeader, emptyState, field, toggle, opts, demoTag, tabs } from '../../components/ui.js';
import { vs, searchBox } from '../../components/viewstate.js';
import { act, onForm } from '../../components/actions.js';
import { openModal, closeModal, confirmDialog } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { t } from '../../i18n/index.js';
import { href } from '../../router.js';
import { db } from '../../services/database.service.js';
import { notifyRole } from '../../services/notification.service.js';
import { logActivity } from '../../services/analytics.service.js';
import { refresh, state } from '../../state.js';
import { ANN_CATS, EVENT_CATS, NEWS_CATS, FAC_CATS, FAC_STATUS, CAL_TYPES, CONTACT_GROUPS, COURSES } from '../../utils/constants.js';
import { by, matches, uid } from '../../utils/helpers.js';
import { fmtDateTime, fmtDate } from '../../utils/formatting.js';
import { validate, showErrors, formData } from '../../utils/validation.js';
import { validTimes } from '../campus/campus.service.js';

const pad = (n) => String(n).padStart(2, '0');
const toLocal = (ts) => { if (!ts) return ''; const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const toDate = (ts) => { if (!ts) return ''; const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const parseTs = (s) => (s ? new Date(s).getTime() : null);
const sel = (name, label, list, tkey) => ({ name, label, type: 'select', options: list.map((v) => ({ value: v, label: tkey ? t(tkey + v) : String(v) })) });

// Each entity: store, fields (form), rules, build(data, old) -> record, title(rec), sub(rec), sort
export const ENT = {
  news: { store: 'news', icon: 'news', sort: by((r) => r.at, -1), title: (r) => r.title, sub: (r) => `${t('ncat.' + r.category)} · ${fmtDate(r.at)}`,
    fields: [{ name: 'title', label: 'f.title', required: true, attrs: 'maxlength="120"' }, { name: 'summary', label: 'f.summary', type: 'textarea', rows: 2, required: true, attrs: 'maxlength="200"' }, { name: 'body', label: 'f.body', type: 'textarea', rows: 6, required: true }, sel('category', 'f.category', NEWS_CATS, 'ncat.')],
    rules: { title: ['required', ['min', 3]], summary: ['required'], body: ['required', ['min', 10]] },
    build: (d, o) => ({ ...(o || { id: uid('nw'), at: Date.now(), author: state.user.name }), title: d.title.trim(), summary: d.summary.trim(), body: d.body.trim(), category: d.category }) },
  announcements: { store: 'announcements', icon: 'megaphone', sort: by((r) => r.at, -1), title: (r) => r.title, sub: (r) => `${t('acat.' + r.category)} · ${t('pri.' + r.priority)} · ${fmtDate(r.at)}`, notify: true,
    fields: [{ name: 'title', label: 'f.title', required: true, attrs: 'maxlength="120"' }, { name: 'body', label: 'f.body', type: 'textarea', rows: 6, required: true }, sel('category', 'f.category', ANN_CATS, 'acat.'), sel('priority', 'f.priority', ['normal', 'important', 'urgent'], 'pri.')],
    rules: { title: ['required', ['min', 3]], body: ['required', ['min', 10]] },
    build: (d, o) => ({ ...(o || { id: uid('an'), at: Date.now(), author: state.user.name }), title: d.title.trim(), body: d.body.trim(), category: d.category, priority: d.priority }) },
  events: { store: 'events', icon: 'calendar', sort: by((r) => r.start, -1), title: (r) => r.title, sub: (r) => `${t('ecat.' + r.category)} · ${fmtDateTime(r.start)} · ${r.venue}`,
    fields: [{ name: 'title', label: 'f.title', required: true, attrs: 'maxlength="120"' }, { name: 'desc', label: 'f.description', type: 'textarea', rows: 4, required: true }, sel('category', 'f.category', EVENT_CATS, 'ecat.'), { name: 'start', label: 'f.start', type: 'datetime-local', required: true }, { name: 'end', label: 'f.end', type: 'datetime-local', required: true }, { name: 'venue', label: 'f.venue', required: true }, { name: 'capacity', label: 'f.capacity', type: 'number', attrs: 'min="1" step="1"' }],
    rules: { title: ['required', ['min', 3]], desc: ['required'], start: ['required'], end: ['required'], venue: ['required'], capacity: ['int', ['gte', 1]] },
    check: (d) => (parseTs(d.end) <= parseTs(d.start) ? { end: t('v.endAfter') } : {}),
    build: (d, o) => ({ ...(o || { id: uid('ev') }), title: d.title.trim(), desc: d.desc.trim(), category: d.category, start: parseTs(d.start), end: parseTs(d.end), venue: d.venue.trim(), capacity: Number(d.capacity) || 0 }),
    toForm: (r) => ({ ...r, start: toLocal(r.start), end: toLocal(r.end) }) },
  timetable: { store: 'timetables', icon: 'clock', filter: (r) => r.scope === 'course', sort: (a, b) => a.course.localeCompare(b.course) || a.semester - b.semester || a.day - b.day || a.start.localeCompare(b.start), title: (r) => `${r.subject} (${r.code})`, sub: (r) => `${r.course} · S${r.semester} · ${t('day.' + r.day)} ${r.start}–${r.end} · ${r.venue}`,
    fields: [{ name: 'subject', label: 'f.subject', required: true }, { name: 'code', label: 'f.code', required: true, attrs: 'maxlength="12"' }, { name: 'course', label: 'f.course', type: 'select', options: opts(COURSES) }, { name: 'semester', label: 'f.semester', type: 'select', options: opts(['1', '2', '3', '4', '5', '6']) }, { name: 'day', label: 'f.day', type: 'select', options: [1, 2, 3, 4, 5, 6, 7].map((d) => ({ value: d, label: t('day.' + d) })) }, { name: 'start', label: 'f.startTime', type: 'time', required: true }, { name: 'end', label: 'f.endTime', type: 'time', required: true }, { name: 'lecturer', label: 'f.lecturer' }, { name: 'venue', label: 'f.venue', required: true }],
    rules: { subject: ['required'], code: ['required'], start: ['required'], end: ['required'], venue: ['required'] },
    check: (d) => (validTimes(d.start, d.end) ? {} : { end: t('v.endAfter') }),
    build: (d, o) => ({ ...(o || { id: uid('tt'), scope: 'course' }), subject: d.subject.trim(), code: d.code.trim().toUpperCase(), course: d.course, semester: Number(d.semester), day: Number(d.day), start: d.start, end: d.end, lecturer: (d.lecturer || '').trim(), venue: d.venue.trim() }) },
  exams: { store: 'exams', icon: 'exam', sort: by((r) => r.start), title: (r) => `${r.subject} (${r.code})`, sub: (r) => `${r.course} · S${r.semester} · ${fmtDateTime(r.start)} · ${r.durationMin} min · ${r.venue}`,
    fields: [{ name: 'subject', label: 'f.subject', required: true }, { name: 'code', label: 'f.code', required: true }, { name: 'course', label: 'f.course', type: 'select', options: opts(COURSES) }, { name: 'semester', label: 'f.semester', type: 'select', options: opts(['1', '2', '3', '4', '5', '6']) }, { name: 'start', label: 'f.start', type: 'datetime-local', required: true }, { name: 'durationMin', label: 'f.duration', type: 'number', required: true, attrs: 'min="15" max="360" step="5"' }, { name: 'venue', label: 'f.venue', required: true }],
    rules: { subject: ['required'], code: ['required'], start: ['required'], durationMin: ['required', 'int', ['gte', 15], ['lte', 360]], venue: ['required'] },
    build: (d, o) => ({ ...(o || { id: uid('ex') }), subject: d.subject.trim(), code: d.code.trim().toUpperCase(), course: d.course, semester: Number(d.semester), start: parseTs(d.start), durationMin: Number(d.durationMin), venue: d.venue.trim() }),
    toForm: (r) => ({ ...r, start: toLocal(r.start) }) },
  calendar: { store: 'calendar', icon: 'calendar', sort: by((r) => r.date), title: (r) => r.title, sub: (r) => `${t('ctype.' + r.type)} · ${fmtDate(r.date)}${r.endDate ? ' – ' + fmtDate(r.endDate) : ''}`,
    fields: [{ name: 'title', label: 'f.title', required: true }, sel('type', 'f.type', CAL_TYPES, 'ctype.'), { name: 'date', label: 'f.date', type: 'date', required: true }, { name: 'endDate', label: 'f.endDate', type: 'date' }, { name: 'desc', label: 'f.description', type: 'textarea', rows: 3 }],
    rules: { title: ['required'], date: ['required'] },
    check: (d) => (d.endDate && parseTs(d.endDate) < parseTs(d.date) ? { endDate: t('v.endAfter') } : {}),
    build: (d, o) => ({ ...(o || { id: uid('cal') }), title: d.title.trim(), type: d.type, date: parseTs(d.date + 'T00:00'), endDate: d.endDate ? parseTs(d.endDate + 'T00:00') : null, desc: (d.desc || '').trim() }),
    toForm: (r) => ({ ...r, date: toDate(r.date), endDate: toDate(r.endDate) }) },
  facilities: { store: 'facilities', icon: 'building', sort: by((r) => r.name), title: (r) => r.name, sub: (r) => `${t('fcat.' + r.category)} · ${t('fs.' + r.status)} · ${r.hours}`,
    fields: [{ name: 'name', label: 'f.name', required: true }, sel('category', 'f.category', FAC_CATS, 'fcat.'), sel('status', 'f.status', FAC_STATUS, 'fs.'), { name: 'location', label: 'f.location', required: true }, { name: 'hours', label: 'f.hours', required: true }, { name: 'desc', label: 'f.description', type: 'textarea', rows: 3 }],
    rules: { name: ['required'], location: ['required'], hours: ['required'] },
    build: (d, o) => ({ ...(o || { id: uid('fc') }), name: d.name.trim(), category: d.category, status: d.status, location: d.location.trim(), hours: d.hours.trim(), desc: (d.desc || '').trim() }) },
  contacts: { store: 'contacts', icon: 'phone', sort: by((r) => r.group + r.name), title: (r) => r.name, sub: (r) => `${t('cgrp.' + r.group)} · ${r.phone} · ${r.email}`,
    fields: [{ name: 'name', label: 'f.name', required: true }, sel('group', 'f.group', CONTACT_GROUPS, 'cgrp.'), { name: 'phone', label: 'f.phone', required: true }, { name: 'email', label: 'f.email', type: 'email', required: true }, { name: 'office', label: 'f.office' }, { name: 'hours', label: 'f.hours' }],
    rules: { name: ['required'], phone: ['required', 'phone'], email: ['required', 'email'] },
    build: (d, o) => ({ ...(o || { id: uid('ct') }), name: d.name.trim(), group: d.group, phone: d.phone.trim(), email: d.email.trim(), office: (d.office || '').trim(), hours: (d.hours || '').trim() }) }
};
export const ENT_KEYS = Object.keys(ENT);

export async function campusPage({ args }) {
  const key = ENT[args[0]] ? args[0] : 'news'; const cfg = ENT[key];
  const s = vs('ac_' + key, { q: '' });
  const rows = (await db.all(cfg.store)).filter((r) => (!cfg.filter || cfg.filter(r)) && matches(s.q, cfg.title(r), cfg.sub(r))).sort(cfg.sort);
  return html`${pageHeader({ title: t('nav.campusMgmt'), sub: t('admin.campusSub'), actions: html`<button class="btn btn-primary" data-act="entForm" data-e=${key}>${icon('plus', 'sm')} ${t('common.add')}</button>` })}
    ${tabs(ENT_KEYS.map((k) => ({ key: k, href: href('admin', 'campus', k), label: t('admin.ent.' + k), icon: ENT[k].icon })), key)}
    <div class="toolbar">${searchBox('ac_' + key, 'q', s.q, t('common.search'))}<span class="muted small">${t('admin.records', { n: rows.length })}</span></div>
    ${rows.length ? html`<div class="stack stagger">${rows.map((r) => html`<div class="card card-pad"><div class="row between" style="flex-wrap:nowrap;align-items:flex-start"><div style="min-width:0"><b>${cfg.title(r)}</b> ${demoTag(r)}<div class="muted small">${cfg.sub(r)}</div></div><div class="row" style="gap:6px;flex:none"><button class="btn btn-ghost btn-sm" data-act="entForm" data-e=${key} data-id=${r.id} aria-label=${t('common.edit')}>${icon('edit', 'sm')} <span class="hide-m">${t('common.edit')}</span></button><button class="btn btn-ghost btn-sm" style="color:var(--danger)" data-act="entDel" data-e=${key} data-id=${r.id} aria-label=${t('common.delete')}>${icon('trash', 'sm')}</button></div></div></div>`)}</div>` : emptyState({ icon: cfg.icon, title: t('empty.title'), body: t('admin.noRecords'), action: html`<button class="btn btn-primary" data-act="entForm" data-e=${key}>${t('common.add')}</button>` })}`;
}

act({
  entForm: async (el) => {
    const cfg = ENT[el.dataset.e]; const rec = el.dataset.id ? await db.get(cfg.store, el.dataset.id) : null; const v = rec ? (cfg.toForm ? cfg.toForm(rec) : rec) : {};
    openModal({ title: `${rec ? t('common.edit') : t('common.add')} — ${t('admin.ent.' + el.dataset.e)}`, size: 'lg', body: html`<form data-form="entSave" data-e=${el.dataset.e} data-id=${rec?.id || ''} novalidate>${cfg.fields.map((f) => field({ ...f, label: t(f.label.includes('.') && f.label.startsWith('f.') ? f.label : f.label), value: v[f.name] ?? (f.type === 'select' ? f.options[0]?.value : ''), options: f.options }))}
      ${cfg.notify && !rec ? toggle('notify', t('admin.notifyStudents'), true, t('admin.notifyHint')) : ''}<div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" type="button" data-act="closeModal">${t('common.cancel')}</button><button class="btn btn-primary" type="submit">${t('common.save')}</button></div></form>` });
  },
  entDel: async (el) => {
    const cfg = ENT[el.dataset.e]; if (!(await confirmDialog({ message: t('admin.delConfirm'), danger: true, confirmLabel: t('common.delete') }))) return;
    const rec = await db.get(cfg.store, el.dataset.id); await db.del(cfg.store, el.dataset.id);
    await logActivity({ action: `${el.dataset.e}.delete`, targetType: el.dataset.e, targetId: el.dataset.id, details: rec ? cfg.title(rec) : '', audit: true });
    toast(t('common.deleted'), 'success'); refresh();
  }
});
onForm({
  entSave: async (f) => {
    const key = f.dataset.e, cfg = ENT[key]; const d = formData(f);
    const labelled = Object.fromEntries(cfg.fields.map((x) => [x.name, d[x.name]]));
    const errs = { ...validate(d, cfg.rules) }; if (!Object.keys(errs).length && cfg.check) Object.assign(errs, cfg.check(d));
    if (!showErrors(f, errs)) return; void labelled;
    const old = f.dataset.id ? await db.get(cfg.store, f.dataset.id) : null; const rec = cfg.build(d, old);
    await db.put(cfg.store, rec);
    await logActivity({ action: `${key}.${old ? 'update' : 'create'}`, targetType: key, targetId: rec.id, details: cfg.title(rec), audit: true });
    if (cfg.notify && !old && d.notify) await notifyRole('student', { type: 'announcement', titleKey: 'n.ann.t', bodyKey: 'n.ann.b', params: { title: rec.title }, link: `/student/campus/announcements/${rec.id}`, priority: rec.priority === 'urgent' ? 'high' : 'normal' });
    closeModal(); toast(t(old ? 'common.saved' : 'admin.created'), 'success'); refresh();
  }
});
