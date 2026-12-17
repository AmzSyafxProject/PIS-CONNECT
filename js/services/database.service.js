// Centralised IndexedDB service: CRUD, queries, seeding, versioning, backup/restore.
import { DB, STORES, DEFAULT_SETTINGS } from '../config.js';
import { bus } from '../state.js';
import { buildSeed } from './seed.js';
import { blobToDataURL, dataURLToBlob } from '../utils/helpers.js';

let dbp = null;
let lock = Promise.resolve();

export function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('err.noIndexedDB'));
    const req = indexedDB.open(DB.name, DB.version);
    req.onupgradeneeded = () => {
      const d = req.result;
      STORES.forEach((s) => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' }); });
    };
    req.onsuccess = () => { const d = req.result; d.onversionchange = () => d.close(); resolve(d); };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('err.dbBlocked'));
  });
  return dbp;
}

const wrapErr = (e) => {
  if (e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || ''))) { const x = new Error('err.quota'); x.i18n = true; return x; }
  return e || new Error('err.generic');
};

async function tx(store, mode, fn) {
  const d = await open();
  return new Promise((resolve, reject) => {
    let t, out;
    try { t = d.transaction(store, mode); out = fn(t.objectStore(store)); } catch (e) { reject(wrapErr(e)); return; }
    t.oncomplete = () => resolve(out instanceof IDBRequest ? out.result : out);
    t.onerror = () => reject(wrapErr(t.error));
    t.onabort = () => reject(wrapErr(t.error));
  });
}
const changed = (store) => bus.emit('db', { store });

export const db = {
  get: (s, id) => tx(s, 'readonly', (os) => os.get(id)),
  all: (s) => tx(s, 'readonly', (os) => os.getAll()),
  count: (s) => tx(s, 'readonly', (os) => os.count()),
  async put(s, obj) { await tx(s, 'readwrite', (os) => os.put(obj)); changed(s); return obj; },
  async putMany(s, arr, silent = false) { if (!arr.length) return; await tx(s, 'readwrite', (os) => { arr.forEach((o) => os.put(o)); }); if (!silent) changed(s); },
  async del(s, id) { await tx(s, 'readwrite', (os) => os.delete(id)); changed(s); },
  async clear(s) { await tx(s, 'readwrite', (os) => os.clear()); },
  async where(s, pred) { return (await db.all(s)).filter(pred); },
  async find(s, pred) { return (await db.all(s)).find(pred); },
  async update(s, id, patch) { const o = await db.get(s, id); if (!o) throw new Error('err.notFound'); const n = typeof patch === 'function' ? patch(o) || o : Object.assign(o, patch); return db.put(s, n); }
};

// Serialise critical sections (stock updates, counters) so concurrent actions cannot interleave.
export function atomic(fn) { const run = lock.then(() => fn()); lock = run.catch(() => {}); return run; }

// bumpCounter must only be called inside atomic(); nextNumber wraps it for standalone use.
export async function bumpCounter(kind) {
  const c = (await db.get('meta', 'counters')) || { id: 'counters' };
  c[kind] = (c[kind] || 0) + 1; await db.put('meta', c); return c[kind];
}
export const nextNumber = (kind) => atomic(() => bumpCounter(kind));

const LEGACY_DEMO_NAMES = {
  "Aiman Hakim": "Amzar Syafiq",
  "Pn. Rohana Ismail": "Syah Kedah",
  "Nurul Aisyah": "Syah Kedah",
  "Daniel Lee": "Syah Kedah",
  "Farah Nabilah": "Syah Kedah",
  "Mira Salleh": "Syah Kedah",
  "Hazim Rahman": "Syah Kedah",
  "Siti Batrisyia": "Syah Kedah",
  "Amirul Hafiz": "Syah Kedah"
};
const LEGACY_LECTURERS = new Set(["Pn. Aishah Karim","En. Faizal Noor","Cik Hanis Yusof","Dr. Rahim Osman","En. Zulkifli Ahmad","En. Nazri Daud","Pn. Salmah Jamil","En. Kamal Idris","Dr. Lina Hashim"]);
const renamed = (name) => Object.hasOwn(LEGACY_DEMO_NAMES, name) ? LEGACY_DEMO_NAMES[name] : name;
const MIGRATIONS = [{ to: 2, run: async () => {
  // Only known sample records and original names are renamed. Never reset browser data.
  for (const u of await db.all('users')) {
    if (u.demo && u.name !== renamed(u.name)) await db.put('users', { ...u, name: renamed(u.name) });
  }
  for (const slot of await db.all('timetables')) {
    if (slot.demo && slot.scope === 'course' && LEGACY_LECTURERS.has(slot.lecturer)) await db.put('timetables', { ...slot, lecturer: 'Nobita' });
  }
  for (const n of await db.all('notifications')) {
    if (n.demo && n.params?.name && n.params.name !== renamed(n.params.name)) await db.put('notifications', { ...n, params: { ...n.params, name: renamed(n.params.name) } });
  }
  for (const c of await db.all('complaints')) {
    if (c.demo && c.timeline?.some(e => e.by !== renamed(e.by))) await db.put('complaints', { ...c, timeline: c.timeline.map(e => ({ ...e, by: renamed(e.by) })) });
  }
  for (const l of await db.all('logs')) {
    if (l.demo && l.userName !== renamed(l.userName)) await db.put('logs', { ...l, userName: renamed(l.userName) });
  }
  for (const o of await db.all('orders')) {
    if (o.demo && o.studentName && o.studentName !== renamed(o.studentName)) await db.put('orders', { ...o, studentName: renamed(o.studentName) });
  }
}}];

export async function init() {
  await open();
  const schema = await db.get('meta', 'schema');
  if (!schema) { await seedAll(); return { seeded: true }; }
  if (schema.version < DB.schema) {
    for (const m of MIGRATIONS.filter((x) => x.to > schema.version)) await m.run();
    await db.put('meta', { id: 'schema', version: DB.schema, at: Date.now() });
  }
  if (!(await db.get('meta', 'settings'))) await db.put('meta', { ...DEFAULT_SETTINGS });
  return { seeded: false };
}

export async function seedAll() {
  const seed = await buildSeed();
  for (const [store, rows] of Object.entries(seed)) await db.putMany(store, rows, true);
  await db.putMany('meta', [
    { id: 'schema', version: DB.schema, at: Date.now() }, { ...DEFAULT_SETTINGS },
    { id: 'counters', complaint: 8, order: 5 }, { id: 'seeded', at: Date.now() }
  ], true);
  changed('*');
}

export async function resetDemo() {
  await atomic(async () => { for (const s of STORES) await db.clear(s); await seedAll(); });
}

export async function exportAll() {
  const out = { app: 'PIS Connect', schema: DB.schema, exportedAt: new Date().toISOString(), note: 'Demo backup. Contains salted-hash demo credentials only.', stores: {} };
  for (const s of STORES) {
    const rows = await db.all(s);
    if (s === 'images') out.stores[s] = await Promise.all(rows.map(async (r) => ({ id: r.id, type: r.type, size: r.size, dataUrl: await blobToDataURL(r.blob) })));
    else out.stores[s] = rows;
  }
  return out;
}

export function validateBackup(o) {
  if (!o || typeof o !== 'object' || o.app !== 'PIS Connect' || typeof o.stores !== 'object') return false;
  for (const [k, rows] of Object.entries(o.stores)) {
    if (!STORES.includes(k) || !Array.isArray(rows)) return false;
    if (!rows.every((r) => r && typeof r === 'object' && typeof r.id === 'string')) return false;
  }
  return Array.isArray(o.stores.users) && o.stores.users.length > 0;
}
export async function importAll(o) {
  if (!validateBackup(o)) throw new Error('err.badBackup');
  await atomic(async () => {
    for (const s of STORES) await db.clear(s);
    for (const [s, rows] of Object.entries(o.stores)) {
      if (s === 'images') { const conv = []; for (const r of rows) conv.push({ id: r.id, type: r.type, size: r.size, blob: await dataURLToBlob(r.dataUrl) }); await db.putMany(s, conv, true); }
      else await db.putMany(s, rows, true);
    }
    if (!(await db.get('meta', 'settings'))) await db.put('meta', { ...DEFAULT_SETTINGS });
    changed('*');
  });
}

export async function getSettings() { return { ...DEFAULT_SETTINGS, ...((await db.get('meta', 'settings')) || {}) }; }
