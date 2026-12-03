// Aduan (facility complaint) business logic shared by Student and Admin views.
import { db, atomic, bumpCounter } from '../../services/database.service.js';
import { saveImage } from '../../services/storage.service.js';
import { notify, notifyRole } from '../../services/notification.service.js';
import { logActivity } from '../../services/analytics.service.js';
import { COMPLAINT_STATUS, PRIORITIES, COMPLAINT_CATS } from '../../utils/constants.js';
import { fail, uid } from '../../utils/helpers.js';
import { getSettings } from '../../services/database.service.js';

const HIGH = /(fire|spark|electric|shock|leak|flood|danger|unsafe|dark|crack|broken glass|injur|smell|gas)/i;
export function suggestPriority(title = '', desc = '', cat = 'others') {
  const text = `${title} ${desc}`;
  if (/(fire|spark|shock|gas|injur)/i.test(text)) return 'urgent';
  if (HIGH.test(text) || ['electricity'].includes(cat)) return 'high';
  if (/(slow|empty|dirty|noisy|stain)/i.test(text)) return 'low';
  return 'medium';
}

export async function createComplaint(user, f) {
  const settings = await getSettings();
  if (f.anonymous && !settings.allowAnonymous) throw fail('aduan.anonOff');
  if (!COMPLAINT_CATS.includes(f.category)) throw fail('v.required');
  const recent = await db.find('complaints', (c) => c.ownerId === user.id && c.title.trim().toLowerCase() === f.title.trim().toLowerCase() && Date.now() - c.createdAt < 10 * 60000);
  if (recent) throw fail('aduan.dup', { id: recent.id });
  const imageId = f.file && f.file.size ? await saveImage(f.file) : null;
  const c = await atomic(async () => {
    const n = await bumpCounter('complaint');
    const id = `ADU-${new Date().getFullYear()}-${String(n).padStart(4, '0')}`;
    const rec = { id, title: f.title.trim(), description: f.description.trim(), category: f.category, location: f.location.trim(), priority: PRIORITIES.includes(f.priority) ? f.priority : 'medium', anonymous: !!f.anonymous, ownerId: user.id, imageId, status: 'received', supporters: [], adminPriority: null, createdAt: Date.now(), updatedAt: Date.now(), timeline: [{ status: 'received', at: Date.now(), by: 'System', note: '', kind: 'status' }] };
    await db.put('complaints', rec); return rec;
  });
  await logActivity({ action: 'complaint.create', targetType: 'complaint', targetId: c.id, details: `${c.category} · ${c.anonymous ? 'anonymous' : 'named'}` });
  await notifyRole('admin', { type: 'complaint', titleKey: 'n.cmp.new.t', bodyKey: 'n.cmp.new.b', params: { id: c.id, title: c.title }, link: `/admin/complaints/${c.id}`, priority: c.priority === 'urgent' ? 'high' : 'normal' });
  return c;
}

export async function setStatus(admin, id, status, note = '') {
  if (!COMPLAINT_STATUS.includes(status)) throw fail('err.generic');
  if (status === 'rejected' && !note.trim()) throw fail('aduan.rejectNote');
  const c = await db.get('complaints', id); if (!c) throw fail('err.notFound');
  if (c.status === status && !note.trim()) return c;
  c.status = status; c.updatedAt = Date.now();
  c.timeline.push({ status, at: Date.now(), by: admin.name, note: note.trim(), kind: 'status' });
  await db.put('complaints', c);
  await logActivity({ action: 'complaint.status', targetType: 'complaint', targetId: id, details: `Status → ${status}${note ? ` — ${note.slice(0, 80)}` : ''}`, audit: true });
  const base = { type: 'complaint', titleKey: 'n.cmp.t', bodyKey: `n.cmp.${status}`, params: { id, title: c.title }, link: `/student/aduan/view/${id}`, priority: status === 'resolved' ? 'high' : 'normal' };
  await notify(c.ownerId, base);
  if (status === 'resolved') for (const s of c.supporters) if (s !== c.ownerId) await notify(s, base);
  return c;
}
export async function addNote(admin, id, note) {
  if (!note.trim()) throw fail('v.required');
  const c = await db.get('complaints', id); c.updatedAt = Date.now();
  c.timeline.push({ status: c.status, at: Date.now(), by: admin.name, note: note.trim(), kind: 'note' });
  await db.put('complaints', c);
  await logActivity({ action: 'complaint.note', targetType: 'complaint', targetId: id, details: note.slice(0, 80), audit: true });
  await notify(c.ownerId, { type: 'complaint', titleKey: 'n.cmp.t', bodyKey: 'n.cmp.note', params: { id, title: c.title }, link: `/student/aduan/view/${id}` });
}
export async function setPriority(admin, id, p) {
  if (!PRIORITIES.includes(p)) return;
  const c = await db.get('complaints', id); c.adminPriority = p; c.updatedAt = Date.now(); await db.put('complaints', c);
  await logActivity({ action: 'complaint.priority', targetType: 'complaint', targetId: id, details: `Priority → ${p}`, audit: true });
}
export async function toggleMeToo(user, id) {
  const c = await db.get('complaints', id); if (!c) throw fail('err.notFound');
  if (c.ownerId === user.id) throw fail('aduan.ownMeToo');
  const i = c.supporters.indexOf(user.id); if (i >= 0) c.supporters.splice(i, 1); else c.supporters.push(user.id);
  await db.put('complaints', c); return i < 0;
}
export async function addComment(user, id, text) {
  if (!text.trim()) throw fail('v.required');
  if (text.length > 400) throw fail('v.max', { n: 400 });
  await db.put('comments', { id: uid('cm'), complaintId: id, userId: user.id, text: text.trim(), at: Date.now() });
}
export const effectivePriority = (c) => c.adminPriority || c.priority;
// Public-facing reporter label: anonymous reports hide identity (internal ownerId is kept for admin/owner use only).
export const reporterLabel = (c, viewer, usersById, t) => {
  if (c.anonymous) return viewer?.role === 'admin' ? `${t('aduan.anonymous')} · ${usersById[c.ownerId]?.name || '?'}` : (viewer?.id === c.ownerId ? `${t('aduan.anonymous')} (${t('common.you')})` : t('aduan.anonymous'));
  return usersById[c.ownerId]?.name || '?';
};
