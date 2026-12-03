// Activity / audit logging and dashboard statistics (all computed from real database records).
import { db } from './database.service.js';
import { state } from '../state.js';
import { uid, dayStart, sum } from '../utils/helpers.js';
import { fmtShort } from '../utils/formatting.js';

export async function logActivity({ action, targetType = '', targetId = '', details = '', audit = false, actor }) {
  const u = actor || state.user || { id: 'system', name: 'System', role: 'system' };
  const rec = { id: uid('lg'), at: Date.now(), userId: u.id, userName: u.name, role: u.role, action, targetType, targetId, details, audit };
  try { await db.put('logs', rec); } catch (e) { console.warn('log failed', e); }
  return rec;
}

export const lastDays = (n) => Array.from({ length: n }, (_, i) => dayStart(Date.now() - (n - 1 - i) * 86400000));
export function seriesByDay(rows, n, getTs, getVal = () => 1) {
  return lastDays(n).map((d) => ({ label: fmtShort(d), value: Math.round(sum(rows.filter((r) => dayStart(getTs(r)) === d), getVal) * 100) / 100 }));
}

export async function platformStats() {
  const [users, complaints, products, orders] = await Promise.all([db.all('users'), db.all('complaints'), db.all('products'), db.all('orders')]);
  const live = orders.filter((o) => o.status !== 'cancelled');
  const demoCount = [...users, ...complaints, ...products, ...orders].filter((r) => r.demo).length;
  const total = users.length + complaints.length + products.length + orders.length;
  return {
    students: users.filter((u) => u.role === 'student' && u.status !== 'deleted').length,
    sellers: users.filter((u) => u.role === 'seller' && u.status !== 'deleted').length,
    complaints: complaints.length,
    pending: complaints.filter((c) => ['received', 'review', 'progress'].includes(c.status)).length,
    resolved: complaints.filter((c) => c.status === 'resolved').length,
    products: products.length, orders: orders.length,
    gmv: sum(live, (o) => o.total), demoCount, total,
    users, complaintsAll: complaints, productsAll: products, ordersAll: orders
  };
}
