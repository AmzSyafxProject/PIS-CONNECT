import { t } from '../i18n/index.js';
import { toast } from './toast.js';

export function errorMessage(e) {
  if (!e) return t('err.generic');
  if (e.raw) return e.message;
  if (e.i18n || /^[a-z]+\.[A-Za-z.]+$/.test(e.message || '')) return t(e.message, e.params);
  return t('err.generic');
}
export function handleError(e) {
  console.error(e);
  toast(errorMessage(e), 'error');
}
// Runs an async submit handler while disabling the submit button (prevents duplicate submissions).
export async function busy(formOrBtn, fn) {
  const btns = formOrBtn.querySelectorAll ? [...formOrBtn.querySelectorAll('button[type=submit]')] : [formOrBtn];
  if (btns[0]?.dataset.busy === '1') return;
  btns.forEach((b) => { b.dataset.busy = '1'; b.classList.add('is-loading'); });
  try { return await fn(); } catch (e) { handleError(e); } finally { btns.forEach((b) => { b.dataset.busy = ''; b.classList.remove('is-loading'); }); }
}
