import en from './en.js';
import ms from './ms.js';
import { LS } from '../config.js';

const dicts = { en, ms };
let lang = 'en';
try { const s = localStorage.getItem(LS.lang); if (s === 'en' || s === 'ms') lang = s; } catch { /* ignore */ }

export const getLang = () => lang;
export function setLang(l) {
  if (!dicts[l]) return;
  lang = l;
  try { localStorage.setItem(LS.lang, l); } catch { /* ignore */ }
  document.documentElement.lang = l === 'ms' ? 'ms' : 'en';
}
export const missing = new Set();
export function t(key, params) {
  if (!(key in dicts.en)) { missing.add(key); try { window.__i18nMissing = [...missing]; } catch { /* ignore */ } }
  let s = dicts[lang][key] ?? dicts.en[key] ?? key;
  if (params) s = s.replace(/\{(\w+)\}/g, (_, n) => (params[n] ?? ''));
  return s;
}
export const has = (key) => key in dicts.en;
export const locale = () => (lang === 'ms' ? 'ms-MY' : 'en-MY');
export const dictionaries = dicts;
document.documentElement.lang = lang === 'ms' ? 'ms' : 'en';
