import { html, raw } from '../../components/html.js';
import { icon } from '../../components/icons.js';
import { pageHeader, chips, emptyState, field, toggle, statCard, demoTag, avatar, kv, tabs } from '../../components/ui.js';
import { vs, searchBox, selectBox, chipAttrs } from '../../components/viewstate.js';
import { act, onForm } from '../../components/actions.js';
import { openModal, confirmDialog } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { barChart, lineChart, donutChart } from '../../components/charts.js';
import { t } from '../../i18n/index.js';
import { defineRoutes, href, go } from '../../router.js';
import { db, exportAll, importAll, validateBackup, getSettings } from '../../services/database.service.js';
import { platformStats, seriesByDay, logActivity } from '../../services/analytics.service.js';
import { raiseSecurityAlert, logout } from '../../services/auth.service.js';
import { refresh, state, setState } from '../../state.js';
import { campusPage } from './campus.js';
import { complaintsPage } from './complaints.js';
import { sellersPage, productsPage, moderationPage, ordersPage } from './market.js';
import { statusBadge, prioBadge } from '../aduan/shared.js';
import { COMPLAINT_CATS, COMPLAINT_STATUS } from '../../utils/constants.js';
import { by, matches, sum, download, toCSV, readFileText } from '../../utils/helpers.js';
import { money, fmtDateTime, timeAgo, fmtDate } from '../../utils/formatting.js';
import { validate, showErrors, formData } from '../../utils/validation.js';

async function overview() {
  const S = await platformStats(); const logs = (await db.all('logs')).sort(by((l) => l.at, -1)).slice(0, 6);
  const openC = S.complaintsAll.filter((c) => ['received', 'review', 'progress'].includes(c.status)).sort(by((c) => c.createdAt, -1)).slice(0, 4);
  const pendSel = S.users.filter((u) => u.role === 'seller' && u.verification === 'pending'); const pendProd = S.productsAll.filter((p) => p.status === 'pending'); const rep = S.productsAll.filter((p) => p.reported?.length);
  return html`${pageHeader({ title: t('nav.overview'), sub: t('admin.overviewSub') })}<div class="bento stagger">
    <div class="s3">${statCard({ label: t('admin.students'), value: S.students, ic: 'users', tone: 'indigo' })}</div><div class="s3">${statCard({ label: t('admin.sellers'), value: S.sellers, ic: 'store', tone: 'market' })}</div>
    <div class="s3">${statCard({ label: t('admin.openComplaints'), value: S.pending, sub: t('admin.resolvedN', { n: S.resolved }), ic: 'aduan', tone: 'aduan' })}</div><div class="s3">${statCard({ label: t('admin.gmv'), value: money(S.gmv), sub: t('admin.ordersN', { n: S.orders }), ic: 'wallet', tone: 'campus', money: true })}</div>
    <section class="card card-pad s6 tint-aduan"><div class="card-head"><h2>${icon('aduan')} ${t('admin.needsAttention')}</h2><a class="small strong" href=${href('admin', 'complaints')}>${t('common.viewAll')}</a></div>${openC.length ? openC.map((c) => html`<a class="list-row" href=${href('admin', 'complaints', c.id)}><div class="grow"><b class="small clamp-2">${c.title}</b><div class="muted xs">${c.id} · ${timeAgo(c.createdAt)}</div></div>${prioBadge(c)}${statusBadge(c.status)}</a>`) : html`<p class="muted small">${t('admin.noOpen')}</p>`}</section>
    <section class="card card-pad s6"><div class="card-head"><h2>${icon('flag')} ${t('admin.queues')}</h2></div><div class="stack">
      <a class="list-row" href=${href('admin', 'sellers')}>${icon('shield', 'sm')}<div class="grow small"><b>${t('admin.pendingSellers')}</b></div><span class="badge ${pendSel.length ? 'warn' : ''}">${pendSel.length}</span></a>
      <a class="list-row" href=${href('admin', 'moderation')}>${icon('package', 'sm')}<div class="grow small"><b>${t('admin.pendingProducts')}</b></div><span class="badge ${pendProd.length ? 'warn' : ''}">${pendProd.length}</span></a>
      <a class="list-row" href=${href('admin', 'moderation')}>${icon('flag', 'sm')}<div class="grow small"><b>${t('admin.reportedProducts')}</b></div><span class="badge ${rep.length ? 'danger' : ''}">${rep.length}</span></a></div></section>
    <section class="card card-pad s6"><div class="card-head"><h2>${icon('log')} ${t('admin.recentActivity')}</h2><a class="small strong" href=${href('admin', 'logs')}>${t('common.viewAll')}</a></div>${logs.map((l) => html`<div class="list-row"><span class="ico-circle">${icon('log', 'sm')}</span><div class="grow small"><b>${l.action}</b><div class="muted xs truncate">${l.userName} · ${l.details}</div></div><span class="muted xs">${timeAgo(l.at)}</span></div>`)}</section>
    <section class="card card-pad s6"><div class="card-head"><h2>${icon('megaphone')} ${t('admin.quick')}</h2></div><div class="grid-2"><a class="btn btn-soft" href=${href('admin', 'campus', 'announcements')}>${icon('megaphone', 'sm')} ${t('admin.ent.announcements')}</a><a class="btn btn-soft" href=${href('admin', 'campus', 'events')}>${icon('calendar', 'sm')} ${t('admin.ent.events')}</a><a class="btn btn-soft" href=${href('admin', 'analytics')}>${icon('chart', 'sm')} ${t('nav.analytics')}</a><a class="btn btn-soft" href=${href('admin', 'export')}>${icon('database', 'sm')} ${t('nav.export')}</a></div></section></div>`;
}

async function users() {
  const s = vs('ad_u', { q: '', role: 'all', st: 'all' });
  const all = (await db.all('users')).filter((u) => u.status !== 'deleted').sort(by((u) => u.createdAt, -1));
  const rows = all.filter((u) => (s.role === 'all' || u.role === s.role) && (s.st === 'all' || u.status === s.st) && matches(s.q, u.name, u.email, u.studentId, u.store?.name));
  return html`${pageHeader({ title: t('nav.users'), sub: t('admin.usersSub', { n: all.length }) })}<div class="toolbar">${searchBox('ad_u', 'q', s.q, t('common.search'))}${selectBox('ad_u', 'role', s.role, [{ value: 'all', label: t('admin.allRoles') }, ...['student', 'seller', 'admin'].map((r) => ({ value: r, label: t('role.' + r) }))], t('admin.role'))}${selectBox('ad_u', 'st', s.st, [{ value: 'all', label: t('admin.allStatus') }, { value: 'active', label: t('common.active') }, { value: 'suspended', label: t('admin.suspended') }], t('admin.status'))}</div>
    ${rows.length ? html`<div class="stack stagger">${rows.map((u) => html`<div class="card card-pad"><div class="row between" style="flex-wrap:nowrap"><div class="row" style="gap:12px;flex-wrap:nowrap;min-width:0">${avatar(u)}<div style="min-width:0"><b class="truncate">${u.name}</b> ${demoTag(u)}<div class="muted xs truncate">${u.email} · ${t('role.' + u.role)}${u.studentId ? ' · ' + u.studentId : ''}${u.store ? ' · ' + u.store.name : ''}</div></div></div>
      <div class="row" style="gap:6px;flex:none"><span class="badge ${u.status === 'active' ? 'ok' : 'danger'}">${u.status === 'active' ? t('common.active') : t('admin.suspended')}</span><button class="btn btn-ghost btn-sm" data-act="userView" data-id=${u.id} aria-label=${t('common.view')}>${icon('eye', 'sm')}</button>${u.id !== state.user.id ? html`<button class="btn btn-ghost btn-sm" data-act="userToggle" data-id=${u.id}>${u.status === 'active' ? t('admin.suspend') : t('admin.reactivate')}</button>` : ''}</div></div></div>`)}</div>` : emptyState({ icon: 'users', title: t('empty.title'), body: t('empty.body') })}`;
}

async function analytics() {
  const S = await platformStats(); const live = S.ordersAll.filter((o) => o.status !== 'cancelled');
  const byCat = COMPLAINT_CATS.map((c) => ({ label: t('cat.' + c), value: S.complaintsAll.filter((x) => x.category === c).length })).filter((x) => x.value);
  const byStatus = COMPLAINT_STATUS.map((s) => ({ label: t('st.' + s), value: S.complaintsAll.filter((x) => x.status === s).length }));
  const sellers = S.users.filter((u) => u.role === 'seller').map((u) => ({ label: (u.store?.name || u.name).slice(0, 10), value: Math.round(sum(live.filter((o) => o.sellerId === u.id), (o) => o.total)) })).sort(by((x) => x.value, -1)).slice(0, 6);
  const roles = ['student', 'seller', 'admin'].map((r) => ({ label: t('role.' + r), value: S.users.filter((u) => u.role === r && u.status !== 'deleted').length }));
  return html`${pageHeader({ title: t('nav.analytics'), sub: t('admin.analyticsSub') })}<p class="banner info small" style="margin-bottom:16px">${icon('info', 'sm')}<span>${t('admin.demoData', { n: S.demoCount, total: S.total })}</span></p>
    <div class="bento stagger"><section class="card card-pad s6"><div class="card-head"><h2>${t('admin.cmpTrend')}</h2></div>${lineChart(seriesByDay(S.complaintsAll, 14, (c) => c.createdAt), { color: '#F97316' })}</section>
    <section class="card card-pad s6"><div class="card-head"><h2>${t('admin.salesTrend')}</h2></div>${lineChart(seriesByDay(live, 14, (o) => o.createdAt, (o) => o.total), { color: '#10B981', fmt: (v) => 'RM ' + v })}</section>
    <section class="card card-pad s4"><div class="card-head"><h2>${t('admin.cmpByCat')}</h2></div>${donutChart(byCat, { label: t('nav.complaints') })}</section>
    <section class="card card-pad s4"><div class="card-head"><h2>${t('admin.cmpByStatus')}</h2></div>${barChart(byStatus, { color: '#4F46E5' })}</section>
    <section class="card card-pad s4"><div class="card-head"><h2>${t('admin.usersByRole')}</h2></div>${donutChart(roles, { label: t('nav.users') })}</section>
    <section class="card card-pad s12"><div class="card-head"><h2>${t('admin.topSellers')}</h2></div>${barChart(sellers, { color: '#0EA5E9', fmt: (v) => 'RM ' + v })}</section></div>`;
}

const logRows = (rows) => rows.map((l) => html`<div class="list-row"><span class="ico-circle ${l.audit ? 'warn' : ''}">${icon(l.audit ? 'lock' : 'log', 'sm')}</span><div class="grow" style="min-width:0"><div class="row between"><b class="small">${l.action}</b><span class="muted xs">${fmtDateTime(l.at)}</span></div><div class="muted xs">${l.userName} (${l.role}) · ${l.targetType}${l.targetId ? ' ' + l.targetId : ''}</div><div class="small">${l.details}</div></div></div>`);
async function logs({ audit }) {
  const ns = audit ? 'ad_au' : 'ad_lg'; const s = vs(ns, { q: '', role: 'all', n: 40 });
  const all = (await db.all('logs')).filter((l) => !audit || l.audit).sort(by((l) => l.at, -1));
  const rows = all.filter((l) => (s.role === 'all' || l.role === s.role) && matches(s.q, l.action, l.details, l.userName, l.targetId));
  return html`${pageHeader({ title: t(audit ? 'nav.audit' : 'nav.logs'), sub: t(audit ? 'admin.auditSub' : 'admin.logsSub'), actions: html`<button class="btn btn-ghost" data-act="exportLogs" data-audit=${audit ? '1' : ''}>${icon('download', 'sm')} CSV</button>` })}
    <div class="toolbar">${searchBox(ns, 'q', s.q, t('common.search'))}${selectBox(ns, 'role', s.role, [{ value: 'all', label: t('admin.allRoles') }, ...['student', 'seller', 'admin', 'system'].map((r) => ({ value: r, label: r === 'system' ? 'System' : t('role.' + r) }))], t('admin.role'))}<span class="muted small">${t('admin.records', { n: rows.length })}</span></div>
    ${rows.length ? html`<section class="card" style="padding:4px 16px">${logRows(rows.slice(0, s.n))}</section>${rows.length > s.n ? html`<div style="text-align:center;margin-top:14px"><button class="btn btn-ghost" data-act="vset" data-ns=${ns} data-k="n" data-v=${s.n + 40}>${t('common.loadMore')}</button></div>` : ''}` : emptyState({ icon: 'log', title: t('empty.title'), body: t('empty.body') })}`;
}

async function exportPage() {
  const stats = {}; for (const k of ['users', 'complaints', 'products', 'orders', 'announcements', 'logs', 'images']) stats[k] = (await db.all(k)).length;
  return html`${pageHeader({ title: t('nav.export'), sub: t('admin.exportSub') })}<div class="bento"><section class="card card-pad s6"><h3>${icon('download')} ${t('admin.export')}</h3><p class="muted small">${t('admin.exportHint')}</p><div class="row" style="margin:12px 0"><button class="btn btn-primary" data-act="exportJson">${icon('download', 'sm')} ${t('admin.exportJson')}</button><button class="btn btn-ghost" data-act="exportCsv" data-s="complaints">CSV · ${t('nav.complaints')}</button><button class="btn btn-ghost" data-act="exportCsv" data-s="orders">CSV · ${t('nav.orders')}</button><button class="btn btn-ghost" data-act="exportCsv" data-s="users">CSV · ${t('nav.users')}</button></div>${kv(Object.entries(stats).map(([k, v]) => [k, v]))}</section>
    <section class="card card-pad s6"><h3>${icon('upload')} ${t('admin.import')}</h3><p class="muted small">${t('admin.importHint')}</p><form class="stack" data-form="importBackup" novalidate style="margin-top:12px"><div class="field"><input class="input" type="file" name="file" accept="application/json,.json" aria-label=${t('admin.import')}><div class="err" data-err="file" role="alert"></div></div><button class="btn btn-danger" type="submit">${icon('upload', 'sm')} ${t('admin.importRun')}</button></form>
      <hr class="divider"><h3>${icon('refresh')} ${t('demo.reset')}</h3><p class="muted small">${t('demo.resetMsg')}</p><button class="btn btn-ghost" data-act="resetDemo" style="margin-top:8px">${t('demo.reset')}</button></section></div>`;
}

async function settings() {
  const st = await getSettings();
  return html`${pageHeader({ title: t('nav.settings'), sub: t('admin.settingsSub') })}<div class="split rev"><form class="card card-pad stack" data-form="saveSettings" novalidate>
    <h3>${t('admin.market')}</h3><div class="grid-2">${field({ name: 'deliveryFee', label: t('admin.deliveryFee'), type: 'number', value: st.deliveryFee, attrs: 'min="0" max="50" step="0.5"' })}${field({ name: 'freeDeliveryOver', label: t('admin.freeOver'), type: 'number', value: st.freeDeliveryOver, attrs: 'min="0" max="500" step="1"' })}</div>
    <h3>${t('admin.security')}</h3>${field({ name: 'sessionTimeoutMin', label: t('admin.timeout'), type: 'number', value: st.sessionTimeoutMin, attrs: 'min="5" max="240" step="1"' })}${toggle('allowRegistration', t('admin.allowReg'), st.allowRegistration)}${toggle('allowAnonymous', t('admin.allowAnon'), st.allowAnonymous)}${toggle('maintenance', t('admin.maintenance'), st.maintenance, t('admin.maintenanceHint'))}
    <h3>${t('admin.banner')}</h3>${field({ name: 'banner', label: t('admin.bannerText'), value: st.banner || '', attrs: 'maxlength="160"', hint: t('admin.bannerHint') })}<div class="row" style="justify-content:flex-end"><button class="btn btn-primary" type="submit">${t('common.save')}</button></div></form>
    <aside class="card card-pad"><h3>${icon('shield')} ${t('admin.secTest')}</h3><p class="muted small">${t('admin.secTestHint')}</p><button class="btn btn-ghost" data-act="simSuspicious" style="margin-top:10px">${icon('alert', 'sm')} ${t('admin.simulate')}</button></aside></div>`;
}

const csvOf = {
  complaints: (r) => [['id', 'title', 'category', 'status', 'priority', 'location', 'anonymous', 'supporters', 'created'], ...r.map((c) => [c.id, c.title, c.category, c.status, c.adminPriority || c.priority, c.location, c.anonymous ? 'yes' : 'no', c.supporters.length, new Date(c.createdAt).toISOString()])],
  orders: (r) => [['id', 'buyer', 'seller', 'status', 'method', 'payment', 'subtotal', 'discount', 'delivery', 'total', 'created'], ...r.map((o) => [o.id, o.studentName, o.sellerId, o.status, o.method, o.payment, o.subtotal, o.discount, o.delivery, o.total, new Date(o.createdAt).toISOString()])],
  users: (r) => [['id', 'name', 'email', 'role', 'status', 'created'], ...r.filter((u) => u.status !== 'deleted').map((u) => [u.id, u.name, u.email, u.role, u.status, new Date(u.createdAt).toISOString()])]
};
act({
  userView: async (el) => { const u = await db.get('users', el.dataset.id); openModal({ title: u.name, body: html`${kv([[t('f.email'), u.email], [t('admin.role'), t('role.' + u.role)], [t('admin.status'), u.status], [t('f.phone'), u.phone || '—'], u.studentId ? [t('f.studentId'), u.studentId] : null, u.course ? [t('f.course'), u.course] : null, u.store ? [t('f.storeName'), u.store.name] : null, [t('profile.memberSince'), fmtDate(u.createdAt)]])}` }); },
  userToggle: async (el) => {
    const u = await db.get('users', el.dataset.id); const susp = u.status === 'active';
    if (susp && !(await confirmDialog({ message: t('admin.suspendConfirm', { name: u.name }), danger: true, confirmLabel: t('admin.suspend') }))) return;
    u.status = susp ? 'suspended' : 'active'; await db.put('users', u); await logActivity({ action: susp ? 'user.suspend' : 'user.reactivate', targetType: 'user', targetId: u.id, details: u.email, audit: true }); toast(t('common.saved'), 'success'); refresh();
  },
  exportJson: async () => { download(`pis-connect-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await exportAll())); await logActivity({ action: 'data.export', targetType: 'system', details: 'Full JSON backup', audit: true }); },
  exportCsv: async (el) => { const rows = await db.all(el.dataset.s); download(`pis-${el.dataset.s}.csv`, toCSV(csvOf[el.dataset.s](rows)), 'text/csv'); await logActivity({ action: 'data.export', targetType: 'system', details: `CSV ${el.dataset.s}`, audit: true }); },
  exportLogs: async (el) => { const rows = (await db.all('logs')).filter((l) => !el.dataset.audit || l.audit).sort(by((l) => l.at, -1)); download(`pis-${el.dataset.audit ? 'audit' : 'logs'}.csv`, toCSV([['time', 'user', 'role', 'action', 'target', 'details'], ...rows.map((l) => [new Date(l.at).toISOString(), l.userName, l.role, l.action, `${l.targetType} ${l.targetId}`, l.details])]), 'text/csv'); },
  simSuspicious: async () => { await raiseSecurityAlert('Simulated suspicious activity (admin test)'); toast(t('admin.simDone'), 'success'); }
});
onForm({
  saveSettings: async (f) => {
    const d = formData(f); if (!showErrors(f, validate(d, { deliveryFee: ['required', 'number', ['gte', 0]], freeDeliveryOver: ['required', 'number', ['gte', 0]], sessionTimeoutMin: ['required', 'int', ['gte', 5], ['lte', 240]], banner: [['max', 160]] }))) return;
    const next = { ...(await getSettings()), id: 'settings', deliveryFee: Number(d.deliveryFee), freeDeliveryOver: Number(d.freeDeliveryOver), sessionTimeoutMin: Number(d.sessionTimeoutMin), allowRegistration: !!d.allowRegistration, allowAnonymous: !!d.allowAnonymous, maintenance: !!d.maintenance, banner: (d.banner || '').trim() };
    await db.put('meta', next); setState({ settings: next }); await logActivity({ action: 'settings.update', targetType: 'system', details: 'Platform settings updated', audit: true }); toast(t('common.saved'), 'success'); refresh();
  },
  importBackup: async (f) => {
    const file = f.elements.file.files[0]; const errs = {};
    if (!file) errs.file = t('v.required'); else if (!/\.json$/i.test(file.name) && file.type !== 'application/json') errs.file = t('admin.badFile'); else if (file.size > 40 * 1024 * 1024) errs.file = t('admin.fileBig');
    if (!showErrors(f, errs)) return;
    let data; try { data = JSON.parse(await readFileText(file)); } catch { showErrors(f, { file: t('admin.badJson') }); return; }
    if (!validateBackup(data)) { showErrors(f, { file: t('err.badBackup') }); return; }
    if (!(await confirmDialog({ message: t('admin.importConfirm'), danger: true, confirmLabel: t('admin.importRun') }))) return;
    await importAll(data); await logout('import'); toast(t('admin.importDone'), 'success'); go('auth/login');
  }
});
defineRoutes('admin', { overview, users, analytics, logs: () => logs({ audit: false }), audit: () => logs({ audit: true }), export: exportPage, settings, campus: campusPage, complaints: complaintsPage, sellers: sellersPage, products: productsPage, moderation: moderationPage, orders: ordersPage });
void chips; void chipAttrs; void tabs;
