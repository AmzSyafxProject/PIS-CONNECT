// Frontend-only authentication. DEMO ONLY: not production-grade security; no real credentials are stored.
import { db, getSettings, atomic } from './database.service.js';
import { ls } from './storage.service.js';
import { notifyRole, notify } from './notification.service.js';
import { logActivity } from './analytics.service.js';
import { hashPassword } from '../utils/crypto.js';
import { LS, DEMO_ACCOUNTS, SESSION } from '../config.js';
import { state, setState, bus } from '../state.js';
import { fail, uid } from '../utils/helpers.js';

const LOCK_AFTER = 3, LOCK_MS = 30 * 1000;
let lastTouch = 0;

export async function restoreSession() {
  const s = ls.get(LS.session); if (!s) return null;
  const settings = await getSettings();
  if (Date.now() - s.last > settings.sessionTimeoutMin * 60000) { ls.del(LS.session); return null; }
  const u = await db.get('users', s.userId);
  if (!u || u.status !== 'active') { ls.del(LS.session); return null; }
  setState({ user: u, settings }); return u;
}
export function touch() { const now = Date.now(); if (now - lastTouch < 5000) return; lastTouch = now; const s = ls.get(LS.session); if (s) { s.last = now; ls.set(LS.session, s); } }
export const sessionIdleMs = () => { const s = ls.get(LS.session); return s ? Date.now() - s.last : 0; };
export async function refreshUser() { if (!state.user) return null; const u = await db.get('users', state.user.id); if (u) setState({ user: u }); return u; }

async function startSession(u) {
  ls.set(LS.session, { userId: u.id, role: u.role, started: Date.now(), last: Date.now() });
  setState({ user: u, settings: await getSettings() });
  await logActivity({ action: 'auth.login', targetType: 'user', targetId: u.id, details: 'Signed in', actor: u });
}

export async function login(email, password) {
  const lock = ls.get(LS.lock, { count: 0, until: 0 });
  if (lock.until > Date.now()) throw fail('auth.locked', { s: Math.ceil((lock.until - Date.now()) / 1000) });
  const em = String(email).trim().toLowerCase();
  const u = await db.find('users', (x) => x.email.toLowerCase() === em && x.status !== 'deleted');
  const ok = u && u.pass === await hashPassword(password, u.id);
  if (!ok) {
    lock.count = (lock.count || 0) + 1;
    if (lock.count >= LOCK_AFTER) {
      lock.until = Date.now() + LOCK_MS; lock.count = 0; ls.set(LS.lock, lock);
      await raiseSecurityAlert(`Repeated failed sign-ins for "${em.slice(0, 40)}" (simulated lock-out, 30s)`);
      throw fail('auth.locked', { s: LOCK_MS / 1000 });
    }
    ls.set(LS.lock, lock); throw fail('auth.invalid');
  }
  if (u.status === 'suspended') throw fail('auth.suspended');
  ls.del(LS.lock); await startSession(u); return u;
}
export async function demoLogin(role) {
  const d = DEMO_ACCOUNTS[role]; const u = await db.get('users', d.id);
  if (!u) throw fail('auth.demoMissing'); ls.del(LS.lock); await startSession(u); return u;
}
export async function logout(reason = 'manual') {
  if (state.user) await logActivity({ action: 'auth.logout', targetType: 'user', targetId: state.user.id, details: reason === 'timeout' ? 'Session timed out' : 'Signed out' });
  ls.del(LS.session); setState({ user: null, unread: 0, cart: 0 });
}

export async function register(data) {
  const settings = await getSettings(); if (!settings.allowRegistration) throw fail('auth.regClosed');
  return atomic(async () => {
    const email = data.email.trim().toLowerCase();
    if (await db.find('users', (u) => u.email.toLowerCase() === email && u.status !== 'deleted')) throw fail('auth.emailTaken');
    if (data.role === 'student' && await db.find('users', (u) => u.studentId && u.studentId.toLowerCase() === data.studentId.trim().toLowerCase())) throw fail('auth.idTaken');
    const id = uid('u');
    const u = { id, role: data.role, name: data.name.trim(), email, phone: data.phone || '', status: 'active', verified: false, createdAt: Date.now(), pass: await hashPassword(data.password, id), prefs: { notif: {}, privacy: { showPhone: false, anonDefault: false } } };
    if (data.role === 'student') Object.assign(u, { studentId: data.studentId.trim().toUpperCase(), course: data.course, semester: Number(data.semester) });
    else Object.assign(u, { verification: 'pending', submittedAt: Date.now(), store: { name: data.storeName.trim(), description: '', category: data.bizCategory || 'others', contact: data.phone || '', pickup: '', open: true } });
    await db.put('users', u);
    await startSession(u);
    if (u.role === 'seller') await notifyRole('admin', { type: 'seller', titleKey: 'n.sel.new.t', bodyKey: 'n.sel.new.b', params: { store: u.store.name }, link: '/admin/sellers', priority: 'high' });
    await notify(u.id, { type: 'system', titleKey: 'n.sys.welcome.t', bodyKey: 'n.sys.welcome.b', link: `/${u.role}/${u.role === 'student' ? 'home' : 'dashboard'}` });
    return u;
  });
}

export async function changePassword(userId, current, next) {
  const u = await db.get('users', userId);
  if (u.pass !== await hashPassword(current, u.id)) throw fail('auth.wrongCurrent');
  u.pass = await hashPassword(next, u.id); await db.put('users', u);
  await logActivity({ action: 'auth.password', targetType: 'user', targetId: u.id, details: 'Password changed (simulation)', audit: true });
}
// Forgot-password simulation: the "email" is shown on screen as a demo code.
export async function requestReset(email) {
  const u = await db.find('users', (x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.status !== 'deleted');
  if (!u) throw fail('auth.noAccount');
  const code = String(Math.floor(100000 + Math.random() * 900000));
  ls.set('pis.reset', { userId: u.id, code, exp: Date.now() + 10 * 60000 }); return code;
}
export async function completeReset(code, next) {
  const r = ls.get('pis.reset'); if (!r || r.exp < Date.now() || r.code !== String(code).trim()) throw fail('auth.badCode');
  const u = await db.get('users', r.userId); u.pass = await hashPassword(next, u.id); await db.put('users', u); ls.del('pis.reset'); ls.del(LS.lock);
  await logActivity({ action: 'auth.reset', targetType: 'user', targetId: u.id, details: 'Password reset (simulation)', audit: true, actor: u });
}
export async function updateProfile(userId, patch) {
  const u = await db.get('users', userId); Object.assign(u, patch); await db.put('users', u);
  if (state.user?.id === userId) setState({ user: u });
  await logActivity({ action: 'profile.update', targetType: 'user', targetId: userId, details: 'Profile updated' });
  return u;
}
export async function deleteAccount(userId) {
  const u = await db.get('users', userId);
  Object.assign(u, { status: 'deleted', name: 'Deleted user', email: `deleted-${u.id}@pis.invalid`, phone: '', avatarId: null, pass: '' });
  await db.put('users', u); await logActivity({ action: 'account.delete', targetType: 'user', targetId: userId, details: 'Account deleted (simulation)', audit: true });
  ls.del(LS.session); setState({ user: null });
}
export async function raiseSecurityAlert(detail) {
  await logActivity({ action: 'security.alert', targetType: 'system', details: detail, audit: true, actor: { id: 'system', name: 'Security Monitor', role: 'system' } });
  await notifyRole('admin', { type: 'security', titleKey: 'n.sec.t', bodyKey: 'n.sec.b', params: { detail }, link: '/admin/logs', priority: 'high' });
}
export const timeoutWarnMs = SESSION.warnBeforeMs;
export const onSessionChange = (fn) => bus.on('session', fn);
