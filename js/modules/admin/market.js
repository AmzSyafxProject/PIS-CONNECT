import { html, raw } from '../../components/html.js';
import { icon } from '../../components/icons.js';
import { pageHeader, chips, emptyState, back, field, kv, demoTag, productVisual } from '../../components/ui.js';
import { vs, searchBox, chipAttrs } from '../../components/viewstate.js';
import { act, onForm } from '../../components/actions.js';
import { openModal, closeModal, confirmDialog } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { t } from '../../i18n/index.js';
import { href } from '../../router.js';
import { db } from '../../services/database.service.js';
import { refresh, state } from '../../state.js';
import * as M from '../market/market.service.js';
import { orderBadge, refundBadge, orderTimeline, itemsList, totals } from '../market/shared.js';
import { CAT_EMOJI } from '../../utils/constants.js';
import { by, matches } from '../../utils/helpers.js';
import { money, fmtDateTime, timeAgo } from '../../utils/formatting.js';
import { validate, showErrors, formData } from '../../utils/validation.js';

const vTone = { verified: 'ok', pending: 'warn', rejected: 'danger' };
const reasonModal = (title, kind, id) => openModal({ title, size: 'sm', body: html`<form data-form="reasonSave" data-kind=${kind} data-id=${id} novalidate>${field({ name: 'reason', label: t('aduan.reason'), type: 'textarea', required: true, attrs: 'maxlength="200"' })}<div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" type="button" data-act="closeModal">${t('common.cancel')}</button><button class="btn btn-danger" type="submit">${t('common.confirm')}</button></div></form>` });

export async function sellersPage() {
  const s = vs('ad_s', { st: 'pending', q: '' });
  const all = (await db.where('users', (u) => u.role === 'seller' && u.status !== 'deleted')).sort(by((u) => u.submittedAt || u.createdAt, -1));
  const rows = all.filter((u) => (s.st === 'all' || (u.verification || 'pending') === s.st) && matches(s.q, u.store?.name, u.name, u.email));
  const cnt = (k) => all.filter((u) => k === 'all' || (u.verification || 'pending') === k).length;
  return html`${pageHeader({ title: t('nav.sellers'), sub: t('admin.sellersSub') })}<div class="toolbar">${searchBox('ad_s', 'q', s.q, t('common.search'))}${chips(['pending', 'verified', 'rejected', 'all'].map((k) => ({ value: k, label: `${k === 'all' ? t('common.all') : t('ver.' + k)} (${cnt(k)})` })), s.st, 'vset', raw(chipAttrs('ad_s', 'st')))}</div>
    ${rows.length ? html`<div class="stack stagger">${rows.map((u) => html`<article class="card card-pad"><div class="row between" style="align-items:flex-start"><div class="row" style="gap:12px;flex-wrap:nowrap"><span class="avatar" style="background:var(--market-soft);color:var(--market)">${icon('store', 'sm')}</span><div><b>${u.store?.name}</b> ${demoTag(u)}<div class="muted small">${u.name} · ${u.email} · ${u.phone || '—'}</div><div class="muted xs">${t('pcat.' + (u.store?.category || 'others'))} · ${t('admin.applied', { when: timeAgo(u.submittedAt || u.createdAt) })}</div></div></div><span class="badge ${vTone[u.verification || 'pending']}">${t('ver.' + (u.verification || 'pending'))}</span></div>
      ${u.store?.description ? html`<p class="small" style="margin:10px 0">${u.store.description}</p>` : ''}${u.verifyNote ? html`<p class="small muted">${t('admin.note')}: ${u.verifyNote}</p>` : ''}
      <div class="row" style="margin-top:10px">${u.verification !== 'verified' ? html`<button class="btn btn-market btn-sm" data-act="verSeller" data-id=${u.id}>${icon('check', 'sm')} ${t('admin.approve')}</button>` : ''}${u.verification !== 'rejected' ? html`<button class="btn btn-ghost btn-sm" style="color:var(--danger)" data-act="rejSeller" data-id=${u.id}>${icon('x', 'sm')} ${t('admin.reject')}</button>` : ''}<a class="btn btn-ghost btn-sm" href=${href('student', 'market', 'seller', u.id)}>${icon('eye', 'sm')} ${t('seller.viewPublic')}</a></div></article>`)}</div>` : emptyState({ icon: 'shield', title: t('admin.noSellers'), body: t('empty.body') })}`;
}

const prodCard = (p, uMap) => html`<article class="card card-pad"><div class="row" style="gap:14px;flex-wrap:nowrap;align-items:flex-start"><div style="width:84px;flex:none">${productVisual(p)}</div><div class="grow"><div class="row between"><b>${p.name}</b><span class="badge ${p.status === 'approved' ? 'ok' : p.status === 'pending' ? 'warn' : 'danger'}">${t('ps.' + p.status)}</span></div><div class="muted small">${uMap[p.sellerId]?.store?.name || '—'} · ${CAT_EMOJI[p.category]} ${t('pcat.' + p.category)} · ${money(p.price)} ${demoTag(p)}</div><p class="small clamp-2">${p.desc}</p>
  ${p.reported?.length ? html`<div class="banner danger small" style="margin:8px 0">${icon('flag', 'sm')}<div><b>${t('admin.reportsN', { n: p.reported.length })}</b>${p.reported.slice(0, 3).map((r) => html`<div>• ${r.reason}</div>`)}</div></div>` : ''}${p.modNote ? html`<div class="small muted">${t('admin.note')}: ${p.modNote}</div>` : ''}
  <div class="row" style="margin-top:8px">${p.status !== 'approved' ? html`<button class="btn btn-market btn-sm" data-act="modProd" data-id=${p.id} data-d="approved">${icon('check', 'sm')} ${t('admin.approve')}</button>` : ''}${p.status !== 'rejected' ? html`<button class="btn btn-ghost btn-sm" style="color:var(--danger)" data-act="rejProd" data-id=${p.id}>${icon('x', 'sm')} ${p.status === 'approved' ? t('admin.takeDown') : t('admin.reject')}</button>` : ''}${p.reported?.length ? html`<button class="btn btn-soft btn-sm" data-act="dismissRep" data-id=${p.id}>${t('admin.dismissReports')}</button>` : ''}<a class="btn btn-ghost btn-sm" href=${href('student', 'market', 'product', p.id)}>${icon('eye', 'sm')}</a><button class="btn btn-ghost btn-sm" style="color:var(--danger)" data-act="adminDelProd" data-id=${p.id}>${icon('trash', 'sm')}</button></div></div></div></article>`;

export async function productsPage() {
  const s = vs('ad_p', { st: 'all', q: '' });
  const [all, users] = await Promise.all([db.all('products'), db.all('users')]); const uMap = Object.fromEntries(users.map((u) => [u.id, u]));
  const f = { all: () => true, pending: (p) => p.status === 'pending', approved: (p) => p.status === 'approved', rejected: (p) => p.status === 'rejected', reported: (p) => p.reported?.length > 0 };
  const rows = all.filter(f[s.st]).filter((p) => matches(s.q, p.name, uMap[p.sellerId]?.store?.name)).sort(by((p) => p.createdAt, -1));
  return html`${pageHeader({ title: t('nav.products'), sub: t('admin.productsSub') })}<div class="toolbar">${searchBox('ad_p', 'q', s.q, t('common.search'))}${chips(Object.keys(f).map((k) => ({ value: k, label: `${k === 'all' ? t('common.all') : k === 'reported' ? t('admin.reported') : t('ps.' + k)} (${all.filter(f[k]).length})` })), s.st, 'vset', raw(chipAttrs('ad_p', 'st')))}</div>
    ${rows.length ? html`<div class="stack stagger">${rows.map((p) => prodCard(p, uMap))}</div>` : emptyState({ icon: 'package', title: t('admin.noProducts'), body: t('empty.body') })}`;
}
export async function moderationPage() {
  const [all, users] = await Promise.all([db.all('products'), db.all('users')]); const uMap = Object.fromEntries(users.map((u) => [u.id, u]));
  const reported = all.filter((p) => p.reported?.length), pending = all.filter((p) => p.status === 'pending');
  const sec = (title, ic, list) => html`<section style="margin-bottom:24px"><h2 style="margin-bottom:12px">${icon(ic)} ${title} (${list.length})</h2>${list.length ? html`<div class="stack stagger">${list.map((p) => prodCard(p, uMap))}</div>` : html`<p class="muted small card card-pad">${t('admin.queueEmpty')}</p>`}</section>`;
  return html`${pageHeader({ title: t('nav.moderation'), sub: t('admin.moderationSub') })}${sec(t('admin.reported'), 'flag', reported)}${sec(t('admin.pendingReview'), 'clock', pending)}`;
}

export async function ordersPage({ args }) {
  if (args[0]) return orderDetail(args[0]);
  const s = vs('ad_o', { st: 'all', q: '' });
  const [all, users] = await Promise.all([db.all('orders'), db.all('users')]); const uMap = Object.fromEntries(users.map((u) => [u.id, u]));
  const stats = ['all', 'pending', 'confirmed', 'preparing', 'ready', 'shipped', 'completed', 'cancelled'];
  const rows = all.filter((o) => (s.st === 'all' || o.status === s.st) && matches(s.q, o.id, o.studentName, uMap[o.sellerId]?.store?.name)).sort(by((o) => o.createdAt, -1));
  return html`${pageHeader({ title: t('nav.orders'), sub: t('admin.ordersSub') })}<div class="toolbar">${searchBox('ad_o', 'q', s.q, t('common.search'))}${chips(stats.map((k) => ({ value: k, label: `${k === 'all' ? t('common.all') : t('os.' + k)} (${all.filter((o) => k === 'all' || o.status === k).length})` })), s.st, 'vset', raw(chipAttrs('ad_o', 'st')))}</div>
    ${rows.length ? html`<div class="stack stagger">${rows.map((o) => html`<a class="card card-pad hover" href=${href('admin', 'orders', o.id)}><div class="row between"><div><b class="num">${o.id}</b> ${demoTag(o)}<div class="muted xs">${o.studentName} → ${uMap[o.sellerId]?.store?.name} · ${fmtDateTime(o.createdAt)}</div></div><div class="row" style="gap:8px">${refundBadge(o.refund)}${orderBadge(o.status)}</div></div><div class="row between" style="margin-top:8px"><span class="small muted">${o.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}</span><b>${money(o.total)}</b></div></a>`)}</div>` : emptyState({ icon: 'truck', title: t('seller.noOrders'), body: t('empty.body') })}`;
}
async function orderDetail(id) {
  const o = await db.get('orders', id); if (!o) return emptyState({ icon: 'search', title: t('err.404'), body: '', action: html`<a class="btn btn-primary" href=${href('admin', 'orders')}>${t('common.back')}</a>` });
  const seller = await db.get('users', o.sellerId);
  return html`${back(href('admin', 'orders'), t('nav.orders'))}<div class="split"><div class="stack"><section class="card card-pad"><div class="row between"><div><h1 class="num">${o.id}</h1><div class="muted small">${fmtDateTime(o.createdAt)} ${demoTag(o)}</div></div><div class="row" style="gap:8px">${refundBadge(o.refund)}${orderBadge(o.status)}</div></div><hr class="divider">${itemsList(o)}${totals(o)}<hr class="divider">${kv([[t('seller.buyer'), o.studentName], [t('nav.store'), seller?.store?.name], [t('market.method'), t('method.' + o.method)], [t('market.payment'), t('pay.' + o.payment)]])}</section>
    <section class="card card-pad"><div class="row">${M.canCancel(o, state.user) ? html`<button class="btn btn-ghost" style="color:var(--danger)" data-act="adminCancel" data-id=${o.id}>${t('market.cancelOrder')}</button>` : ''}${o.refund?.status === 'requested' ? html`<button class="btn btn-soft" data-act="adminRefund" data-id=${o.id} data-ok="1">${t('seller.approveRefund')}</button><button class="btn btn-ghost" data-act="adminRefund" data-id=${o.id} data-ok="0">${t('seller.declineRefund')}</button>` : ''}${!M.canCancel(o, state.user) && o.refund?.status !== 'requested' ? html`<span class="muted small">${t('admin.noActions')}</span>` : ''}</div></section></div><aside class="card card-pad sticky-card"><h2 style="margin-bottom:14px">${t('market.tracking')}</h2>${orderTimeline(o)}</aside></div>`;
}

act({
  verSeller: async (el) => { await M.verifySeller(state.user, el.dataset.id, true); toast(t('admin.sellerApproved'), 'success'); refresh(); },
  rejSeller: (el) => reasonModal(t('admin.rejectSeller'), 'seller', el.dataset.id),
  modProd: async (el) => { await M.moderateProduct(state.user, el.dataset.id, el.dataset.d); toast(t('common.saved'), 'success'); refresh(); },
  rejProd: (el) => reasonModal(t('admin.rejectProduct'), 'product', el.dataset.id),
  dismissRep: async (el) => { await M.dismissReports(state.user, el.dataset.id); toast(t('common.saved'), 'success'); refresh(); },
  adminDelProd: async (el) => { if (!(await confirmDialog({ message: t('seller.delProductConfirm'), danger: true, confirmLabel: t('common.delete') }))) return; await M.deleteProduct(state.user, el.dataset.id); toast(t('common.deleted'), 'success'); refresh(); },
  adminCancel: async (el) => { if (!(await confirmDialog({ message: t('market.cancelConfirm'), danger: true, confirmLabel: t('market.cancelOrder') }))) return; await M.cancelOrder(state.user, el.dataset.id, 'Cancelled by admin'); toast(t('seller.orderUpdated'), 'success'); refresh(); },
  adminRefund: async (el) => { await M.resolveRefund(state.user, el.dataset.id, el.dataset.ok === '1'); toast(t('seller.refundDone'), 'success'); refresh(); }
});
onForm({
  reasonSave: async (f) => {
    const d = formData(f); if (!showErrors(f, validate(d, { reason: ['required', ['min', 3]] }))) return;
    if (f.dataset.kind === 'seller') await M.verifySeller(state.user, f.dataset.id, false, d.reason); else await M.moderateProduct(state.user, f.dataset.id, 'rejected', d.reason);
    closeModal(); toast(t('common.saved'), 'success'); refresh();
  }
});
