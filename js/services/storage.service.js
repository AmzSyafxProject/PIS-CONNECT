// LocalStorage helpers + image storage (IndexedDB blobs) with validation and compression.
import { db } from './database.service.js';
import { IMG } from '../config.js';
import { validateImage } from '../utils/validation.js';
import { uid, fail } from '../utils/helpers.js';

export const ls = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  raw(k) { try { return localStorage.getItem(k); } catch { return null; } },
  setRaw(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } }
};

async function compress(file) {
  if (file.type === 'image/gif' && file.size < 600 * 1024) return file;
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) throw fail('v.imgCorrupt');
  const scale = Math.min(1, IMG.targetMaxPx / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', IMG.quality));
  bmp.close?.();
  return blob || file;
}

// Validates, compresses and stores an image; returns its id.
export async function saveImage(file) {
  const err = validateImage(file); if (err) { const e = new Error(err); e.raw = true; throw e; }
  const blob = await compress(file);
  const id = uid('img');
  await db.put('images', { id, blob, type: blob.type, size: blob.size, at: Date.now() });
  return id;
}
export const deleteImage = (id) => id ? db.del('images', id).catch(() => {}) : Promise.resolve();

const urlCache = new Map();
export async function imageUrl(id) {
  if (urlCache.has(id)) return urlCache.get(id);
  const rec = await db.get('images', id); if (!rec) return null;
  const u = URL.createObjectURL(rec.blob); urlCache.set(id, u); return u;
}
export const dropImageUrl = (id) => { const u = urlCache.get(id); if (u) { URL.revokeObjectURL(u); urlCache.delete(id); } };

// Fills <img data-img="id"> placeholders with object URLs after a render.
export async function hydrateImages(root = document) {
  const imgs = [...root.querySelectorAll('img[data-img]:not([data-done])')];
  await Promise.all(imgs.map(async (el) => {
    const u = await imageUrl(el.dataset.img);
    el.dataset.done = '1'; if (u) el.src = u; else el.alt = el.alt || '';
  }));
}
