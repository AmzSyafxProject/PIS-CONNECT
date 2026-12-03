// Centralised notifications: in-app centre, toasts and simulated push (via bus + BroadcastChannel).
import { db } from './database.service.js';
import { bus } from '../state.js';
import { uid } from '../utils/helpers.js';

export async function notify(userId, { type, titleKey, bodyKey, params = {}, link = '', priority = 'normal' }) {
  const u = await db.get('users', userId);
  if (!u || u.status === 'deleted') return null;
  if (type !== 'security' && u.prefs?.notif?.[type] === false) return null; // honour preferences
  const n = { id: uid('n'), userId, type, titleKey, bodyKey, params, link, priority, read: false, at: Date.now() };
  await db.put('notifications', n);
  bus.emit('notify', n);
  return n;
}
export async function notifyRole(role, opts) {
  const users = await db.where('users', (u) => u.role === role && u.status === 'active');
  await Promise.all(users.map((u) => notify(u.id, opts)));
}
export const mine = async (userId) => (await db.where('notifications', (n) => n.userId === userId)).sort((a, b) => b.at - a.at);
export const unreadCount = async (userId) => (await db.where('notifications', (n) => n.userId === userId && !n.read)).length;
export async function markRead(id) { const n = await db.get('notifications', id); if (n && !n.read) { n.read = true; await db.put('notifications', n); } return n; }
export async function markAllRead(userId) {
  const list = await db.where('notifications', (n) => n.userId === userId && !n.read);
  list.forEach((n) => { n.read = true; }); await db.putMany('notifications', list);
}
