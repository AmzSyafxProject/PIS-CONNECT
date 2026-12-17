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

// Decode with the browser before saving; retain EXIF orientation and original proportions.
async function decodePhoto(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, dispose: () => bitmap.close() };
    } catch { /* Fall back to the browser's image decoder (including supported phone formats). */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, dispose: () => URL.revokeObjectURL(url) };
  } catch { URL.revokeObjectURL(url); throw fail('v.imgCorrupt'); }
}
async function compress(file) {
  const photo = await decodePhoto(file);
  try {
    if (!photo.width || !photo.height) throw fail('v.imgCorrupt');
    // Preserve small animated GIFs; larger uploads are optimised for storage.
    if (file.type === 'image/gif' && file.size <= 2 * 1024 * 1024 &&
        Math.max(photo.width, photo.height) <= IMG.targetMaxPx) return file;
    const scale = Math.min(1, IMG.targetMaxPx / Math.max(photo.width, photo.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(photo.width * scale));
    c.height = Math.max(1, Math.round(photo.height * scale));
    const ctx = c.getContext('2d');
    if (!ctx) throw fail('v.imgCorrupt');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(photo.source, 0, 0, c.width, c.height);
    // WebP keeps transparency for PNG/logos and avoids stretching landscape/portrait photos.
    const type = /^image\/jpe?g$/i.test(file.type) ? 'image/jpeg' : 'image/webp';
    const blob = await new Promise((resolve) => c.toBlob(resolve, type, IMG.quality));
    if (!blob) throw fail('v.imgCorrupt');
    return blob;
  } finally { photo.dispose(); }
}

// Validates, compresses and stores an image; returns its id.
export async function saveImage(file) {
  const err = validateImage(file); if (err) { const e = new Error(err); e.raw = true; throw e; }
  const blob = await compress(file);
  const id = uid('img');
  await db.put('images', { id, blob, type: blob.type, size: blob.size, at: Date.now() });
  return id;
}
export const deleteImage = (id) => { if (!id) return Promise.resolve(); dropImageUrl(id); return db.del('images', id).catch(() => {}); };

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
