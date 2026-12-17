import { t } from '../i18n/index.js';
import { IMG } from '../config.js';

// rules: { field: ['required', 'email', ['min', 3], ['gte', 0], ['match','password']] }
export function validate(data, rules) {
  const errors = {};
  for (const [field, list] of Object.entries(rules)) {
    const v = String(data[field] ?? '').trim();
    for (const r of list) {
      const [name, arg] = Array.isArray(r) ? r : [r];
      let bad = false, key = 'v.' + name, params = { n: arg };
      if (name === 'required') bad = v === '';
      else if (v === '') continue;
      else if (name === 'email') bad = !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
      else if (name === 'min') bad = v.length < arg;
      else if (name === 'max') bad = v.length > arg;
      else if (name === 'number') bad = !Number.isFinite(Number(v));
      else if (name === 'int') bad = !/^-?\d+$/.test(v);
      else if (name === 'gte') bad = Number(v) < arg;
      else if (name === 'lte') bad = Number(v) > arg;
      else if (name === 'phone') bad = !/^\+?[0-9\s-]{7,15}$/.test(v);
      else if (name === 'studentId') bad = !/^[0-9A-Za-z]{6,16}$/.test(v);
      else if (name === 'code') bad = !/^[A-Za-z0-9_-]{3,20}$/.test(v);
      else if (name === 'match') { bad = v !== String(data[arg] ?? '').trim(); params = {}; }
      else if (name === 'future') bad = !(new Date(v).getTime() > Date.now());
      if (bad) { errors[field] = t(key, params); break; }
    }
  }
  return errors;
}
export function showErrors(form, errors) {
  form.querySelectorAll('[data-err]').forEach((el) => { el.textContent = ''; });
  form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
  let first = null;
  for (const [k, msg] of Object.entries(errors)) {
    const slot = form.querySelector(`[data-err="${k}"]`); if (slot) slot.textContent = msg;
    const inp = form.elements[k]; if (inp) { (inp.length && !inp.tagName ? inp[0] : inp).setAttribute?.('aria-invalid', 'true'); first ||= inp.length && !inp.tagName ? inp[0] : inp; }
  }
  first?.focus?.();
  return Object.keys(errors).length === 0;
}
export const formData = (form) => {
  const o = {}; const fd = new FormData(form);
  for (const [k, v] of fd.entries()) { if (v instanceof File) continue; if (k in o) o[k] = [].concat(o[k], v); else o[k] = v; }
  form.querySelectorAll('input[type=checkbox]').forEach((c) => { if (c.name && !c.name.endsWith('[]')) o[c.name] = c.checked; });
  return o;
};
export function validateImage(file) {
  if (!file) return null;
  // Some mobile file pickers return no MIME type; the actual image is decoded before storage.
  const type = String(file.type || '').toLowerCase();
  if (!IMG.allowed.includes(type) && !((!type || type === 'application/octet-stream') && IMG.extensions.test(file.name || ''))) return t('v.imgType');
  if (!file.size) return t('v.imgCorrupt');
  if (file.size > IMG.maxInputMB * 1024 * 1024) return t('v.imgSize', { n: IMG.maxInputMB });
  return null;
}
