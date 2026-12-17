// PIS Connect — application bootstrap, render pipeline and global event delegation.
import { html, mount, raw } from './components/html.js';
import { icon } from './components/icons.js';
import { actions, forms, inputs, changes, act, onForm, onChange } from './components/actions.js';
import { closeModal, closeAll, modalResult, confirmDialog, openDrawer, hasModal } from './components/modal.js';
import { toast } from './components/toast.js';
import { handleError, busy } from './components/errors.js';
import { initTooltips } from './components/charts.js';
import { renderShell, homeOf, navFor } from './components/shell.js';
import { emptyState, animateNumbers } from './components/ui.js';
import { loader } from './components/brand.js';
import { t, setLang, getLang } from './i18n/index.js';
import { parse, routes, go, href, start } from './router.js';
import { state, setState, bus, hooks } from './state.js';
import { LS, SESSION } from './config.js';
import * as DB from './services/database.service.js';
import * as Auth from './services/auth.service.js';
import * as Notif from './services/notification.service.js';
import { ls, hydrateImages } from './services/storage.service.js';
import { validateImage } from './utils/validation.js';
import { reducedMotion } from './utils/helpers.js';
import { getCart } from './modules/market/market.service.js';
import { logActivity } from './services/analytics.service.js';

// Feature modules register routes/actions on import.
import { authPage } from './modules/auth/auth.js';
import { openWalkthrough } from './modules/auth/demo.js';
import './modules/student/home.js';
import './modules/campus/campus.js';
import './modules/aduan/aduan.js';
import './modules/market/market.js';
import './modules/seller/seller.js';
import './modules/admin/admin.js';
import './modules/notifications/notifications.js';
import './modules/profile/profile.js';

const app = document.getElementById('app');
let token = 0, lastRoute = '', booted = false;
function finishSplash() {
  const splash = document.getElementById('splash');
  if (!splash || splash.classList.contains('hide')) return;
  splash.classList.add('hide');
  setTimeout(() => splash.remove(), reducedMotion() ? 30 : 500);
}

// ---------- theme ----------
const applyTheme = (th) => { document.documentElement.dataset.theme = th; document.querySelector('meta[name=theme-color]')?.setAttribute('content', th === 'dark' ? '#0A1022' : '#0B1533'); };
applyTheme(ls.raw(LS.theme) || 'light');

// ---------- render pipeline ----------
async function badges(user) {
  const b = {};
  if (user.role === 'admin') {
    const [sel, prods] = await Promise.all([DB.db.where('users', (u) => u.role === 'seller' && u.verification === 'pending'), DB.db.where('products', (p) => p.status === 'pending' || (p.reported?.length > 0))]);
    b.sellers = sel.length || ''; b.mod = (sel.length + prods.length) || '';
  }
  if (user.role === 'seller') b.orders = (await DB.db.where('orders', (o) => o.sellerId === user.id && o.status === 'pending')).length || '';
  return b;
}

async function renderApp() {
  const my = ++token; const r = parse(); const user = state.user;
  if (!r.role) return go(user ? homeOf(user.role) : 'auth/login');
  if (r.role === 'auth') {
    if (user) return go(homeOf(user.role));
    const nextAuth = r.raw;
    const changed = lastRoute !== nextAuth;
    mount(app, authPage(r));
    if (changed && !reducedMotion()) app.querySelector('.auth-card')?.classList.add('auth-enter');
    lastRoute = nextAuth; hydrateImages(app); finishSplash(); return;
  }
  if (!user) { state.pendingRoute = location.hash; return go('auth/login'); }
  const focus = document.activeElement; const fid = focus?.id; const sel = focus && 'selectionStart' in focus ? [focus.selectionStart, focus.selectionEnd] : null;
  const sameRoute = lastRoute === r.raw; const scroll = window.scrollY;
  const [unread, cart, bdg] = await Promise.all([Notif.unreadCount(user.id), user.role === 'student' ? getCart(user.id) : { items: [] }, badges(user)]);
  let content, title = '';
  if (state.settings?.maintenance && user.role !== 'admin') {
    content = emptyState({ icon: 'alert', title: t('admin.maintenance'), body: t('admin.maintenanceMsg'), action: html`<button class="btn btn-primary" data-act="logout">${t('auth.logout')}</button>` });
  } else if (r.role !== user.role) {
    content = emptyState({ icon: 'lock', title: t('access.title'), body: t('access.body', { role: t('role.' + r.role) }), action: html`<a class="btn btn-primary" href=${'#/' + homeOf(user.role)}>${t('access.back')}</a>` });
    logActivity({ action: 'access.denied', targetType: 'route', targetId: r.raw, details: `${user.role} tried /${r.raw}`, audit: true });
  } else {
    const page = routes[r.role]?.[r.page];
    if (!r.page) return go(homeOf(user.role));
    if (!page) content = emptyState({ icon: 'search', title: t('err.404'), body: t('err.404b'), action: html`<a class="btn btn-primary" href=${'#/' + homeOf(user.role)}>${t('access.back')}</a>` });
    else { try { content = await page({ user, args: r.args, route: r }); } catch (e) { console.error(e); content = emptyState({ icon: 'alert', title: t('err.generic'), body: e.message?.startsWith?.('err.') ? t(e.message) : '', action: html`<button class="btn btn-primary" data-act="reload">${t('common.retry')}</button>` }); } }
  }
  if (my !== token) return; // a newer render superseded this one
  const cartCount = cart.items.reduce((s, i) => s + i.qty, 0);
  setState({ unread, cart: cartCount });
  mount(app, renderShell({ user, route: r, content, unread, cart: cartCount, badges: bdg, banner: state.settings?.banner || '' }));
  const c = document.getElementById('main'); if (!sameRoute && !reducedMotion()) c.classList.add('page-enter');
  document.title = `${document.querySelector('.topbar .title')?.textContent || 'PIS Connect'} · PIS Connect`;
  lastRoute = r.raw;
  if (sameRoute) window.scrollTo({ top: scroll, behavior: 'instant' }); else window.scrollTo({ top: 0, behavior: 'instant' });
  if (fid) { const el = document.getElementById(fid); if (el) { el.focus({ preventScroll: true }); if (sel && el.setSelectionRange) try { el.setSelectionRange(...sel); } catch { /* not supported */ } } }
  hydrateImages(app); animateNumbers(app); finishSplash();
}
hooks.render = renderApp;

// ---------- global actions ----------
act({
  reload: () => location.reload(),
  closeModal: () => closeModal(),
  modalResult,
  dd: (el) => { const d = el.closest('.dropdown'); const open = d.classList.contains('open'); document.querySelectorAll('.dropdown.open').forEach((x) => x.classList.remove('open')); if (!open) d.classList.add('open'); },
  togglePw: (el) => { const i = el.parentElement.querySelector('input'); const show = i.type === 'password'; i.type = show ? 'text' : 'password'; el.innerHTML = icon(show ? 'eyeOff' : 'eye').s; el.setAttribute('aria-label', t(show ? 'auth.hidePw' : 'auth.showPw')); },
  setLang: (el) => { setLang(el.dataset.v); renderApp(); },
  toggleTheme: () => { const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; applyTheme(n); ls.setRaw(LS.theme, n); renderApp(); },
  logout: async () => { await Auth.logout(); closeAll(); go('auth/login'); toast(t('auth.loggedOut'), 'info'); },
  demoSwitch: async (el) => { const role = el.dataset.role; if (state.user) await Auth.logout('switch'); await Auth.demoLogin(role); closeAll(); go(homeOf(role)); toast(t('demo.switched', { role: t('role.' + role) }), 'success'); },
  walkthrough: () => openWalkthrough(),
  walkGo: async (el) => { const { role, to } = el.dataset; closeAll(); if (state.user?.role !== role) { if (state.user) await Auth.logout('switch'); await Auth.demoLogin(role); } go(to); },
  resetDemo: async () => {
    if (!(await confirmDialog({ title: t('demo.reset'), message: t('demo.resetMsg'), danger: true, confirmLabel: t('demo.reset') }))) return;
    await DB.resetDemo(); ls.del(LS.session); setState({ user: null }); closeAll(); go('auth/login'); toast(t('demo.resetDone'), 'success');
  },
  openMenu: () => {
    const role = state.user.role; const r = parse();
    openDrawer({ title: t('nav.menu'), body: html`<nav class="stack" style="gap:4px">${navFor(role).map((n) => html`<a class="dd-item" style="min-height:48px" href=${href(role, ...(n.path || [n.key]))} data-act="closeModal">${icon(n.icon)} ${t(n.label)}</a>`)}<div class="dd-sep"></div><a class="dd-item" href=${href(role, 'profile')} data-act="closeModal">${icon('user')} ${t('nav.profile')}</a><button class="dd-item" data-act="setLang" data-v=${getLang() === 'en' ? 'ms' : 'en'}>${icon('globe')} ${t('lang.switch')}</button><button class="dd-item" data-act="toggleTheme">${icon('moon')} ${t('theme.toggle')}</button><button class="dd-item" data-act="walkthrough">${icon('help')} ${t('demo.walk')}</button><button class="dd-item" data-act="demoSwitch" data-role=${role === 'admin' ? 'student' : 'admin'}>${icon('play')} ${t('demo.switch')}: ${t(role === 'admin' ? 'role.student' : 'role.admin')}</button><button class="dd-item danger" data-act="logout">${icon('logout')} ${t('auth.logout')}</button></nav>` });
    void r;
  },
  setStar: (el) => { const g = el.parentElement; const v = Number(el.dataset.v); g.querySelector('input').value = v; g.querySelectorAll('button').forEach((b) => b.classList.toggle('on', Number(b.dataset.v) <= v)); }
});
onForm({
  topSearch: (f) => { const q = new FormData(f).get('q').toString().trim(); if (q) go(`student/campus/search/${encodeURIComponent(q)}`); }
});
// File preview with validation (used by every upload control).
onChange({
  previewFiles: (inp) => {
    const box = inp.closest('form')?.querySelector(`[data-preview="${inp.name}"]`) || inp.closest('.field, div')?.nextElementSibling;
    const err = inp.closest('form')?.querySelector(`[data-err="${inp.name}"]`);
    if (err) err.textContent = ''; if (box) box.innerHTML = '';
    const max = Number(inp.dataset.maxFiles);
    if (max && inp.files.length > max) { toast(t('v.imgCount', { n: max }), 'error'); inp.value = ''; return; }
    for (const f of inp.files) {
      const e = validateImage(f);
      if (e) { if (err) err.textContent = e; else toast(e, 'error'); inp.value = ''; if (box) box.innerHTML = ''; return; }
      if (box) { const th = document.createElement('div'); th.className = 'thumb'; const im = document.createElement('img'); im.alt = f.name; const url = URL.createObjectURL(f); im.addEventListener('load', () => URL.revokeObjectURL(url), { once: true }); im.addEventListener('error', () => URL.revokeObjectURL(url), { once: true }); im.src = url; th.appendChild(im); box.appendChild(th); }
    }
  }
});

// ---------- event delegation ----------
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) { if (!e.target.closest('.dropdown')) document.querySelectorAll('.dropdown.open').forEach((x) => x.classList.remove('open')); return; }
  const fn = actions[el.dataset.act]; if (!fn) return;
  if (el.tagName === 'A' && !el.getAttribute('href')?.startsWith('#')) e.preventDefault();
  try { await fn(el, e); } catch (err) { handleError(err); }
});
document.addEventListener('submit', async (e) => {
  const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
  const fn = forms[f.dataset.form]; if (!fn) return;
  await busy(f, () => fn(f, e));
});
document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-input]'); if (!el) return; const fn = inputs[el.dataset.input]; if (!fn) return;
  try { fn(el, e); } catch (err) { handleError(err); }
});
document.addEventListener('change', async (e) => {
  const el = e.target.closest('[data-change]'); if (!el) return; const fn = changes[el.dataset.change]; if (!fn) return;
  try { await fn(el, e); } catch (err) { handleError(err); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('.dropdown.open').forEach((x) => x.classList.remove('open')); });

// ---------- session timeout & activity ----------
let warned = false;
['click', 'keydown', 'touchstart', 'pointerdown'].forEach((ev) => document.addEventListener(ev, () => { if (state.user) { Auth.touch(); warned = false; } }, { passive: true }));
setInterval(async () => {
  if (!state.user) return;
  const s = await DB.getSettings(); const limit = s.sessionTimeoutMin * 60000; const idle = Auth.sessionIdleMs();
  if (idle > limit) { await Auth.logout('timeout'); closeAll(); go('auth/login'); toast(t('auth.timedOut'), 'warn'); }
  else if (limit - idle < SESSION.warnBeforeMs && !warned) { warned = true; toast(t('auth.timeoutSoon'), 'warn'); }
}, 5000);

// ---------- live updates ----------
bus.on('notify', async (n) => {
  if (!state.user || n.userId !== state.user.id) return;
  toast(t(n.bodyKey, n.params), n.priority === 'high' ? 'warn' : 'push', { title: t(n.titleKey, n.params), href: n.link ? '#' + n.link : '', ms: 4800 });
  try { if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(t(n.titleKey, n.params), { body: t(n.bodyKey, n.params), icon: './assets/branding/icon.svg' }); } catch { /* ignore */ }
  const unread = await Notif.unreadCount(state.user.id); setState({ unread });
  const b = document.querySelector('[data-bell]'); if (b) b.textContent = unread; else scheduleRefresh(true);
  document.querySelector('.topbar .btn-icon .icon')?.classList.add('bell-ring');
});
let rt;
function scheduleRefresh(force) {
  clearTimeout(rt);
  rt = setTimeout(() => {
    if (!state.user) return;
    const typing = document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName);
    if (hasModal() || (typing && !force)) return; renderApp();
  }, 350);
}
bus.on('db', (d, remote) => { if (remote) scheduleRefresh(false); });
window.addEventListener('online', () => toast(t('net.online'), 'success'));
window.addEventListener('offline', () => toast(t('net.offline'), 'warn'));
window.addEventListener('unhandledrejection', (e) => { console.error(e.reason); });

// ---------- boot ----------
async function boot() {
  initTooltips();
  const splash = document.getElementById('splash'); if (splash) document.body.appendChild(splash);
  const min = new Promise((r) => setTimeout(r, reducedMotion() ? 0 : 675));
  try {
    await DB.init(); await Auth.restoreSession();
    if (!state.settings) setState({ settings: await DB.getSettings() });
  } catch (e) {
    console.error(e);
    mount(app, html`<div class="access"><div class="empty"><div class="ico">${icon('alert', 'lg')}</div><h3>${t('err.boot')}</h3><p>${e.message?.startsWith?.('err.') ? t(e.message) : t('err.bootHelp')}</p></div></div>`);
    splash?.remove(); return;
  }
  await min; mount(app, loader());
  start(renderApp); booted = true;
  // The first completed route render dismisses the splash; no blank-screen transition.
}
boot();
