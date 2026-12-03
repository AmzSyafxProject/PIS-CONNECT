import { html, raw } from '../../components/html.js';
import { icon } from '../../components/icons.js';
import { logoMark } from '../../components/brand.js';
import { field, opts, toggle } from '../../components/ui.js';
import { act, onForm, onChange } from '../../components/actions.js';
import { toast } from '../../components/toast.js';
import { t, getLang } from '../../i18n/index.js';
import { validate, showErrors, formData } from '../../utils/validation.js';
import { COURSES, BIZ_CATS } from '../../utils/constants.js';
import * as Auth from '../../services/auth.service.js';
import { go } from '../../router.js';
import { state, view, refresh } from '../../state.js';
import { homeOf } from '../../components/shell.js';
import { DEMO_ACCOUNTS } from '../../config.js';

const orbitArt = raw(`<svg class="orbit-art" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="78" fill="none" stroke="#8B93FF" stroke-opacity=".35" stroke-width="2" stroke-dasharray="4 8"/><circle cx="100" cy="100" r="48" fill="none" stroke="#8B93FF" stroke-opacity=".25" stroke-width="2"/><circle cx="100" cy="100" r="16" fill="#4F46E5"/><circle cx="100" cy="100" r="5" fill="#fff"/><g class="orbit" style="transform-origin:100px 100px;animation:spin 24s linear infinite"><circle cx="100" cy="22" r="11" fill="#0EA5E9"/><circle cx="168" cy="139" r="11" fill="#F97316"/><circle cx="32" cy="139" r="11" fill="#10B981"/></g></svg>`);

const tools = () => html`<div class="auth-tools"><button class="btn-icon" data-act="setLang" data-v=${getLang() === 'en' ? 'ms' : 'en'} aria-label=${t('lang.switch')}><b style="font-size:.78rem">${getLang() === 'en' ? 'BM' : 'EN'}</b></button><button class="btn-icon" data-act="toggleTheme" aria-label=${t('theme.toggle')}>${icon('moon')}</button></div>`;

const demoBox = () => html`<div class="demo-box"><div class="row between"><b>${t('auth.demoTitle')}</b><span class="demo-tag">${t('demo.tag')}</span></div><p class="muted small" style="margin-top:4px">${t('auth.demoNote')}</p>
  <div class="btns"><button class="btn btn-soft btn-sm" data-act="demoLogin" data-role="student">${icon('user', 'sm')} ${t('auth.asStudent')}</button><button class="btn btn-soft btn-sm" data-act="demoLogin" data-role="admin">${icon('shield', 'sm')} ${t('auth.asAdmin')}</button><button class="btn btn-soft btn-sm" data-act="demoLogin" data-role="seller">${icon('store', 'sm')} ${t('auth.asSeller')}</button></div>
  <p class="xs muted" style="margin-top:10px">${t('auth.demoCreds', { email: DEMO_ACCOUNTS.student.email, pw: DEMO_ACCOUNTS.student.password })}</p></div>`;

function loginForm() {
  return html`<h1>${t('auth.welcome')}</h1><p class="muted" style="margin:6px 0 22px">${t('auth.loginSub')}</p>
    <form data-form="login" novalidate>${field({ name: 'email', label: t('f.email'), type: 'email', required: true, autocomplete: 'username', placeholder: 'name@pis.demo' })}${field({ name: 'password', label: t('auth.password'), type: 'password', required: true })}
      <div class="row between" style="margin:-4px 0 16px"><span></span><a class="small strong" style="color:var(--primary)" href="#/auth/forgot">${t('auth.forgot')}</a></div>
      <button class="btn btn-primary btn-block" type="submit">${t('auth.login')}</button></form>
    <p class="small muted" style="text-align:center;margin-top:16px">${t('auth.noAccount')} <a class="strong" style="color:var(--primary)" href="#/auth/register">${t('auth.register')}</a></p>${demoBox()}`;
}
function registerForm() {
  const role = view.regRole || 'student';
  return html`<h1>${t('auth.createAccount')}</h1><p class="muted" style="margin:6px 0 18px">${t('auth.regSub')}</p>
    <form data-form="register" novalidate>
      <div class="radio-cards" style="margin-bottom:16px"><label class="radio-card"><input type="radio" name="role" value="student" ${role === 'student' ? raw('checked') : ''} data-change="regRole">${icon('user', 'sm')} ${t('role.student')}</label><label class="radio-card"><input type="radio" name="role" value="seller" ${role === 'seller' ? raw('checked') : ''} data-change="regRole">${icon('store', 'sm')} ${t('role.seller')}</label></div>
      ${field({ name: 'name', label: t('f.fullName'), required: true, autocomplete: 'name' })}
      <div data-grp="student" ${role === 'student' ? '' : raw('hidden')}>${field({ name: 'studentId', label: t('f.studentId'), required: true, placeholder: '09DDM25F1001', hint: t('auth.idHint') })}
        <div class="form-row">${field({ name: 'course', label: t('f.course'), type: 'select', options: opts(COURSES) })}${field({ name: 'semester', label: t('f.semester'), type: 'select', options: opts([1, 2, 3, 4, 5, 6]) })}</div></div>
      <div data-grp="seller" ${role === 'seller' ? '' : raw('hidden')}>${field({ name: 'storeName', label: t('f.storeName'), required: true, attrs: role === 'seller' ? '' : 'disabled' })}${field({ name: 'bizCategory', label: t('f.bizCategory'), type: 'select', options: opts(BIZ_CATS, (c) => t('pcat.' + c)), attrs: role === 'seller' ? '' : 'disabled' })}<p class="banner info small" style="margin-bottom:14px">${icon('shield', 'sm')}<span>${t('auth.sellerNote')}</span></p></div>
      ${field({ name: 'email', label: t('f.email'), type: 'email', required: true, autocomplete: 'email' })}
      ${field({ name: 'password', label: t('auth.password'), type: 'password', required: true, autocomplete: 'new-password', hint: t('auth.pwHint') })}
      <p class="xs muted" style="margin-bottom:14px">${t('auth.regDisclaimer')}</p>
      <button class="btn btn-primary btn-block" type="submit">${t('auth.register')}</button></form>
    <p class="small muted" style="text-align:center;margin-top:16px">${t('auth.haveAccount')} <a class="strong" style="color:var(--primary)" href="#/auth/login">${t('auth.login')}</a></p>`;
}
function forgotForm() {
  const code = view.resetCode;
  return html`<h1>${t('auth.forgotTitle')}</h1><p class="muted" style="margin:6px 0 18px">${t('auth.forgotSub')}</p>
    ${code ? html`<div class="banner ok" style="margin-bottom:16px">${icon('check', 'sm')}<div>${t('auth.codeSent')} <b class="num" style="font-size:1.2rem">${code}</b><div class="xs">${t('auth.codeSim')}</div></div></div>
      <form data-form="resetDone" novalidate>${field({ name: 'code', label: t('auth.code'), required: true, attrs: 'inputmode="numeric"' })}${field({ name: 'password', label: t('auth.newPassword'), type: 'password', required: true, autocomplete: 'new-password' })}<button class="btn btn-primary btn-block" type="submit">${t('auth.resetPw')}</button></form>`
    : html`<form data-form="resetStart" novalidate>${field({ name: 'email', label: t('f.email'), type: 'email', required: true })}<button class="btn btn-primary btn-block" type="submit">${t('auth.sendCode')}</button></form>`}
    <p class="small" style="text-align:center;margin-top:16px"><a class="strong" style="color:var(--primary)" href="#/auth/login">${t('auth.backLogin')}</a></p>`;
}

export function authPage(route) {
  const page = route.page || 'login';
  const body = page === 'register' ? registerForm() : page === 'forgot' ? forgotForm() : loginForm();
  return html`<div class="auth" id="main"><section class="auth-brand" aria-label="PIS Connect">
      <div class="row" style="gap:12px;color:#8B93FF">${logoMark(54)}<div style="color:#fff"><b class="h" style="font-size:1.4rem">PIS Connect</b><div class="small" style="color:#B5BCE4">Politeknik Ibrahim Sultan</div></div></div>
      <div><h1>${t('brand.tagline')}</h1><p>${t('auth.pitch')}</p>
        <div class="mod-pills"><span><i style="background:#0EA5E9"></i>${t('nav.campus')}</span><span><i style="background:#F97316"></i>${t('nav.aduan')}</span><span><i style="background:#10B981"></i>${t('nav.market')}</span></div></div>
      <div class="small" style="color:#8F98C9;position:relative;z-index:1">${t('demo.prototype')}</div>${orbitArt}</section>
    <section class="auth-form" style="position:relative">${tools()}<div class="auth-card"><div class="auth-mobile-brand" style="color:var(--primary)">${logoMark(36)}<span style="color:var(--text)">PIS Connect</span></div>${body}</div></section></div>`;
}

async function afterLogin(u) {
  toast(t('auth.welcomeBack', { name: u.name.split(' ')[0] }), 'success');
  const pr = state.pendingRoute; state.pendingRoute = null;
  go(pr && pr.startsWith(`#/${u.role}/`) ? pr.slice(2) : homeOf(u.role));
}
act({ demoLogin: async (el) => { const u = await Auth.demoLogin(el.dataset.role); await afterLogin(u); } });
onChange({
  regRole: (inp) => {
    view.regRole = inp.value; const f = inp.closest('form');
    f.querySelectorAll('[data-grp]').forEach((g) => { const on = g.dataset.grp === inp.value; g.hidden = !on; g.querySelectorAll('input,select').forEach((i) => { i.disabled = !on; }); });
  }
});
onForm({
  login: async (f) => {
    const d = formData(f); const errs = validate(d, { email: ['required', 'email'], password: ['required'] });
    if (!showErrors(f, errs)) return;
    await afterLogin(await Auth.login(d.email, d.password));
  },
  register: async (f) => {
    const d = formData(f); const seller = d.role === 'seller';
    const rules = { name: ['required', ['min', 3], ['max', 60]], email: ['required', 'email'], password: ['required', ['min', 8]] };
    if (seller) rules.storeName = ['required', ['min', 2], ['max', 40]]; else rules.studentId = ['required', 'studentId'];
    if (!showErrors(f, validate(d, rules))) return;
    const u = await Auth.register({ ...d, role: d.role || 'student' }); view.regRole = null; await afterLogin(u);
  },
  resetStart: async (f) => {
    const d = formData(f); if (!showErrors(f, validate(d, { email: ['required', 'email'] }))) return;
    view.resetCode = await Auth.requestReset(d.email); refresh();
  },
  resetDone: async (f) => {
    const d = formData(f); if (!showErrors(f, validate(d, { code: ['required'], password: ['required', ['min', 8]] }))) return;
    await Auth.completeReset(d.code, d.password); view.resetCode = null; toast(t('auth.resetOk'), 'success'); go('auth/login');
  }
});
