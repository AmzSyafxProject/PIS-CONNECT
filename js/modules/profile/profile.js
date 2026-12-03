import { html, raw } from '../../components/html.js';
import { icon } from '../../components/icons.js';
import { pageHeader, field, toggle, kv, avatar, imgUpload, demoTag, opts, chips } from '../../components/ui.js';
import { vs, chipAttrs } from '../../components/viewstate.js';
import { act, onForm, onChange } from '../../components/actions.js';
import { confirmDialog } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { t } from '../../i18n/index.js';
import { defineRoutes, go } from '../../router.js';
import { db } from '../../services/database.service.js';
import { saveImage, deleteImage } from '../../services/storage.service.js';
import * as A from '../../services/auth.service.js';
import { logActivity } from '../../services/analytics.service.js';
import { refresh, state } from '../../state.js';
import { COURSES, BIZ_CATS } from '../../utils/constants.js';
import { download, by } from '../../utils/helpers.js';
import { fmtDate, fmtDateTime } from '../../utils/formatting.js';
import { validate, showErrors, formData } from '../../utils/validation.js';

async function page({ user }) {
  const s = vs('pf', { tab: 'info' });
  const logs = (await db.where('logs', (l) => l.userId === user.id)).sort(by((l) => l.at, -1)).slice(0, 15);
  const tabsDef = ['info', 'security', 'privacy', 'activity', 'data'];
  const priv = user.prefs?.privacy || {};
  const isSeller = user.role === 'seller', isStudent = user.role === 'student';
  const verifBadge = isSeller ? html`<span class="badge ${user.verification === 'verified' ? 'ok' : user.verification === 'rejected' ? 'danger' : 'warn'}">${t('ver.' + (user.verification || 'pending'))}</span>` : html`<span class="badge ${user.verified ? 'ok' : 'warn'}">${user.verified ? t('ver.verified') : t('ver.unverified')}</span>`;
  const panes = {
    info: html`<form class="card card-pad stack" data-form="profileSave" novalidate style="max-width:640px"><div class="row" style="gap:16px">${avatar(user, 'lg')}<div class="grow"><b>${user.name}</b><div class="muted small">${user.email} · ${t('role.' + user.role)} ${demoTag(user)}</div><div style="margin-top:6px">${verifBadge}</div></div></div>
      <div class="field"><span class="label">${t('profile.avatar')}</span>${imgUpload('avatar', { label: t('profile.changePhoto') })}${user.avatarId ? html`<button type="button" class="btn btn-ghost btn-sm" data-act="removeAvatar">${t('profile.removePhoto')}</button>` : ''}</div>
      ${field({ name: 'name', label: t('f.name'), value: user.name, required: true, attrs: 'maxlength="60"' })}${field({ name: 'phone', label: t('f.phone'), value: user.phone || '', attrs: 'maxlength="20"' })}
      ${isStudent ? html`${field({ name: 'studentId', label: t('f.studentId'), value: user.studentId || '', attrs: 'readonly' })}${field({ name: 'course', label: t('f.course'), type: 'select', value: user.course, options: opts(COURSES) })}${field({ name: 'semester', label: t('f.semester'), type: 'select', value: String(user.semester || 1), options: opts([1, 2, 3, 4, 5, 6].map(String)) })}` : ''}
      ${isSeller ? html`<hr class="divider"><h3>${t('seller.storeProfile')}</h3>${field({ name: 'storeName', label: t('f.storeName'), value: user.store?.name || '', required: true, attrs: 'maxlength="50"' })}${field({ name: 'storeDesc', label: t('f.storeDesc'), type: 'textarea', value: user.store?.description || '', attrs: 'maxlength="300"' })}${field({ name: 'pickup', label: t('seller.pickup'), value: user.store?.pickup || '', attrs: 'maxlength="80"' })}<div class="field"><span class="label">${t('profile.storeLogo')}</span>${imgUpload('logo', { label: t('profile.storeLogo') })}</div>` : ''}
      <div class="row" style="justify-content:flex-end"><button class="btn btn-primary" type="submit">${t('common.save')}</button></div></form>`,
    security: html`<div class="stack" style="max-width:640px"><form class="card card-pad stack" data-form="changePass" novalidate><h3>${t('profile.changePass')}</h3><p class="banner info small">${icon('info', 'sm')}<span>${t('profile.passSim')}</span></p>${field({ name: 'current', label: t('profile.currentPass'), type: 'password', required: true, autocomplete: 'current-password' })}${field({ name: 'next', label: t('profile.newPass'), type: 'password', required: true, autocomplete: 'new-password' })}${field({ name: 'confirm', label: t('f.confirmPass'), type: 'password', required: true, autocomplete: 'new-password' })}<div class="row" style="justify-content:flex-end"><button class="btn btn-primary" type="submit">${t('profile.changePass')}</button></div></form>
      <section class="card card-pad"><h3 style="margin-bottom:8px">${t('profile.verification')}</h3>${kv([[t('profile.status'), verifBadge], [t('profile.memberSince'), fmtDate(user.createdAt)]])}${!isSeller && !user.verified ? html`<button class="btn btn-soft" data-act="verifyMe" style="margin-top:10px">${icon('shield', 'sm')} ${t('profile.verifyNow')}</button><p class="xs muted">${t('profile.verifySim')}</p>` : ''}</section></div>`,
    privacy: html`<section class="card card-pad" style="max-width:640px"><h3>${t('profile.privacy')}</h3>${toggle('showPhone', t('profile.showPhone'), !!priv.showPhone, t('profile.showPhoneHint'), 'data-change="privPref"')}${isStudent ? toggle('anonDefault', t('profile.anonDefault'), !!priv.anonDefault, t('profile.anonDefaultHint'), 'data-change="privPref"') : ''}</section>`,
    activity: html`<section class="card card-pad" style="max-width:720px"><h3 style="margin-bottom:8px">${t('profile.activity')}</h3>${logs.length ? logs.map((l) => html`<div class="list-row"><span class="ico-circle">${icon('log', 'sm')}</span><div class="grow"><div class="small strong">${l.action}</div><div class="muted xs">${l.details}</div></div><span class="muted xs">${fmtDateTime(l.at)}</span></div>`) : html`<p class="muted small">${t('empty.title')}</p>`}</section>`,
    data: html`<div class="stack" style="max-width:640px"><section class="card card-pad"><h3>${t('profile.myData')}</h3><p class="muted small">${t('profile.myDataHint')}</p><button class="btn btn-ghost" data-act="downloadMine">${icon('download', 'sm')} ${t('profile.download')}</button></section>
      <section class="card card-pad" style="border-color:var(--danger)"><h3 style="color:var(--danger)">${t('profile.danger')}</h3><p class="muted small">${t('profile.deleteHint')}</p>${user.demo ? html`<p class="banner warn small">${icon('alert', 'sm')}<span>${t('profile.deleteDemo')}</span></p>` : ''}<button class="btn btn-danger" data-act="deleteMe">${icon('trash', 'sm')} ${t('profile.delete')}</button></section></div>`
  };
  return html`${pageHeader({ title: t('nav.profile'), sub: t('profile.sub') })}<div class="toolbar">${chips(tabsDef.map((k) => ({ value: k, label: t('ptab.' + k) })), s.tab, 'vset', raw(chipAttrs('pf', 'tab')))}</div>${panes[s.tab] || panes.info}`;
}

onForm({
  profileSave: async (f) => {
    const u = state.user, d = formData(f);
    const rules = { name: ['required', ['min', 2], ['max', 60]], phone: ['phone'] }; if (u.role === 'seller') rules.storeName = ['required', ['min', 2]];
    if (!showErrors(f, validate(d, rules))) return;
    const patch = { name: d.name.trim(), phone: (d.phone || '').trim() };
    if (u.role === 'student') Object.assign(patch, { course: d.course, semester: Number(d.semester) });
    const av = f.elements.avatar?.files?.[0]; if (av) { patch.avatarId = await saveImage(av); await deleteImage(u.avatarId); }
    if (u.role === 'seller') { patch.store = { ...u.store, name: d.storeName.trim(), description: d.storeDesc || '', pickup: d.pickup || '' }; const lg = f.elements.logo?.files?.[0]; if (lg) { patch.store.logoId = await saveImage(lg); await deleteImage(u.store?.logoId); } }
    await A.updateProfile(u.id, patch); toast(t('profile.saved'), 'success'); refresh();
  },
  changePass: async (f) => {
    const d = formData(f); if (!showErrors(f, validate(d, { current: ['required'], next: ['required', ['min', 8]], confirm: ['required', ['match', 'next']] }))) return;
    await A.changePassword(state.user.id, d.current, d.next); f.reset(); toast(t('profile.passChanged'), 'success');
  }
});
onChange({
  privPref: async (el) => { const u = state.user; await A.updateProfile(u.id, { prefs: { ...u.prefs, privacy: { ...(u.prefs?.privacy || {}), [el.name]: el.checked } } }); toast(t('common.saved'), 'success'); }
});
act({
  removeAvatar: async () => { const u = state.user; await deleteImage(u.avatarId); await A.updateProfile(u.id, { avatarId: null }); refresh(); },
  verifyMe: async () => { await A.updateProfile(state.user.id, { verified: true }); toast(t('profile.verified'), 'success'); refresh(); },
  downloadMine: async () => {
    const u = state.user; const { pass, ...safe } = u;
    const [orders, complaints, notifications, logs] = await Promise.all([db.where('orders', (o) => o.studentId === u.id || o.sellerId === u.id), db.where('complaints', (c) => c.userId === u.id), db.where('notifications', (n) => n.userId === u.id), db.where('logs', (l) => l.userId === u.id)]);
    download(`pis-connect-my-data-${u.id}.json`, JSON.stringify({ exportedAt: new Date().toISOString(), note: 'Demo data export', profile: safe, orders, complaints, notifications, logs }, null, 2), 'application/json');
    await logActivity({ action: 'data.download', targetType: 'user', targetId: u.id, details: 'Personal data downloaded' });
  },
  deleteMe: async () => {
    if (!(await confirmDialog({ title: t('profile.delete'), message: t('profile.deleteConfirm'), danger: true, confirmLabel: t('profile.delete') }))) return;
    await A.deleteAccount(state.user.id); toast(t('profile.deleted'), 'success'); go('auth/login');
  }
});
for (const r of ['student', 'seller', 'admin']) defineRoutes(r, { profile: page });
