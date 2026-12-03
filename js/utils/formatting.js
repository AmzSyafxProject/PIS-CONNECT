import { t, locale } from '../i18n/index.js';

export const money = (n) => `RM ${(Math.round((Number(n) || 0) * 100) / 100).toFixed(2)}`;
export const fmtDate = (ts, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => ts ? new Intl.DateTimeFormat(locale(), opts).format(new Date(ts)) : '—';
export const fmtTime = (ts) => ts ? new Intl.DateTimeFormat(locale(), { hour: 'numeric', minute: '2-digit' }).format(new Date(ts)) : '—';
export const fmtDateTime = (ts) => ts ? `${fmtDate(ts)}, ${fmtTime(ts)}` : '—';
export const fmtMonth = (y, m) => new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric' }).format(new Date(y, m, 1));
export const fmtWeekday = (ts) => new Intl.DateTimeFormat(locale(), { weekday: 'long' }).format(new Date(ts));
export const fmtShort = (ts) => new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' }).format(new Date(ts));
export function timeAgo(ts) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 45) return t('time.now');
  const m = Math.floor(s / 60); if (m < 60) return t('time.m', { n: m });
  const h = Math.floor(m / 60); if (h < 24) return t('time.h', { n: h });
  const d = Math.floor(h / 24); if (d < 7) return t('time.d', { n: d });
  return fmtDate(ts);
}
export const hhmm = (s) => s; // timetable times stored as 'HH:MM'
export const pad = (n) => String(n).padStart(2, '0');
export const fmtCountdown = (ts) => {
  const ms = ts - Date.now(); if (ms <= 0) return t('promo.ended');
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return h >= 24 ? t('time.dleft', { n: Math.floor(h / 24) }) : t('time.hmleft', { h, m });
};
