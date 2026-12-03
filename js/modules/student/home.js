import { html } from '../../components/html.js';
import { icon } from '../../components/icons.js';
import { statCard, productVisual, stars, emptyState } from '../../components/ui.js';
import { t } from '../../i18n/index.js';
import { defineRoutes, href } from '../../router.js';
import { db } from '../../services/database.service.js';
import * as Notif from '../../services/notification.service.js';
import { todayClasses, readSet, myTimetable, timeToMin } from '../campus/campus.service.js';
import { catalogue } from '../market/market.service.js';
import { by } from '../../utils/helpers.js';
import { fmtDate, fmtShort, fmtTime, timeAgo, money } from '../../utils/formatting.js';

const greet = () => { const h = new Date().getHours(); return t(h < 12 ? 'home.morning' : h < 18 ? 'home.afternoon' : 'home.evening'); };

async function home({ user }) {
  const [classes, anns, events, complaints, cat, notifs, reads, facilities, exams] = await Promise.all([
    todayClasses(user), db.all('announcements'), db.all('events'), db.where('complaints', (c) => c.ownerId === user.id),
    catalogue(), Notif.mine(user.id), readSet(user.id), db.all('facilities'), db.where('exams', (e) => e.course === user.course && Number(e.semester) === Number(user.semester))
  ]);
  const now = new Date(); const nowMin = now.getHours() * 60 + now.getMinutes();
  const next = classes.find((c) => timeToMin(c.end) > nowMin);
  const latest = anns.sort(by((a) => a.at, -1)).slice(0, 3);
  const upcoming = events.filter((e) => e.end > Date.now()).sort(by((e) => e.start)).slice(0, 3);
  const open = complaints.filter((c) => ['received', 'review', 'progress'].includes(c.status)).length;
  const recs = cat.filter((p) => p.stock > 0 && p.sellerId !== user.id).sort(by((p) => p.rating * 10 + (p.sold || 0) / 20, -1)).slice(0, 4);
  const urgent = anns.filter((a) => a.priority === 'urgent').sort(by((a) => a.at, -1))[0];
  const nextExam = exams.filter((e) => e.start > Date.now()).sort(by((e) => e.start))[0];
  const down = facilities.filter((f) => f.status !== 'open');
  const unread = notifs.filter((n) => !n.read).length;
  const quick = [['campus/timetable', 'clock', 'campus', 'home.qTimetable'], ['aduan/new', 'aduan', 'aduan', 'home.qComplaint'], ['market', 'market', 'market', 'home.qMarket'], ['campus/events', 'calendar', 'indigo', 'home.qEvents']];
  return html`<div class="bento stagger">
    <section class="card hero card-pad s8" style="padding:26px"><div class="muted small">${fmtDate(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' })}</div>
      <h1 style="margin:6px 0 10px;font-size:clamp(1.5rem,1rem + 1.6vw,2.1rem)">${greet()}, ${user.name.split(' ')[0]} 👋</h1>
      <p class="muted" style="max-width:520px">${classes.length ? (next ? t('home.nextClass', { subject: next.subject, time: next.start, venue: next.venue }) : t('home.classesDone')) : t('home.noClass')}</p>
      <div class="row" style="margin-top:16px"><span class="badge dark" style="background:rgba(255,255,255,.14)">${icon('clock', 'sm')} ${t('home.classesToday', { n: classes.length })}</span><span class="badge dark" style="background:rgba(255,255,255,.14)">${icon('bell', 'sm')} ${t('home.unreadN', { n: unread })}</span></div></section>
    <section class="card card-pad s4"><div class="row" style="gap:14px"><span class="avatar md">${user.avatarId ? html`<img data-img=${user.avatarId} alt="">` : user.name.split(' ').slice(0, 2).map((w) => w[0]).join('')}</span><div class="grow"><h3 class="truncate">${user.name}</h3><div class="muted small">${user.studentId}</div></div><a class="btn-icon sm" href=${href('student', 'profile')} aria-label=${t('nav.profile')}>${icon('edit', 'sm')}</a></div>
      <hr class="divider"><div class="stack" style="gap:6px"><div class="small"><span class="muted">${t('f.course')}</span><br><b>${user.course}</b></div><div class="small"><span class="muted">${t('f.semester')}</span> · <b>${user.semester}</b></div></div></section>

    <section class="s12 grid-4">${quick.map(([to, ic, tone, key]) => html`<a class="quick" href=${'#/student/' + to}><span class="ico ${tone}" style="background:var(--${tone === 'indigo' ? 'indigo' : tone}-soft);color:var(--${tone === 'indigo' ? 'primary' : tone})">${icon(ic)}</span>${t(key)}</a>`)}</section>

    <section class="card card-pad s4 tint-campus"><div class="card-head"><h2>${icon('clock')} ${t('home.today')}</h2><a class="small strong" href=${href('student', 'campus', 'timetable')}>${t('common.viewAll')}</a></div>
      ${classes.length ? html`<div class="stack" style="gap:8px">${classes.map((c) => html`<div class="tt-slot ${c.scope === 'personal' ? 'personal' : ''}"><b>${c.subject}</b><span class="muted">${c.start}–${c.end} · ${c.venue || '—'}</span></div>`)}</div>` : emptyState({ icon: 'calendar', title: t('home.noClass'), body: '' })}</section>
    <section class="card card-pad s4"><div class="card-head"><h2>${icon('megaphone')} ${t('home.latestAnn')}</h2><a class="small strong" href=${href('student', 'campus', 'announcements')}>${t('common.viewAll')}</a></div>
      ${latest.map((a) => html`<a class="list-row ${reads.has(a.id) ? '' : 'unread'}" href=${href('student', 'campus', 'announcements', a.id)}>${reads.has(a.id) ? '' : html`<span class="unread-dot" aria-label=${t('common.unread')}></span>`}<div class="grow"><div class="title clamp-2">${a.title}</div><div class="muted xs">${t('acat.' + a.category)} · ${timeAgo(a.at)}</div></div></a>`)}</section>
    <section class="card card-pad s4"><div class="card-head"><h2>${icon('calendar')} ${t('home.upcomingEvents')}</h2><a class="small strong" href=${href('student', 'campus', 'events')}>${t('common.viewAll')}</a></div>
      ${upcoming.length ? upcoming.map((e) => html`<a class="list-row" href=${href('student', 'campus', 'events', e.id)}><div class="date-chip"><b>${new Date(e.start).getDate()}</b><span>${fmtDate(e.start, { month: 'short' })}</span></div><div class="grow"><div class="title strong clamp-2">${e.title}</div><div class="muted xs">${fmtTime(e.start)} · ${e.venue}</div></div></a>`) : emptyState({ icon: 'calendar', title: t('empty.title'), body: '' })}</section>

    <section class="card card-pad s4 tint-aduan"><div class="card-head"><h2>${icon('flag')} ${t('home.myComplaints')}</h2><a class="small strong" href=${href('student', 'aduan', 'mine')}>${t('common.viewAll')}</a></div>
      <div class="row" style="gap:20px;margin-bottom:12px"><div><div class="num" style="font-size:2rem" data-count=${open}>0</div><div class="muted xs">${t('home.openN')}</div></div><div><div class="num" style="font-size:2rem" data-count=${complaints.filter((c) => c.status === 'resolved').length}>0</div><div class="muted xs">${t('st.resolved')}</div></div></div>
      ${complaints.sort(by((c) => c.updatedAt, -1)).slice(0, 2).map((c) => html`<a class="list-row" href=${href('student', 'aduan', 'view', c.id)}><div class="grow"><div class="title strong clamp-2">${c.title}</div><div class="muted xs">${c.id}</div></div><span class="badge aduan">${t('st.' + c.status)}</span></a>`)}
      <a class="btn btn-aduan btn-block btn-sm" style="margin-top:12px" href=${href('student', 'aduan', 'new')}>${icon('plus', 'sm')} ${t('aduan.new')}</a></section>
    <section class="card card-pad s8 tint-market"><div class="card-head"><h2>${icon('market')} ${t('home.recommended')}</h2><a class="small strong" href=${href('student', 'market')}>${t('home.explore')}</a></div>
      <div class="grid-products" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${recs.map((p) => html`<a class="card pcard hover" href=${href('student', 'market', 'product', p.id)}>${productVisual(p)}<div class="pbody"><div class="pname clamp-2">${p.name}</div>${stars(p.rating)}<div class="price ${p.onPromo ? 'promo' : ''}">${money(p.unit)}${p.onPromo ? html`<s>${money(p.price)}</s>` : ''}</div></div></a>`)}</div></section>

    <section class="card card-pad s6"><div class="card-head"><h2>${icon('bell')} ${t('home.notifs')}</h2><a class="small strong" href=${href('student', 'notifications')}>${t('common.viewAll')}</a></div>
      ${notifs.length ? notifs.slice(0, 3).map((n) => html`<a class="list-row ${n.read ? '' : 'unread'}" href=${n.link ? '#' + n.link : href('student', 'notifications')}><span class="ico ${n.type === 'complaint' ? 'aduan' : n.type === 'order' ? 'market' : 'indigo'}">${icon(n.type === 'complaint' ? 'flag' : n.type === 'order' ? 'package' : 'bell', 'sm')}</span><div class="grow"><div class="title clamp-2">${t(n.titleKey, n.params)}</div><div class="muted xs clamp-2">${t(n.bodyKey, n.params)} · ${timeAgo(n.at)}</div></div></a>`) : emptyState({ icon: 'bell', title: t('notif.none'), body: '' })}</section>
    <section class="card card-pad s6"><div class="card-head"><h2>${icon('info')} ${t('home.important')}</h2></div><div class="stack">
      ${urgent ? html`<a class="banner danger" href=${href('student', 'campus', 'announcements', urgent.id)}>${icon('alert', 'sm')}<div><b>${urgent.title}</b><div class="xs">${timeAgo(urgent.at)}</div></div></a>` : ''}
      ${nextExam ? html`<a class="banner info" href=${href('student', 'campus', 'exams')}>${icon('exam', 'sm')}<div><b>${t('home.nextExam')}: ${nextExam.subject}</b><div class="xs">${fmtDate(nextExam.start)} · ${fmtTime(nextExam.start)} · ${nextExam.venue}</div></div></a>` : ''}
      ${down.length ? html`<a class="banner" href=${href('student', 'campus', 'facilities')}>${icon('building', 'sm')}<div><b>${t('home.facilityNotice', { n: down.length })}</b><div class="xs">${down.map((f) => f.name).join(', ')}</div></div></a>` : ''}
      <a class="list-row" href=${href('student', 'campus', 'contacts')} style="padding:6px 0">${icon('phone', 'sm')}<div class="grow small"><b>${t('home.emergency')}</b> · ${t('home.emergencyBody')}</div></a></div></section>
  </div>`;
}
defineRoutes('student', { home });
void statCard; void fmtShort; void myTimetable; void by;
