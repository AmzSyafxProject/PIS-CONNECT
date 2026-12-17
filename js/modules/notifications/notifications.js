import { html, raw } from '../../components/html.js';
import { icon } from '../../components/icons.js';
import { pageHeader, chips, emptyState, toggle, demoTag } from '../../components/ui.js';
import { vs, chipAttrs } from '../../components/viewstate.js';
import { act, onChange } from '../../components/actions.js';
import { toast } from '../../components/toast.js';
import { t } from '../../i18n/index.js';
import { defineRoutes, go } from '../../router.js';
import { db } from '../../services/database.service.js';
import * as N from '../../services/notification.service.js';
import { refresh, state } from '../../state.js';
import { NOTIF_GROUPS } from '../../utils/constants.js';
import { timeAgo, fmtDateTime } from '../../utils/formatting.js';
import { updateProfile } from '../../services/auth.service.js';

const TYPE_ICON = { announcement: 'megaphone', complaint: 'aduan', order: 'truck', seller: 'shield', security: 'lock', system: 'bell' };
const PRI_TONE = { high: 'danger', normal: '', low: '' };

async function page({ user }) {
  const s = vs('nt', { group: 'all', unread: 'all', tab: 'inbox' });
  const all = await N.mine(user.id);
  const unread = all.filter((n) => !n.read).length;
  const shown = all.filter((n) => (s.group === 'all' || n.type === s.group) && (s.unread === 'all' || !n.read));
  const groups = NOTIF_GROUPS;
  const prefs = user.prefs?.notif || {};
  const row = (n) => html`<div class="list-row notif ${n.read ? '' : 'unread'}"><span class="ico-circle ${PRI_TONE[n.priority] || ''}">${icon(TYPE_ICON[n.type] || 'bell', 'sm')}</span>
    <button type="button" class="notif-main" data-act="openNotif" data-id=${n.id} data-link=${n.link || ''}><span class="notif-heading"><b class="small">${t(n.titleKey, n.params)}</b><span class="muted xs notif-time" title=${fmtDateTime(n.at)}>${timeAgo(n.at)}</span></span><span class="small muted notif-body">${t(n.bodyKey, n.params)}</span><span class="row notif-tags"><span class="badge">${t('ngroup.' + n.type)}</span>${n.priority === 'high' ? html`<span class="badge danger">${t('pri.high')}</span>` : ''}${demoTag(n)}</span></button>
    <div class="notif-actions"><button type="button" class="btn-icon" data-act="toggleRead" data-id=${n.id} aria-label=${n.read ? t('notif.markUnread') : t('notif.markRead')} title=${n.read ? t('notif.markUnread') : t('notif.markRead')}>${icon(n.read ? 'mail' : 'check', 'sm')}</button><button type="button" class="btn-icon notif-delete" data-act="delNotif" data-id=${n.id} aria-label=${t('common.delete')} title=${t('common.delete')}>${icon('trash', 'sm')}</button></div></div>`;
  return html`${pageHeader({ title: t('nav.notifications'), sub: t('notif.sub', { n: unread }), actions: html`<button class="btn btn-ghost" data-act="readAll" ${unread ? '' : raw('disabled')}>${icon('check', 'sm')} ${t('notif.markAll')}</button><button class="btn btn-ghost" data-act="clearRead" ${all.some((n) => n.read) ? '' : raw('disabled')}>${icon('trash', 'sm')} ${t('notif.clearRead')}</button>` })}
    <div class="toolbar">${chips([{ value: 'inbox', label: t('notif.inbox') }, { value: 'prefs', label: t('notif.prefs') }], s.tab, 'vset', raw(chipAttrs('nt', 'tab')))}</div>
    ${s.tab === 'prefs' ? html`<section class="card card-pad" style="max-width:640px"><h3 style="margin-bottom:4px">${t('notif.prefs')}</h3><p class="muted small">${t('notif.prefsHint')}</p>${NOTIF_GROUPS.map((g) => g === 'security' ? html`<div class="row between" style="padding:10px 0"><div><div class="strong">${t('ngroup.security')}</div><div class="muted small">${t('notif.alwaysOn')}</div></div><span class="badge ok">${t('common.on')}</span></div>` : toggle('p_' + g, t('ngroup.' + g), prefs[g] !== false, '', 'data-change="notifPref"'))}</section>`
    : html`<div class="toolbar">${chips([{ value: 'all', label: t('common.all') }, ...groups.map((g) => ({ value: g, label: t('ngroup.' + g) }))], s.group, 'vset', raw(chipAttrs('nt', 'group')))}<button class="chip ${s.unread === 'unread' ? 'active' : ''}" data-act="vset" data-ns="nt" data-k="unread" data-v=${s.unread === 'unread' ? 'all' : 'unread'} aria-pressed=${String(s.unread === 'unread')}>${t('notif.unreadOnly')}</button></div>
    ${shown.length ? html`<section class="card stagger notif-list">${shown.map(row)}</section>` : emptyState({ icon: 'bell', title: t('notif.empty'), body: t('notif.emptyBody') })}`}`;
}

act({
  openNotif: async (el) => { const n = await db.get('notifications', el.dataset.id); if (!n || n.userId !== state.user?.id) return; await N.markRead(n.id); if (n.link) go(n.link.replace(/^\//, '')); else await refresh(); },
  toggleRead: async (el) => { const n = await db.get('notifications', el.dataset.id); if (!n || n.userId !== state.user?.id) return; n.read = !n.read; await db.put('notifications', n); await refresh(); },
  delNotif: async (el) => { const n = await db.get('notifications', el.dataset.id); if (!n || n.userId !== state.user?.id) return; await db.del('notifications', n.id); await refresh(); },
  readAll: async () => { await N.markAllRead(state.user.id); toast(t('notif.allRead'), 'success'); await refresh(); },
  clearRead: async () => { const l = await db.where('notifications', (n) => n.userId === state.user.id && n.read); await Promise.all(l.map((n) => db.del('notifications', n.id))); toast(t('notif.cleared', { n: l.length }), 'success'); await refresh(); }
});
onChange({
  notifPref: async (el) => { const g = el.name.replace(/^p_/, ''); const notif = { ...(state.user.prefs?.notif || {}), [g]: el.checked }; await updateProfile(state.user.id, { prefs: { ...state.user.prefs, notif } }); toast(t('common.saved'), 'success'); }
});
for (const r of ['student', 'seller', 'admin']) defineRoutes(r, { notifications: page });
