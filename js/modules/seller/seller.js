import { html, raw } from '../../components/html.js';
import { icon } from '../../components/icons.js';
import { pageHeader, chips, emptyState, back, field, toggle, opts, productVisual, stars, statCard, demoTag, kv, imgUpload, tabs } from '../../components/ui.js';
import { vs, searchBox, selectBox, chipAttrs } from '../../components/viewstate.js';
import { act, onForm, onChange } from '../../components/actions.js';
import { openModal, closeModal, confirmDialog } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { barChart, lineChart } from '../../components/charts.js';
import { t } from '../../i18n/index.js';
import { defineRoutes, href, go } from '../../router.js';
import { db } from '../../services/database.service.js';
import { saveImage, deleteImage } from '../../services/storage.service.js';
import { updateProfile } from '../../services/auth.service.js';
import { seriesByDay } from '../../services/analytics.service.js';
import { refresh, state } from '../../state.js';
import * as M from '../market/market.service.js';
import { orderBadge, refundBadge, orderTimeline, itemsList, totals } from '../market/shared.js';
import { PRODUCT_CATS, CAT_EMOJI } from '../../utils/constants.js';
import { by, matches, sum, ymd } from '../../utils/helpers.js';
import { money, fmtDateTime, fmtDate, fmtCountdown, timeAgo } from '../../utils/formatting.js';
import { validate, showErrors, formData } from '../../utils/validation.js';

const mineProducts = async (u) => (await db.where('products', (p) => p.sellerId === u.id)).sort(by((p) => p.createdAt, -1));
const mineOrders = async (u) => (await db.where('orders', (o) => o.sellerId === u.id)).sort(by((o) => o.createdAt, -1));
const verifyBanner = (u) => u.verification === 'verified' ? '' : html`<div class="banner ${u.verification === 'rejected' ? 'danger' : 'warn'}" style="margin-bottom:16px">${icon(u.verification === 'rejected' ? 'alert' : 'clock', 'sm')}<div><b>${t('ver.' + (u.verification || 'pending'))}</b><div class="small">${u.verification === 'rejected' ? t('seller.rejectedMsg', { reason: u.verifyNote || '—' }) : t('seller.pendingMsg')}</div></div></div>`;
const psTone = { approved: 'ok', pending: 'warn', rejected: 'danger', suspended: 'danger' };

async function dashboard({ user }) {
  const [prods, orders, reviews] = await Promise.all([mineProducts(user), mineOrders(user), db.where('reviews', (r) => r.sellerId === user.id)]);
  const live = orders.filter((o) => o.status !== 'cancelled'); const done = orders.filter((o) => o.status === 'completed');
  const pending = orders.filter((o) => o.status === 'pending'); const avg = reviews.length ? sum(reviews, (r) => r.rating) / reviews.length : 0;
  const series = seriesByDay(live, 14, (o) => o.createdAt, (o) => o.total);
  const top = [...prods].sort(by((p) => p.sold || 0, -1)).slice(0, 5).map((p) => ({ label: p.name.slice(0, 10), value: p.sold || 0 }));
  const low = prods.filter((p) => p.status === 'approved' && p.stock <= 5);
  return html`${verifyBanner(user)}${pageHeader({ title: t('nav.dashboard'), sub: user.store?.name, actions: html`<a class="btn btn-market" href=${href('seller', 'products', 'new')}>${icon('plus', 'sm')} ${t('seller.addProduct')}</a>` })}
    <div class="bento stagger"><div class="s3">${statCard({ label: t('seller.revenue'), value: money(sum(done, (o) => o.total)), sub: t('seller.completedOrders', { n: done.length }), ic: 'wallet', tone: 'market', money: true })}</div>
    <div class="s3">${statCard({ label: t('seller.pendingOrders'), value: pending.length, sub: t('seller.needsAction'), ic: 'truck', tone: 'aduan' })}</div>
    <div class="s3">${statCard({ label: t('seller.products'), value: prods.length, sub: t('seller.liveN', { n: prods.filter((p) => p.status === 'approved' && p.available).length }), ic: 'package', tone: 'indigo' })}</div>
    <div class="s3"><div class="card card-pad stat"><div class="lbl">${icon('star', 'sm')} ${t('seller.rating')}</div><div class="val">${avg ? avg.toFixed(1) : '—'}</div><div class="sub">${t('seller.reviewsN', { n: reviews.length })}</div></div></div>
    <section class="card card-pad s8"><div class="card-head"><h2>${icon('chart')} ${t('seller.sales14')}</h2>${demoTag(live[0])}</div>${lineChart(series, { color: '#10B981', fmt: (v) => 'RM ' + v })}</section>
    <section class="card card-pad s4"><div class="card-head"><h2>${icon('trophy')} ${t('seller.topProducts')}</h2></div>${barChart(top, { color: '#10B981' })}</section>
    <section class="card card-pad s6"><div class="card-head"><h2>${icon('truck')} ${t('seller.recentOrders')}</h2><a class="small strong" href=${href('seller', 'orders')}>${t('common.viewAll')}</a></div>${orders.length ? orders.slice(0, 4).map((o) => html`<a class="list-row" href=${href('seller', 'orders', o.id)}><div class="grow"><b class="small num">${o.id}</b><div class="muted xs">${o.studentName} · ${timeAgo(o.createdAt)}</div></div><b class="small">${money(o.total)}</b>${orderBadge(o.status)}</a>`) : html`<p class="muted small">${t('seller.noOrders')}</p>`}</section>
    <section class="card card-pad s6"><div class="card-head"><h2>${icon('alert')} ${t('seller.lowStock')}</h2></div>${low.length ? low.map((p) => html`<div class="list-row"><div class="grow small"><b>${p.name}</b><div class="${p.stock ? 'stock-low' : 'stock-out'} xs">${p.stock ? t('market.lowStock', { n: p.stock }) : t('market.outOfStock')}</div></div><button class="btn btn-soft btn-sm" data-act="stock" data-id=${p.id} data-d="10">+10</button></div>`) : html`<p class="muted small">${t('seller.stockOk')}</p>`}</section></div>`;
}

async function products({ user, args }) {
  if (args[0] === 'new' || args[0] === 'edit') return productForm(user, args[1]);
  const s = vs('sp', { q: '', st: 'all' });
  const all = await mineProducts(user);
  const list = all.filter((p) => matches(s.q, p.name, p.category) && (s.st === 'all' || p.status === s.st || (s.st === 'low' && p.stock <= 5)));
  return html`${verifyBanner(user)}${pageHeader({ title: t('nav.products'), sub: t('seller.productsSub'), actions: html`<a class="btn btn-market" href=${href('seller', 'products', 'new')}>${icon('plus', 'sm')} ${t('seller.addProduct')}</a>` })}
    <div class="toolbar">${searchBox('sp', 'q', s.q, t('seller.searchProducts'))}${chips(['all', 'approved', 'pending', 'rejected', 'low'].map((v) => ({ value: v, label: v === 'all' ? t('common.all') : v === 'low' ? t('seller.lowStock') : t('ps.' + v) })), s.st, 'vset', raw(chipAttrs('sp', 'st')))}</div>
    ${list.length ? html`<div class="stack stagger">${list.map((p) => html`<article class="card card-pad"><div class="row" style="gap:14px;flex-wrap:nowrap;align-items:flex-start"><div style="width:84px;flex:none">${productVisual(p)}</div><div class="grow"><div class="row between"><b>${p.name}</b><span class="badge ${psTone[p.status]}">${t('ps.' + p.status)}</span></div>
      <div class="muted small">${CAT_EMOJI[p.category]} ${t('pcat.' + p.category)} · ${money(p.price)}${M.effectivePrice(p) !== p.price ? html` → <b style="color:var(--aduan)">${money(M.effectivePrice(p))}</b>` : ''} · ${t('market.sold', { n: p.sold || 0 })} ${demoTag(p)}</div>
      ${p.status === 'rejected' && p.modNote ? html`<div class="small" style="color:var(--danger)">${t('seller.rejectReason')}: ${p.modNote}</div>` : ''}
      <div class="row" style="margin-top:10px;gap:8px"><div class="qty"><button data-act="stock" data-id=${p.id} data-d="-1" aria-label="−">−</button><span>${p.stock}</span><button data-act="stock" data-id=${p.id} data-d="1" aria-label="+">+</button></div>
      <label class="row small" style="gap:6px"><span class="switch"><input type="checkbox" ${p.available ? raw('checked') : ''} data-change="toggleAvail" data-id=${p.id} aria-label=${t('seller.available')}><span></span></span>${t('seller.available')}</label>
      <a class="btn btn-ghost btn-sm" href=${href('seller', 'products', 'edit', p.id)}>${icon('edit', 'sm')} ${t('common.edit')}</a><button class="btn btn-ghost btn-sm" style="color:var(--danger)" data-act="delProduct" data-id=${p.id}>${icon('trash', 'sm')} ${t('common.delete')}</button></div></div></div></article>`)}</div>` : emptyState({ icon: 'package', title: t('seller.noProducts'), body: t('seller.noProductsBody'), action: html`<a class="btn btn-market" href=${href('seller', 'products', 'new')}>${t('seller.addProduct')}</a>` })}`;
}
async function productForm(user, id) {
  const p = id ? await db.get('products', id) : null;
  if (id && (!p || p.sellerId !== user.id)) return emptyState({ icon: 'search', title: t('err.404'), body: '', action: html`<a class="btn btn-primary" href=${href('seller', 'products')}>${t('common.back')}</a>` });
  return html`${back(href('seller', 'products'), t('nav.products'))}${pageHeader({ title: p ? t('seller.editProduct') : t('seller.addProduct') })}
    <form class="card card-pad stack" style="max-width:720px" data-form="productSave" data-id=${p?.id || ''} novalidate>
      ${p?.status === 'approved' ? html`<p class="banner info small">${icon('info', 'sm')}<span>${t('seller.editNote')}</span></p>` : html`<p class="banner info small">${icon('info', 'sm')}<span>${t('seller.moderationNote')}</span></p>`}
      ${field({ name: 'name', label: t('f.productName'), value: p?.name || '', required: true, attrs: 'maxlength="80"' })}
      ${field({ name: 'desc', label: t('f.description'), type: 'textarea', value: p?.desc || '', required: true, attrs: 'maxlength="600"' })}
      <div class="grid-2">${field({ name: 'price', label: t('f.price'), type: 'number', value: p?.price ?? '', required: true, attrs: 'min="0.1" step="0.01" max="9999"' })}${field({ name: 'stock', label: t('f.stock'), type: 'number', value: p?.stock ?? '', required: true, attrs: 'min="0" step="1" max="99999"' })}</div>
      ${field({ name: 'category', label: t('f.category'), type: 'select', value: p?.category || 'food', options: PRODUCT_CATS.map((c) => ({ value: c, label: `${CAT_EMOJI[c]} ${t('pcat.' + c)}` })) })}
      ${p?.imageIds?.length ? html`<div class="field"><span class="label">${t('seller.currentImages')}</span><div class="preview-row">${p.imageIds.map((i) => html`<label class="thumb-check"><img data-img=${i} alt=""><input type="checkbox" name="keepImages[]" value=${i} checked> ${t('seller.keep')}</label>`)}</div></div>` : ''}
      <div class="field"><span class="label">${t('seller.images')}</span>${imgUpload('images', { multiple: true, maxFiles: 4, label: t('seller.addImages') })}</div>
      ${toggle('available', t('seller.available'), p ? p.available : true)}
      <div class="row" style="justify-content:flex-end"><a class="btn btn-ghost" href=${href('seller', 'products')}>${t('common.cancel')}</a><button class="btn btn-market" type="submit">${p ? t('common.save') : t('seller.submitReview')}</button></div></form>`;
}

async function orders({ user, args }) {
  if (args[0]) return orderDetail(user, args[0]);
  const s = vs('so', { tab: 'pending', q: '' });
  const all = await mineOrders(user);
  const groups = { pending: (o) => o.status === 'pending', active: (o) => ['confirmed', 'preparing', 'shipped', 'ready'].includes(o.status), completed: (o) => o.status === 'completed', cancelled: (o) => o.status === 'cancelled', refunds: (o) => o.refund?.status === 'requested', all: () => true };
  const rows = all.filter(groups[s.tab]).filter((o) => matches(s.q, o.id, o.studentName));
  return html`${pageHeader({ title: t('nav.orders'), sub: t('seller.ordersSub') })}<div class="toolbar">${searchBox('so', 'q', s.q, t('seller.searchOrders'))}${chips(Object.keys(groups).map((k) => ({ value: k, label: `${k === 'refunds' ? t('seller.refunds') : t('ordtab.' + k)} (${all.filter(groups[k]).length})` })), s.tab, 'vset', raw(chipAttrs('so', 'tab')))}</div>
    ${rows.length ? html`<div class="stack stagger">${rows.map((o) => {
      const flow = M.flowFor(o); const next = flow[flow.indexOf(o.status) + 1];
      return html`<article class="card card-pad"><div class="row between"><div><a href=${href('seller', 'orders', o.id)}><b class="num">${o.id}</b></a> ${demoTag(o)}<div class="muted xs">${o.studentName} · ${fmtDateTime(o.createdAt)} · ${t('method.' + o.method)}</div></div><div class="row" style="gap:8px">${refundBadge(o.refund)}${orderBadge(o.status)}</div></div>
        <div class="small" style="margin:10px 0">${o.items.map((i) => `${i.emoji} ${i.name} ×${i.qty}`).join(' · ')}</div>
        <div class="row between"><b>${money(o.total)}</b><div class="row" style="gap:8px">${o.status === 'pending' ? html`<button class="btn btn-ghost btn-sm" style="color:var(--danger)" data-act="sCancel" data-id=${o.id}>${t('seller.reject')}</button>` : ''}
          ${next && o.status !== 'completed' && !(['ready', 'shipped'].includes(o.status)) ? html`<button class="btn btn-market btn-sm" data-act="advance" data-id=${o.id} data-to=${next}>${o.status === 'pending' ? t('seller.accept') : t('seller.markAs', { s: t('os.' + next) })}</button>` : ''}
          ${['ready', 'shipped'].includes(o.status) ? html`<span class="muted xs">${t('seller.awaitBuyer')}</span>` : ''}
          ${o.refund?.status === 'requested' ? html`<button class="btn btn-soft btn-sm" data-act="refundOk" data-id=${o.id}>${t('seller.approveRefund')}</button><button class="btn btn-ghost btn-sm" data-act="refundNo" data-id=${o.id}>${t('seller.declineRefund')}</button>` : ''}</div></div></article>`; })}</div>` : emptyState({ icon: 'truck', title: t('seller.noOrders'), body: t('empty.body') })}`;
}
async function orderDetail(user, id) {
  const o = await db.get('orders', id);
  if (!o || o.sellerId !== user.id) return emptyState({ icon: 'search', title: t('err.404'), body: '', action: html`<a class="btn btn-primary" href=${href('seller', 'orders')}>${t('common.back')}</a>` });
  const flow = M.flowFor(o); const next = flow[flow.indexOf(o.status) + 1];
  return html`${back(href('seller', 'orders'), t('nav.orders'))}<div class="split"><div class="stack"><section class="card card-pad"><div class="row between"><div><h1 class="num">${o.id}</h1><div class="muted small">${fmtDateTime(o.createdAt)} ${demoTag(o)}</div></div><div class="row" style="gap:8px">${refundBadge(o.refund)}${orderBadge(o.status)}</div></div><hr class="divider">${itemsList(o)}${totals(o)}<hr class="divider">
    ${kv([[t('seller.buyer'), o.studentName], [t('market.method'), t('method.' + o.method)], o.method === 'delivery' ? [t('market.address'), o.address] : null, [t('f.phone'), o.phone || '—'], [t('market.payment'), t('pay.' + o.payment)]])}</section>
    <section class="card card-pad"><div class="row">${o.status === 'pending' ? html`<button class="btn btn-ghost" style="color:var(--danger)" data-act="sCancel" data-id=${o.id}>${t('seller.reject')}</button>` : ''}${next && o.status !== 'completed' && !['ready', 'shipped'].includes(o.status) ? html`<button class="btn btn-market" data-act="advance" data-id=${o.id} data-to=${next}>${o.status === 'pending' ? t('seller.accept') : t('seller.markAs', { s: t('os.' + next) })}</button>` : ''}${o.refund?.status === 'requested' ? html`<button class="btn btn-soft" data-act="refundOk" data-id=${o.id}>${t('seller.approveRefund')}</button><button class="btn btn-ghost" data-act="refundNo" data-id=${o.id}>${t('seller.declineRefund')}</button>` : ''}</div></section></div>
    <aside class="card card-pad sticky-card"><h2 style="margin-bottom:14px">${t('market.tracking')}</h2>${orderTimeline(o)}</aside></div>`;
}

async function promos({ user }) {
  const s = vs('spm', { tab: 'products' });
  const [prods, vouchers] = await Promise.all([mineProducts(user), db.where('vouchers', (v) => v.sellerId === user.id)]);
  const approved = prods.filter((p) => p.status === 'approved');
  return html`${verifyBanner(user)}${pageHeader({ title: t('nav.promos'), sub: t('seller.promosSub'), actions: s.tab === 'vouchers' ? html`<button class="btn btn-market" data-act="voucherForm">${icon('plus', 'sm')} ${t('seller.newVoucher')}</button>` : '' })}
    <div class="toolbar">${chips([{ value: 'products', label: t('seller.salesFlash') }, { value: 'vouchers', label: `${t('seller.vouchers')} (${vouchers.length})` }], s.tab, 'vset', raw(chipAttrs('spm', 'tab')))}</div>
    ${s.tab === 'vouchers' ? (vouchers.length ? html`<div class="stack stagger">${vouchers.map((v) => html`<div class="card card-pad"><div class="row between"><div><b class="num" style="letter-spacing:.06em">${v.code}</b> ${demoTag(v)}<div class="muted small">${v.label}</div><div class="muted xs">${t('seller.usedN', { n: v.used, max: v.maxUses || '∞' })} · ${v.expiresAt ? t('seller.until', { d: fmtDate(v.expiresAt) }) : t('seller.noExpiry')}</div></div><div class="row" style="gap:6px"><span class="badge ${v.active ? 'ok' : ''}">${v.active ? t('common.active') : t('common.inactive')}</span><button class="btn btn-ghost btn-sm" data-act="voucherForm" data-id=${v.id}>${icon('edit', 'sm')}</button><button class="btn btn-ghost btn-sm" style="color:var(--danger)" data-act="delVoucher" data-id=${v.id}>${icon('trash', 'sm')}</button></div></div></div>`)}</div>` : emptyState({ icon: 'gift', title: t('seller.noVouchers'), body: t('seller.noVouchersBody'), action: html`<button class="btn btn-market" data-act="voucherForm">${t('seller.newVoucher')}</button>` }))
    : (approved.length ? html`<div class="stack stagger">${approved.map((p) => html`<div class="card card-pad"><div class="row between"><div class="row" style="gap:12px;flex-wrap:nowrap"><span style="font-size:1.6rem">${p.emoji || CAT_EMOJI[p.category]}</span><div><b>${p.name}</b><div class="muted small">${money(p.price)}</div></div></div>
      <div class="row" style="gap:8px">${M.effectivePrice(p) !== p.price ? html`<span class="badge aduan">${p.promo.type === 'flash' ? t('promo.flash') : t('promo.sale')} ${money(p.promo.price)}${p.promo.endsAt ? ` · ${fmtCountdown(p.promo.endsAt)}` : ''}</span><button class="btn btn-ghost btn-sm" data-act="clearPromo" data-id=${p.id}>${t('seller.endPromo')}</button>` : html`<button class="btn btn-soft btn-sm" data-act="promoForm" data-id=${p.id}>${icon('tag', 'sm')} ${t('seller.setPromo')}</button>`}</div></div></div>`)}</div>` : emptyState({ icon: 'tag', title: t('seller.noApproved'), body: t('seller.noApprovedBody') }))}`;
}

async function reviews({ user }) {
  const s = vs('sr', { star: 'all' });
  const [list, prods, users] = await Promise.all([db.where('reviews', (r) => r.sellerId === user.id), mineProducts(user), db.all('users')]);
  const pm = Object.fromEntries(prods.map((p) => [p.id, p])), um = Object.fromEntries(users.map((u) => [u.id, u]));
  const avg = list.length ? sum(list, (r) => r.rating) / list.length : 0;
  const shown = list.filter((r) => s.star === 'all' || r.rating === Number(s.star)).sort(by((r) => r.at, -1));
  return html`${pageHeader({ title: t('nav.reviews'), sub: t('seller.reviewsSub') })}
    <div class="bento"><section class="card card-pad s4"><div class="num" style="font-size:2.6rem">${avg ? avg.toFixed(1) : '—'}</div>${stars(avg, list.length)}</section><section class="card card-pad s8">${[5, 4, 3, 2, 1].map((n) => { const c = list.filter((r) => r.rating === n).length; return html`<div class="row" style="gap:10px;flex-wrap:nowrap"><span class="small" style="width:28px">${n}★</span><div class="bar-track"><div class="bar-fill" style="width:${list.length ? (c / list.length) * 100 : 0}%"></div></div><span class="muted small" style="width:28px;text-align:right">${c}</span></div>`; })}</section></div>
    <div class="toolbar" style="margin-top:16px">${chips([{ value: 'all', label: t('common.all') }, ...[5, 4, 3, 2, 1].map((n) => ({ value: n, label: n + '★' }))], s.star, 'vset', raw(chipAttrs('sr', 'star')))}</div>
    ${shown.length ? html`<section class="card" style="padding:4px 16px">${shown.map((r) => html`<div class="list-row"><span class="avatar sm">${(um[r.userId]?.name || '?')[0]}</span><div class="grow"><div class="row between"><b class="small">${um[r.userId]?.name || t('common.unknown')}</b><span class="muted xs">${timeAgo(r.at)}</span></div><div class="muted xs">${pm[r.productId]?.name || ''}</div>${stars(r.rating)}<p class="small" style="margin-top:4px">${r.comment || ''}</p></div></div>`)}</section>` : emptyState({ icon: 'star', title: t('seller.noReviews'), body: t('empty.body') })}`;
}

async function store({ user }) {
  const st = user.store || {};
  return html`${verifyBanner(user)}${pageHeader({ title: t('nav.store'), sub: t('seller.storeSub') })}<div class="split rev"><form class="card card-pad stack" data-form="storeSave" novalidate>
    ${field({ name: 'storeName', label: t('f.storeName'), value: st.name || '', required: true, attrs: 'maxlength="50"' })}${field({ name: 'storeDesc', label: t('f.storeDesc'), type: 'textarea', value: st.description || '', attrs: 'maxlength="300"' })}
    ${field({ name: 'category', label: t('f.category'), type: 'select', value: st.category || 'others', options: PRODUCT_CATS.map((c) => ({ value: c, label: t('pcat.' + c) })) })}${field({ name: 'pickup', label: t('seller.pickup'), value: st.pickup || '', attrs: 'maxlength="80"' })}${field({ name: 'contact', label: t('f.phone'), value: st.contact || '', attrs: 'maxlength="20"' })}
    <div class="field"><span class="label">${t('profile.storeLogo')}</span>${imgUpload('logo', { label: t('profile.storeLogo') })}</div>${toggle('open', t('seller.storeOpen'), st.open !== false, t('seller.storeOpenHint'))}
    <div class="row" style="justify-content:flex-end"><button class="btn btn-market" type="submit">${t('common.save')}</button></div></form>
    <aside class="card card-pad"><div class="row" style="gap:14px"><span class="avatar lg" style="background:var(--market-solid);color:#fff">${st.logoId ? html`<img data-img=${st.logoId} alt="">` : icon('store', 'xl')}</span><div><b>${st.name}</b><div style="margin-top:4px"><span class="badge ${user.verification === 'verified' ? 'ok' : user.verification === 'rejected' ? 'danger' : 'warn'}">${t('ver.' + (user.verification || 'pending'))}</span></div></div></div><hr class="divider"><a class="btn btn-ghost btn-block" href=${href('student', 'market', 'seller', user.id)}>${icon('eye', 'sm')} ${t('seller.viewPublic')}</a></aside></div>`;
}

act({
  stock: async (el) => { await M.adjustStock(state.user, el.dataset.id, Number(el.dataset.d)); refresh(); },
  delProduct: async (el) => { if (!(await confirmDialog({ message: t('seller.delProductConfirm'), danger: true, confirmLabel: t('common.delete') }))) return; await M.deleteProduct(state.user, el.dataset.id); toast(t('common.deleted'), 'success'); refresh(); },
  advance: async (el) => { await M.advanceOrder(state.user, el.dataset.id, el.dataset.to); toast(t('seller.orderUpdated'), 'success'); refresh(); },
  sCancel: async (el) => { if (!(await confirmDialog({ message: t('seller.rejectConfirm'), danger: true, confirmLabel: t('seller.reject') }))) return; await M.cancelOrder(state.user, el.dataset.id, 'Declined by seller'); toast(t('seller.orderUpdated'), 'success'); refresh(); },
  refundOk: async (el) => { await M.resolveRefund(state.user, el.dataset.id, true); toast(t('seller.refundDone'), 'success'); refresh(); },
  refundNo: async (el) => { await M.resolveRefund(state.user, el.dataset.id, false); toast(t('seller.refundDone'), 'success'); refresh(); },
  clearPromo: async (el) => { await M.clearPromo(state.user, el.dataset.id); refresh(); },
  delVoucher: async (el) => { if (!(await confirmDialog({ message: t('seller.delVoucherConfirm'), danger: true, confirmLabel: t('common.delete') }))) return; await db.del('vouchers', el.dataset.id); refresh(); },
  promoForm: async (el) => { const p = await db.get('products', el.dataset.id);
    openModal({ title: `${t('seller.setPromo')} — ${p.name}`, body: html`<form data-form="promoSave" data-id=${p.id} novalidate><p class="muted small">${t('seller.regular')}: ${money(p.price)}</p>${field({ name: 'type', label: t('seller.promoType'), type: 'select', value: 'promo', options: [{ value: 'promo', label: t('promo.sale') }, { value: 'flash', label: t('promo.flash') }] })}${field({ name: 'price', label: t('seller.promoPrice'), type: 'number', required: true, attrs: `min="0.1" max="${p.price}" step="0.01"` })}${field({ name: 'hours', label: t('seller.flashHours'), type: 'number', value: '6', attrs: 'min="1" max="72" step="1"' })}<div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" type="button" data-act="closeModal">${t('common.cancel')}</button><button class="btn btn-market" type="submit">${t('common.save')}</button></div></form>` }); },
  voucherForm: async (el) => { const v = el.dataset.id ? await db.get('vouchers', el.dataset.id) : null;
    openModal({ title: v ? t('seller.editVoucher') : t('seller.newVoucher'), body: html`<form data-form="voucherSave" data-id=${v?.id || ''} novalidate>${field({ name: 'code', label: t('seller.code'), value: v?.code || '', required: true, attrs: 'maxlength="20" style="text-transform:uppercase"' })}
      ${field({ name: 'type', label: t('seller.discType'), type: 'select', value: v?.type || 'fixed', options: [{ value: 'fixed', label: t('seller.fixed') }, { value: 'percent', label: t('seller.percent') }] })}<div class="grid-2">${field({ name: 'value', label: t('seller.discValue'), type: 'number', value: v?.value ?? '', required: true, attrs: 'min="0.5" step="0.5"' })}${field({ name: 'minSpend', label: t('seller.minSpend'), type: 'number', value: v?.minSpend ?? 0, attrs: 'min="0" step="1"' })}</div>
      <div class="grid-2">${field({ name: 'maxUses', label: t('seller.maxUses'), type: 'number', value: v?.maxUses ?? 0, hint: t('seller.zeroUnlimited'), attrs: 'min="0" step="1"' })}${field({ name: 'expires', label: t('seller.expires'), type: 'date', value: v?.expiresAt ? ymd(v.expiresAt) : '' })}</div>${toggle('active', t('common.active'), v ? v.active : true)}
      <div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" type="button" data-act="closeModal">${t('common.cancel')}</button><button class="btn btn-market" type="submit">${t('common.save')}</button></div></form>` }); }
});
onForm({
  productSave: async (f) => {
    const d = formData(f);
    if (!showErrors(f, validate(d, { name: ['required', ['min', 2], ['max', 80]], desc: ['required', ['min', 10]], price: ['required', 'number', ['gte', 0.1]], stock: ['required', 'int', ['gte', 0]], category: ['required'] }))) return;
    const keep = [].concat(d['keepImages[]'] || []); const files = [...(f.elements.images?.files || [])];
    if (keep.length + files.length > 4) { toast(t('v.imgCount', { n: 4 }), 'error'); return; }
    const p = await M.saveProduct(state.user, { ...d, available: d.available, keepImages: keep }, files, f.dataset.id || null);
    toast(f.dataset.id ? t('seller.productSaved') : t('seller.productSubmitted'), 'success'); go('seller/products'); void p;
  },
  promoSave: async (f) => { const d = formData(f); if (!showErrors(f, validate(d, { price: ['required', 'number', ['gte', 0.1]] }))) return; await M.setPromo(state.user, f.dataset.id, d); closeModal(); toast(t('common.saved'), 'success'); refresh(); },
  voucherSave: async (f) => { const d = formData(f); if (!showErrors(f, validate(d, { code: ['required', 'code'], value: ['required', 'number', ['gte', 0.5]], minSpend: ['number', ['gte', 0]], maxUses: ['int', ['gte', 0]] }))) return; await M.saveVoucher(state.user, d, f.dataset.id || null); closeModal(); toast(t('common.saved'), 'success'); refresh(); },
  storeSave: async (f) => {
    const u = state.user, d = formData(f); if (!showErrors(f, validate(d, { storeName: ['required', ['min', 2]], contact: ['phone'] }))) return;
    const st = { ...u.store, name: d.storeName.trim(), description: d.storeDesc || '', category: d.category, pickup: d.pickup || '', contact: d.contact || '', open: !!d.open };
    const lg = f.elements.logo?.files?.[0]; if (lg) { st.logoId = await saveImage(lg); await deleteImage(u.store?.logoId); }
    await updateProfile(u.id, { store: st }); toast(t('profile.saved'), 'success'); refresh();
  }
});
onChange({ toggleAvail: async (el) => { const p = await db.get('products', el.dataset.id); if (!p || p.sellerId !== state.user.id) return; p.available = el.checked; await db.put('products', p); refresh(); } });
defineRoutes('seller', { dashboard, products, orders, promos, reviews, store });
void tabs; void selectBox; void fmtDate;
