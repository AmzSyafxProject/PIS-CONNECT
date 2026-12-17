// Responsive application shell: sidebar (desktop/tablet), topbar, bottom navigation (mobile).
import { html, raw } from './html.js';
import { icon } from './icons.js';
import { logoMark } from './brand.js';
import { avatar } from './ui.js';
import { t, getLang } from '../i18n/index.js';
import { href } from '../router.js';
import { APP } from '../config.js';

export const NAV = {
  student: [
    { key: 'home', icon: 'home', label: 'nav.home', bottom: true },
    { key: 'campus', icon: 'campus', label: 'nav.campus', m: 'campus', bottom: true },
    { key: 'aduan', icon: 'aduan', label: 'nav.aduan', m: 'aduan', bottom: true },
    { key: 'market', icon: 'market', label: 'nav.market', m: 'market', bottom: true }
  ],
  seller: [
    { key: 'dashboard', icon: 'grid', label: 'nav.dashboard', bottom: true },
    { key: 'products', icon: 'package', label: 'nav.products', bottom: true },
    { key: 'orders', icon: 'truck', label: 'nav.orders', bottom: true, badge: 'orders' },
    { key: 'promos', icon: 'tag', label: 'nav.promos', bottom: true },
    { key: 'reviews', icon: 'star', label: 'nav.reviews' },
    { key: 'store', icon: 'store', label: 'nav.store' }
  ],
  admin: [
    { key: 'overview', icon: 'grid', label: 'nav.overview', bottom: true },
    { key: 'users', icon: 'users', label: 'nav.users' },
    { key: 'campus', icon: 'campus', label: 'nav.campusMgmt', path: ['campus', 'news'], m: 'campus' },
    { key: 'announcements', icon: 'megaphone', label: 'nav.announcements', path: ['campus', 'announcements'], m: 'campus' },
    { key: 'events', icon: 'calendar', label: 'nav.events', path: ['campus', 'events'], m: 'campus' },
    { key: 'timetable', icon: 'clock', label: 'nav.timetable', path: ['campus', 'timetable'], m: 'campus' },
    { key: 'complaints', icon: 'aduan', label: 'nav.complaints', m: 'aduan', bottom: true },
    { key: 'sellers', icon: 'shield', label: 'nav.sellers', m: 'market', badge: 'sellers' },
    { key: 'products', icon: 'package', label: 'nav.products', m: 'market' },
    { key: 'orders', icon: 'truck', label: 'nav.orders', m: 'market', bottom: true },
    { key: 'analytics', icon: 'chart', label: 'nav.analytics' },
    { key: 'moderation', icon: 'flag', label: 'nav.moderation', badge: 'mod', bottom: true },
    { key: 'logs', icon: 'log', label: 'nav.logs' },
    { key: 'audit', icon: 'lock', label: 'nav.audit' },
    { key: 'export', icon: 'database', label: 'nav.export' },
    { key: 'settings', icon: 'settings', label: 'nav.settings' }
  ]
};
export const homeOf = (role) => (role === 'student' ? 'student/home' : role === 'admin' ? 'admin/overview' : 'seller/dashboard');
const navHref = (role, n) => href(role, ...(n.path || [n.key]));
// An admin nav entry is active when page matches (and, for campus entities, the entity matches).
const isActive = (role, n, route) => {
  if (role === 'admin' && route.page === 'campus') return n.path && n.path[1] === (route.args[0] || 'news');
  if (role === 'admin' && n.path) return false;
  return route.page === n.key;
};
export const navFor = (role) => NAV[role] || [];

const demoMenu = () => html`<div class="dropdown"><button class="btn-icon" data-act="dd" aria-label=${t('demo.menu')} aria-haspopup="true" title=${t('demo.menu')}>${icon('play')}</button>
  <div class="dd-menu" role="menu"><div class="dd-label">${t('demo.switch')}</div>
    <button class="dd-item" data-act="demoSwitch" data-role="student">${icon('user', 'sm')} ${t('role.student')}</button>
    <button class="dd-item" data-act="demoSwitch" data-role="seller">${icon('store', 'sm')} ${t('role.seller')}</button>
    <button class="dd-item" data-act="demoSwitch" data-role="admin">${icon('shield', 'sm')} ${t('role.admin')}</button>
    <div class="dd-sep"></div>
    <button class="dd-item" data-act="walkthrough">${icon('help', 'sm')} ${t('demo.walk')}</button>
    <button class="dd-item danger" data-act="resetDemo">${icon('refresh', 'sm')} ${t('demo.reset')}</button></div></div>`;

export function renderShell({ user, route, content, unread = 0, cart = 0, badges = {}, banner = '' }) {
  const role = user.role; const nav = navFor(role);
  const current = nav.find((n) => isActive(role, n, route));
  const title = current ? t(current.label) : t('nav.' + (route.page || 'home'));
  const link = (n, cls) => {
    const act = isActive(role, n, route); const b = n.badge && badges[n.badge];
    return html`<a class="${cls} ${act ? 'active' : ''}" href=${navHref(role, n)} data-m=${n.m || ''} ${act ? raw('aria-current="page"') : ''}>${icon(n.icon)}<span>${t(n.label)}</span>${b ? html`<em class="n">${b}</em>` : ''}</a>`;
  };
  const bottom = nav.filter((n) => n.bottom).slice(0, 4);
  const quick = role === 'student' ? html`<div class="nav-label">${t('nav.quick')}</div>
    <a class="nav-link ${route.page === 'campus' && route.args[0] === 'timetable' ? 'active' : ''}" href=${href('student', 'campus', 'timetable')}>${icon('clock')}<span>${t('campus.timetable')}</span></a>
    <a class="nav-link" href=${href('student', 'campus', 'events')}>${icon('calendar')}<span>${t('campus.events')}</span></a>
    <a class="nav-link" href=${href('student', 'aduan', 'mine')}>${icon('flag')}<span>${t('aduan.mine')}</span></a>
    <a class="nav-link ${route.page === 'market' && route.args[0] === 'cart' ? 'active' : ''}" href=${href('student', 'market', 'cart')}>${icon('cart')}<span>${t('market.cart')}</span>${cart ? html`<em class="n">${cart}</em>` : ''}</a>
    <a class="nav-link" href=${href('student', 'market', 'orders')}>${icon('receipt')}<span>${t('market.orders')}</span></a>` : '';
  return html`<div class="shell">
    <aside class="sidebar" aria-label=${t('nav.main')}>
      <a class="brand" href=${'#/' + homeOf(role)}>${logoMark(38)}<div><b>${APP.name}</b><small>${t(`role.${role}`)} · ${t('brand.tagline')}</small></div></a>
      <nav>${nav.map((n) => link(n, 'nav-link'))}${quick}</nav>
      <div class="side-foot">${APP.institution}<br>v${APP.version} · ${t('demo.prototype')}</div>
    </aside>
    <div class="main-col">
      <div class="demo-bar"><b>${t('demo.badge')}</b><span>${t('demo.bar')}</span></div>
      <header class="topbar">
        <a class="logo-only" href=${'#/' + homeOf(role)} aria-label=${APP.name}>${logoMark(30)}</a>
        <div class="title" title=${title}>${title}</div>
        ${role === 'student' ? html`<form class="search tsearch" data-form="topSearch" role="search">${icon('search', 'sm')}<input class="input" name="q" type="search" placeholder=${t('search.campusWide')} aria-label=${t('search.campusWide')}></form>` : ''}
        <button class="btn-icon hide-m" data-act="setLang" data-v=${getLang() === 'en' ? 'ms' : 'en'} aria-label=${t('lang.switch')} title=${t('lang.switch')}><b style="font-size:.78rem">${getLang() === 'en' ? 'BM' : 'EN'}</b></button>
        <button class="btn-icon hide-m" data-act="toggleTheme" aria-label=${t('theme.toggle')}>${icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon')}</button>
        <span class="hide-m">${demoMenu()}</span>
        <a class="btn-icon" href=${href(role, 'notifications')} aria-label=${t('nav.notifications')}>${icon('bell')}${unread ? html`<span class="count-bubble" data-bell>${unread > 99 ? '99+' : unread}</span>` : ''}</a>
        <div class="dropdown"><button class="btn-icon" data-act="dd" aria-label=${t('nav.profile')} aria-haspopup="true" style="padding:0;overflow:hidden">${avatar(user, 'sm')}</button>
          <div class="dd-menu" role="menu"><div style="padding:8px 12px"><div class="strong truncate">${user.name}</div><div class="muted xs truncate">${user.email}</div><span class="badge indigo" style="margin-top:6px">${t('role.' + role)}</span></div><div class="dd-sep"></div>
            <a class="dd-item" href=${href(role, 'profile')}>${icon('user', 'sm')} ${t('nav.profile')}</a>
            <a class="dd-item" href=${href(role, 'notifications')}>${icon('bell', 'sm')} ${t('nav.notifications')}</a>
            <button class="dd-item" data-act="setLang" data-v=${getLang() === 'en' ? 'ms' : 'en'}>${icon('globe', 'sm')} ${t('lang.switch')}</button>
            <button class="dd-item" data-act="toggleTheme">${icon('moon', 'sm')} ${t('theme.toggle')}</button>
            <div class="dd-sep"></div><button class="dd-item" data-act="demoSwitch" data-role="student">${icon('play', 'sm')} ${t('demo.switch')}…</button>
            <button class="dd-item danger" data-act="logout">${icon('logout', 'sm')} ${t('auth.logout')}</button></div></div>
      </header>
      ${banner ? html`<div class="content" style="flex:none;padding-bottom:0;padding-top:16px"><div class="banner">${icon('megaphone', 'sm')}<div>${banner}</div></div></div>` : ''}
      <main id="main" class="content" tabindex="-1">${content}</main>
    </div>
    <nav class="bottom-nav" aria-label=${t('nav.main')}>${bottom.map((n) => link(n, 'bn-link'))}${role !== 'student' ? html`<button class="bn-link" data-act="openMenu">${icon('menu')}<span>${t('nav.more')}</span></button>` : ''}</nav>
  </div>`;
}
