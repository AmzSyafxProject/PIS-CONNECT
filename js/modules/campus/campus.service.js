// Campus data helpers shared by Student and Admin modules.
import { db } from '../../services/database.service.js';
import { logActivity } from '../../services/analytics.service.js';
import { matches, isoDow, uid, by, dayStart } from '../../utils/helpers.js';
import { fail } from '../../utils/helpers.js';

export async function myTimetable(user) {
  const rows = await db.where('timetables', (r) => (r.scope === 'course' && r.course === user.course && Number(r.semester) === Number(user.semester)) || (r.scope === 'personal' && r.ownerId === user.id));
  return rows.sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
}
export const todayClasses = async (user) => (await myTimetable(user)).filter((r) => r.day === isoDow(Date.now()));
export const timeToMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
export const validTimes = (s, e) => /^\d{2}:\d{2}$/.test(s) && /^\d{2}:\d{2}$/.test(e) && timeToMin(e) > timeToMin(s);

export async function savePersonalSlot(user, d, id) {
  if (!validTimes(d.start, d.end)) throw fail('campus.badTime');
  const rec = id ? await db.get('timetables', id) : { id: uid('tt'), scope: 'personal', ownerId: user.id };
  if (!rec || rec.ownerId !== user.id) throw fail('err.denied');
  Object.assign(rec, { day: Number(d.day), start: d.start, end: d.end, subject: d.subject.trim(), code: (d.code || '').trim(), lecturer: (d.lecturer || '').trim(), venue: (d.venue || '').trim() });
  await db.put('timetables', rec);
}
export async function deletePersonalSlot(user, id) { const r = await db.get('timetables', id); if (r?.ownerId === user.id) await db.del('timetables', id); }

export const readSet = async (uid_) => new Set((await db.where('reads', (r) => r.userId === uid_)).map((r) => r.refId));
export const markRead = (uid_, refId) => db.put('reads', { id: `${uid_}:${refId}`, userId: uid_, refId });
export const bookmarkSet = async (uid_) => new Set((await db.where('bookmarks', (b) => b.userId === uid_)).map((b) => `${b.type}:${b.refId}`));
export async function toggleBookmark(uid_, type, refId) {
  const id = `${uid_}:${type}:${refId}`; const ex = await db.get('bookmarks', id);
  if (ex) { await db.del('bookmarks', id); return false; }
  await db.put('bookmarks', { id, userId: uid_, type, refId }); return true;
}
export async function registerEvent(user, ev) {
  const regs = await db.where('eventRegs', (r) => r.eventId === ev.id);
  if (ev.start < Date.now()) throw fail('campus.eventPast');
  if (ev.capacity && regs.length >= ev.capacity) throw fail('campus.eventFull');
  await db.put('eventRegs', { id: `${user.id}:${ev.id}`, userId: user.id, eventId: ev.id, at: Date.now() });
  await logActivity({ action: 'event.register', targetType: 'event', targetId: ev.id, details: ev.title });
}
export const unregisterEvent = (user, ev) => db.del('eventRegs', `${user.id}:${ev.id}`);

export async function campusSearch(q) {
  const [an, ev, nw, fc, ct] = await Promise.all(['announcements', 'events', 'news', 'facilities', 'contacts'].map((s) => db.all(s)));
  return {
    announcements: an.filter((x) => matches(q, x.title, x.body, x.category)).sort(by((x) => x.at, -1)),
    events: ev.filter((x) => matches(q, x.title, x.desc, x.venue)).sort(by((x) => x.start)),
    news: nw.filter((x) => matches(q, x.title, x.summary, x.body)).sort(by((x) => x.at, -1)),
    facilities: fc.filter((x) => matches(q, x.name, x.desc, x.location)),
    contacts: ct.filter((x) => matches(q, x.name, x.office, x.phone))
  };
}
export { dayStart };
