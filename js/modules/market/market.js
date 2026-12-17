import { html, raw } from '../../components/html.js';
import { icon } from '../../components/icons.js';
import { pageHeader, chips, emptyState, back, field, opts, productVisual, stars, starsInput, kv, demoTag } from '../../components/ui.js';
import { vs, searchBox, selectBox, chipAttrs } from '../../components/viewstate.js';
import { act, onForm, onInput, onChange } from '../../components/actions.js';
import { openModal, closeModal, confirmDialog } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { t } from '../../i18n/index.js';
import { defineRoutes, href, go } from '../../router.js';
import { db } from '../../services/database.service.js';
import { refresh, state, view } from '../../state.js';
import * as M from './market.service.js';
import { orderBadge, refundBadge, orderTimeline, itemsList, totals, receiptText } from './shared.js';
import { PRODUCT_CATS, CAT_EMOJI, PAYMENTS } from '../../utils/constants.js';
import { by, matches, download, sum } from '../../utils/helpers.js';
import { money, fmtDateTime, fmtDate, fmtCountdown, timeAgo } from '../../utils/formatting.js';
import { validate, showErrors, formData } from '../../utils/validation.js';

const headerActions = (cart) => html`<a class="btn btn-ghost" aria-label=${t('market.favourites')} href=${href('student', 'market', 'favourites')}>${icon('heart', 'sm')}<span class="hide-m">${t('market.favourites')}</span></a><a class="btn btn-ghost" aria-label=${t('market.orders')} href=${href('student', 'market', 'orders')}>${icon('receipt', 'sm')}<span class="hide-m">${t('market.orders')}</span></a><a class="btn btn-market" href=${href('student', 'market', 'cart')}>${icon('cart', 'sm')} ${t('market.cart')}${cart ? ` (${cart})` : ''}</a>`;

export const productCard = (p, favs = new Set()) => html`<article class="card pcard hover"><button class="fav-btn ${favs.has(p.id) ? 'on' : ''}" data-act="fav" data-id=${p.id} aria-label=${t('market.favourite')} aria-pressed=${String(favs.has(p.id))}>${icon('heart', 'sm')}</button>
  ${p.onPromo ? html`<span class="tag-corner badge aduan">${p.promo.type === 'flash' ? html`${icon('flash', 'sm')} ${t('promo.flash')}` : t('promo.sale')}</span>` : ''}
  <a href=${href('student', 'market', 'product', p.id)} aria-label=${p.name}>${productVisual(p)}</a><div class="pbody"><a href=${href('student', 'market', 'product', p.id)}><div class="pname clamp-2">${p.name}</div></a><div class="muted xs truncate">${p.seller?.store?.name || ''}</div>${stars(p.rating, p.ratingCount)}
  <div class="row between"><div class="price ${p.onPromo ? 'promo' : ''}">${money(p.unit)}${p.onPromo ? html`<s>${money(p.price)}</s>` : ''}</div></div><div class="xs ${p.stock <= 0 ? 'stock-out' : p.stock <= 5 ? 'stock-low' : 'muted'}">${p.stock <= 0 ? t('market.outOfStock') : p.stock <= 5 ? t('market.lowStock', { n: p.stock }) : t('market.inStock')}</div></div></article>`;

async function discover({ user }) {
  const s = vs('mk', { q: '', cat: 'all', sort: 'pop', stock: '0', max: '' });
  const [cat, favs, cart] = await Promise.all([M.catalogue(), db.where('favourites', (f) => f.userId === user.id), M.cartCount(user.id)]);
  const favSet = new Set(favs.map((f) => f.productId));
  let list = cat.filter((p) => matches(s.q, p.name, p.desc, p.seller?.store?.name) && (s.cat === 'all' || p.category === s.cat) && (s.stock !== '1' || p.stock > 0) && (!s.max || p.unit <= Number(s.max)));
  const sorters = { pop: by((p) => p.sold || 0, -1), low: by((p) => p.unit), high: by((p) => p.unit, -1), rate: by((p) => p.rating, -1), new: by((p) => p.createdAt, -1) };
  list = list.sort(sorters[s.sort] || sorters.pop);
  const flash = cat.filter((p) => p.onPromo && p.promo.type === 'flash' && p.stock > 0);
  return html`${pageHeader({ title: t('nav.market'), sub: t('market.sub'), actions: headerActions(cart) })}
    ${flash.length && !s.q && s.cat === 'all' ? html`<section class="card card-pad tint-market" style="margin-bottom:18px"><div class="card-head"><h2>${icon('flash')} ${t('promo.flashTitle')}</h2></div><div class="grid-products compact-products">${flash.slice(0, 4).map((p) => html`<div><div class="badge warn" style="margin-bottom:6px">${icon('clock', 'sm')} ${fmtCountdown(p.promo.endsAt)}</div>${productCard(p, favSet)}</div>`)}</div></section>` : ''}
    <div class="toolbar">${searchBox('mk', 'q', s.q, t('market.search'))}${selectBox('mk', 'sort', s.sort, [{ value: 'pop', label: t('sort.popular') }, { value: 'rate', label: t('sort.rating') }, { value: 'low', label: t('sort.priceLow') }, { value: 'high', label: t('sort.priceHigh') }, { value: 'new', label: t('sort.newest') }])}<input class="input" style="width:130px" type="number" min="0" step="1" placeholder=${t('market.maxPrice')} value=${s.max} data-input="vtxt" data-ns="mk" data-k="max" aria-label=${t('market.maxPrice')}></div>
    <div class="toolbar">${chips([{ value: 'all', label: t('common.all') }, ...PRODUCT_CATS.map((c) => ({ value: c, label: `${CAT_EMOJI[c]} ${t('pcat.' + c)}` }))], s.cat, 'vset', raw(chipAttrs('mk', 'cat')))}<button class="chip ${s.stock === '1' ? 'active' : ''}" data-act="vset" data-ns="mk" data-k="stock" data-v=${s.stock === '1' ? '0' : '1'} aria-pressed=${String(s.stock === '1')}>${t('market.inStockOnly')}</button></div>
    <p class="muted small" style="margin-bottom:12px">${t('market.results', { n: list.length })}</p>
    ${list.length ? html`<div class="grid-products stagger">${list.map((p) => productCard(p, favSet))}</div>` : emptyState({ icon: 'market', title: t('market.noResults'), body: t('empty.body') })}`;
}

async function product({ user, args }) {
  const all = await M.catalogue({ liveOnly: false }); const p = all.find((x) => x.id === args[0]);
  const live = p && M.isLive(p, p.seller);
  if (!p || (!live && p.sellerId !== user.id)) return emptyState({ icon: 'search', title: t('market.gone'), body: '', action: html`<a class="btn btn-primary" href=${href('student', 'market')}>${t('common.back')}</a>` });
  const [reviews, users, favs] = await Promise.all([db.where('reviews', (r) => r.productId === p.id), db.all('users'), db.get('favourites', `${user.id}:${p.id}`)]);
  const uMap = Object.fromEntries(users.map((u) => [u.id, u]));
  const related = all.filter((x) => x.id !== p.id && M.isLive(x, x.seller) && (x.category === p.category || x.sellerId === p.sellerId)).slice(0, 4);
  const img = view.gallery?.id === p.id ? view.gallery.i : 0;
  return html`${back(href('student', 'market'), t('nav.market'))}
    <div class="split rev"><div class="gallery"><div class="main card" id="g-main">${productVisual({ ...p, imageIds: p.imageIds.slice(img, img + 1) })}</div>${p.imageIds.length > 1 ? html`<div class="thumbs">${p.imageIds.map((id, i) => html`<button class=${i === img ? 'on' : ''} data-act="gallery" data-i=${i} data-id=${p.id} aria-label=${i + 1}><img data-img=${id} alt=""></button>`)}</div>` : ''}</div>
    <div class="stack"><section class="card card-pad"><div class="row" style="gap:8px"><span class="badge market">${CAT_EMOJI[p.category]} ${t('pcat.' + p.category)}</span>${!live ? html`<span class="badge warn">${t('ps.' + p.status)}</span>` : ''}${p.onPromo ? html`<span class="badge aduan">${p.promo.type === 'flash' ? t('promo.flash') : t('promo.sale')}${p.promo.endsAt ? ` · ${fmtCountdown(p.promo.endsAt)}` : ''}</span>` : ''}${demoTag(p)}</div>
      <h1 style="margin:10px 0 6px">${p.name}</h1><div class="row">${stars(p.rating, p.ratingCount)}<span class="muted small">· ${t('market.sold', { n: p.sold || 0 })}</span></div>
      <div class="price ${p.onPromo ? 'promo' : ''}" style="font-size:1.9rem;margin:12px 0">${money(p.unit)}${p.onPromo ? html`<s>${money(p.price)}</s>` : ''}</div>
      <p class="pre-wrap">${p.desc}</p><hr class="divider">
      <a class="row" href=${href('student', 'market', 'seller', p.sellerId)}><span class="avatar" style="background:var(--market-soft);color:var(--market)">${icon('store', 'sm')}</span><div class="grow"><div class="strong">${p.seller?.store?.name}</div><div class="muted xs">${p.seller?.verification === 'verified' ? t('seller.verified') : t('seller.unverified')}</div></div>${p.seller?.verification === 'verified' ? html`<span class="badge ok">${icon('shield', 'sm')} ${t('seller.verified')}</span>` : ''}</a><hr class="divider">
      <div class="row" style="gap:14px"><div class="qty" role="group" aria-label=${t('market.qty')}><button type="button" data-act="qty" data-d="-1" aria-label="−">−</button><span data-qty>1</span><button type="button" data-act="qty" data-d="1" data-max=${p.stock} aria-label="+">+</button></div><span class="small ${p.stock <= 0 ? 'stock-out' : p.stock <= 5 ? 'stock-low' : 'muted'}">${p.stock <= 0 ? t('market.outOfStock') : t('market.stockN', { n: p.stock })}</span></div>
      <div class="row" style="margin-top:14px"><button class="btn btn-market" data-act="addCart" data-id=${p.id} ${!live || p.stock <= 0 || p.sellerId === user.id ? raw('disabled') : ''}>${icon('cart', 'sm')} ${t('market.addCart')}</button><button class="btn btn-primary" data-act="buyNow" data-id=${p.id} ${!live || p.stock <= 0 || p.sellerId === user.id ? raw('disabled') : ''}>${t('market.buyNow')}</button><button class="btn btn-ghost fav-inline ${favs ? 'on' : ''}" data-act="fav" data-id=${p.id} aria-pressed=${String(!!favs)}>${icon('heart', 'sm')}</button><button class="btn btn-ghost" data-act="contactSeller" data-id=${p.sellerId} data-name=${p.name}>${icon('message', 'sm')} ${t('market.contact')}</button><button class="btn btn-ghost btn-sm" data-act="reportProduct" data-id=${p.id}>${icon('flag', 'sm')} ${t('market.report')}</button></div></section>
      <section class="card card-pad"><div class="card-head"><h2>${icon('star')} ${t('market.reviews')} (${reviews.length})</h2></div>${reviews.length ? reviews.sort(by((r) => r.at, -1)).map((r) => html`<div class="list-row"><span class="avatar sm">${(uMap[r.userId]?.name || '?')[0]}</span><div class="grow"><div class="row between"><b class="small">${uMap[r.userId]?.name || t('common.unknown')}</b><span class="muted xs">${timeAgo(r.at)}</span></div>${stars(r.rating)}<p class="small" style="margin-top:4px">${r.comment}</p></div></div>`) : html`<p class="muted small">${t('market.noReviews')}</p>`}</section></div></div>
    ${related.length ? html`<h2 style="margin:26px 0 14px">${t('market.related')}</h2><div class="grid-products">${related.map((x) => productCard(x))}</div>` : ''}`;
}

async function sellerPage({ user, args }) {
  const sellers = await M.catalogue(); const s = await db.get('users', args[0]);
  if (!s || s.role !== 'seller') return emptyState({ icon: 'search', title: t('err.404'), body: '' });
  const prods = sellers.filter((p) => p.sellerId === s.id); const rv = await db.where('reviews', (r) => r.sellerId === s.id);
  const avg = rv.length ? sum(rv, (r) => r.rating) / rv.length : 0; const favs = new Set((await db.where('favourites', (f) => f.userId === user.id)).map((f) => f.productId));
  return html`${back(href('student', 'market'), t('nav.market'))}<section class="card card-pad tint-market" style="margin-bottom:20px"><div class="row" style="gap:18px;align-items:flex-start"><span class="avatar lg" style="background:var(--market-solid);color:#fff">${s.store?.logoId ? html`<img data-img=${s.store.logoId} alt="">` : icon('store', 'xl')}</span><div class="grow"><div class="row"><h1>${s.store?.name}</h1>${s.verification === 'verified' ? html`<span class="badge ok">${icon('shield', 'sm')} ${t('seller.verified')}</span>` : html`<span class="badge warn">${t('seller.unverified')}</span>`}${demoTag(s)}</div>${stars(avg, rv.length)}<p class="muted" style="margin:8px 0">${s.store?.description || ''}</p><div class="small stack" style="gap:3px"><span>${icon('pin', 'sm')} ${t('seller.pickup')}: ${s.store?.pickup || '—'}</span><span>${icon('tag', 'sm')} ${t('pcat.' + (s.store?.category || 'others'))}</span></div></div><button class="btn btn-market" data-act="contactSeller" data-id=${s.id} data-name="">${icon('message', 'sm')} ${t('market.contact')}</button></div></section>
    <h2 style="margin-bottom:14px">${t('seller.products')} (${prods.length})</h2>${prods.length ? html`<div class="grid-products">${prods.map((p) => productCard(p, favs))}</div>` : emptyState({ icon: 'package', title: t('empty.title'), body: '' })}`;
}

async function favourites({ user }) {
  const cat = await M.catalogue(); const favs = await db.where('favourites', (f) => f.userId === user.id); const set = new Set(favs.map((f) => f.productId));
  const list = cat.filter((p) => set.has(p.id));
  return html`${back(href('student', 'market'), t('nav.market'))}${pageHeader({ title: t('market.favourites'), sub: t('market.favSub') })}${list.length ? html`<div class="grid-products stagger">${list.map((p) => productCard(p, set))}</div>` : emptyState({ icon: 'heart', title: t('market.noFav'), body: t('market.noFavBody'), action: html`<a class="btn btn-market" href=${href('student', 'market')}>${t('market.explore')}</a>` })}`;
}

// ---------- Cart ----------
async function applicableVouchers(lines) {
  const ids = new Set(lines.map((l) => l.product.sellerId)); const now = Date.now();
  return (await db.where('vouchers', (v) => v.active && (!v.expiresAt || v.expiresAt > now) && (!v.maxUses || v.used < v.maxUses) && (!v.sellerId || ids.has(v.sellerId))));
}
async function cartView(user, checkout) {
  const lines = await M.cartLines(user.id); const settings = state.settings;
  const ck = (view.ck ||= { method: 'pickup', address: '', phone: user.phone || '', payment: 'cod' });
  if (!lines.length) return html`${back(href('student', 'market'), t('nav.market'))}${emptyState({ icon: 'cart', title: t('market.emptyCart'), body: t('market.emptyCartBody'), action: html`<a class="btn btn-market" href=${href('student', 'market')}>${t('market.explore')}</a>` })}`;
  let voucher = null, vErr = '';
  if (view.voucher) { try { voucher = await M.findVoucher(view.voucher, lines); } catch (e) { vErr = t(e.message, e.params); view.voucher = ''; } }
  const price = M.priceCart(lines.map((l) => ({ ...l, qty: l.wanted })), voucher, checkout ? ck.method : 'pickup', settings);
  const vlist = await applicableVouchers(lines);
  const problems = lines.filter((l) => !l.live || l.wanted > l.product.stock);
  const summary = html`<aside class="card card-pad sticky-card"><h2 style="margin-bottom:12px">${t('market.summary')}</h2>
    ${checkout ? price.groups.map((g) => html`<div style="margin-bottom:10px"><div class="upper">${g.seller?.store?.name}</div>${g.lines.map((l) => html`<div class="sum-row small"><span>${l.product.name} × ${l.wanted}</span><span>${money(l.unit * l.wanted)}</span></div>`)}<div class="sum-row small muted"><span>${t('market.delivery')}</span><span>${g.delivery ? money(g.delivery) : t('market.free')}</span></div></div>`) : ''}
    <div class="sum-row"><span class="muted">${t('market.subtotal')}</span><span>${money(price.subtotal)}</span></div>${price.discount ? html`<div class="sum-row"><span class="muted">${t('market.discount')} (${voucher.code})</span><span style="color:var(--market)">− ${money(price.discount)}</span></div>` : ''}
    <div class="sum-row"><span class="muted">${t('market.delivery')}</span><span>${checkout ? (price.delivery ? money(price.delivery) : t('market.free')) : t('market.atCheckout')}</span></div><div class="sum-row total"><span>${t('market.total')}</span><span>${money(price.total)}</span></div>
    <form class="row" style="margin-top:14px;flex-wrap:nowrap" data-form="applyVoucher"><input class="input" name="code" placeholder=${t('market.voucherCode')} value=${view.voucher || ''} aria-label=${t('market.voucherCode')} style="text-transform:uppercase"><button class="btn btn-soft" type="submit">${t('market.apply')}</button></form>
    ${vErr ? html`<div class="err" role="alert">${vErr}</div>` : ''}${voucher ? html`<div class="row between small" style="margin-top:6px"><span class="badge ok">${icon('check', 'sm')} ${voucher.label}</span><button class="btn btn-ghost btn-sm" data-act="clearVoucher">${t('common.remove')}</button></div>` : ''}
    ${vlist.length && !voucher ? html`<div class="chips" style="margin-top:10px">${vlist.map((v) => html`<button class="chip" data-act="useVoucher" data-code=${v.code}>${icon('gift', 'sm')} ${v.code}</button>`)}</div>` : ''}
    ${checkout ? html`<button class="btn btn-market btn-block" form="checkout-form" type="submit" style="margin-top:16px" ${problems.length ? raw('disabled') : ''}>${t('market.placeOrder')} · ${money(price.total)}</button>` : html`<a class="btn btn-market btn-block" style="margin-top:16px" href=${problems.length ? '#/student/market/cart' : href('student', 'market', 'checkout')} ${problems.length ? raw('aria-disabled="true"') : ''}>${t('market.checkout')}</a>`}</aside>`;
  const warn = problems.length ? html`<div class="banner danger" style="margin-bottom:14px">${icon('alert', 'sm')}<div>${t('market.cartProblem')}: ${problems.map((l) => l.product.name).join(', ')}</div></div>` : '';
  if (!checkout) return html`${back(href('student', 'market'), t('nav.market'))}${pageHeader({ title: t('market.cart'), sub: t('market.cartSub', { n: sum(lines, (l) => l.wanted) }) })}${warn}<div class="split"><div class="stack">${price.groups.map((g) => html`<section class="card card-pad"><div class="card-head"><h3>${icon('store', 'sm')} ${g.seller?.store?.name}</h3><span class="muted small">${money(g.subtotal)}</span></div>${g.lines.map((l) => html`<div class="cart-line"><a href=${href('student', 'market', 'product', l.product.id)}>${productVisual(l.product)}</a><div class="stack" style="gap:6px"><a class="strong clamp-2" href=${href('student', 'market', 'product', l.product.id)}>${l.product.name}</a><div class="price ${l.unit < l.product.price ? 'promo' : ''}">${money(l.unit)}</div>${!l.live ? html`<span class="badge danger">${t('market.unavailable')}</span>` : l.wanted > l.product.stock ? html`<span class="badge danger">${t('market.onlyN', { n: l.product.stock })}</span>` : ''}</div><div class="stack" style="align-items:flex-end;gap:8px"><div class="qty"><button data-act="cartQty" data-id=${l.product.id} data-d="-1" aria-label="−">−</button><span>${l.wanted}</span><button data-act="cartQty" data-id=${l.product.id} data-d="1" aria-label="+">+</button></div><button class="btn btn-ghost btn-sm" data-act="cartRemove" data-id=${l.product.id}>${icon('trash', 'sm')} ${t('common.remove')}</button></div></div>`)}</section>`)}</div>${summary}</div>`;
  const addrReq = ck.method === 'delivery';
  return html`${back(href('student', 'market', 'cart'), t('market.cart'))}${pageHeader({ title: t('market.checkout'), sub: t('market.checkoutSub') })}${warn}<div class="split"><form class="stack" id="checkout-form" data-form="checkout" novalidate>
    <section class="card card-pad"><h3 style="margin-bottom:12px">1. ${t('market.method')}</h3><div class="radio-cards">${['pickup', 'delivery'].map((m) => html`<label class="radio-card"><input type="radio" name="method" value=${m} ${ck.method === m ? raw('checked') : ''} data-change="ckMethod">${icon(m === 'pickup' ? 'store' : 'truck', 'sm')}<div><div>${t('method.' + m)}</div><div class="muted xs">${m === 'pickup' ? t('market.pickupHint') : t('market.deliveryHint', { fee: money(settings.deliveryFee), free: money(settings.freeDeliveryOver) })}</div></div></label>`)}</div>
      ${addrReq ? html`<div style="margin-top:14px">${field({ name: 'address', label: t('market.address'), value: ck.address, required: true, attrs: 'data-input="ckInput" maxlength="120"', placeholder: t('market.addressPh') })}</div>` : html`<p class="small muted" style="margin-top:12px">${price.groups.map((g) => `${g.seller?.store?.name}: ${g.seller?.store?.pickup || '—'}`).join(' · ')}</p>`}
      ${field({ name: 'phone', label: t('f.phone'), value: ck.phone, attrs: 'data-input="ckInput"' })}</section>
    <section class="card card-pad"><h3 style="margin-bottom:12px">2. ${t('market.payment')}</h3><div class="radio-cards">${PAYMENTS.map((m) => html`<label class="radio-card"><input type="radio" name="payment" value=${m} ${ck.payment === m ? raw('checked') : ''} data-change="ckPay">${icon(m === 'cod' ? 'gift' : 'lock', 'sm')}${t('pay.' + m)}</label>`)}</div><p class="banner info small" style="margin-top:12px">${icon('info', 'sm')}<span>${t('market.paySim')}</span></p></section>
    ${price.groups.length > 1 ? html`<p class="banner info small">${icon('info', 'sm')}<span>${t('market.splitNote', { n: price.groups.length })}</span></p>` : ''}</form>${summary}</div>`;
}
onInput({ ckInput: (el) => { const ck = (view.ck ||= {}); ck[el.name] = el.value; } });
onChange({
  ckMethod: (el) => { view.ck.method = el.value; refresh(); },
  ckPay: (el) => { view.ck.payment = el.value; }
});

// ---------- Orders ----------
async function orders({ user, args }) {
  if (args[0] === 'confirm') return confirmView(args[1]);
  if (args[0]) return orderDetail(user, args[0]);
  const s = vs('ord', { tab: 'active' }); const sellers = Object.fromEntries((await db.all('users')).map((u) => [u.id, u]));
  const all = (await db.where('orders', (o) => o.studentId === user.id)).sort(by((o) => o.createdAt, -1));
  const f = { active: (o) => !['completed', 'cancelled'].includes(o.status), completed: (o) => o.status === 'completed', cancelled: (o) => o.status === 'cancelled', all: () => true }[s.tab];
  const rows = all.filter(f);
  return html`${back(href('student', 'market'), t('nav.market'))}${pageHeader({ title: t('market.orders'), sub: t('market.ordersSub') })}
    <div class="toolbar">${chips([['active', all.filter((o) => !['completed', 'cancelled'].includes(o.status)).length], ['completed'], ['cancelled'], ['all']].map(([k, n]) => ({ value: k, label: t('ordtab.' + k) + (n != null ? ` (${n})` : '') })), s.tab, 'vset', raw(chipAttrs('ord', 'tab')))}</div>
    ${rows.length ? html`<div class="stack stagger">${rows.map((o) => html`<a class="card card-pad hover" href=${href('student', 'market', 'orders', o.id)}><div class="row between"><div><b class="num">${o.id}</b> ${demoTag(o)}<div class="muted xs">${fmtDateTime(o.createdAt)} · ${sellers[o.sellerId]?.store?.name}</div></div><div class="row" style="gap:8px">${refundBadge(o.refund)}${orderBadge(o.status)}</div></div><div class="small" style="margin:10px 0">${o.items.map((i) => `${i.emoji} ${i.name} ×${i.qty}`).join(' · ')}</div><div class="row between"><span class="muted small">${t('method.' + o.method)}</span><b class="num">${money(o.total)}</b></div></a>`)}</div>` : emptyState({ icon: 'receipt', title: t('market.noOrders'), body: t('market.noOrdersBody'), action: html`<a class="btn btn-market" href=${href('student', 'market')}>${t('market.explore')}</a>` })}`;
}
async function confirmView(gid) {
  const os = await db.where('orders', (o) => o.groupId === gid);
  if (!os.length) return emptyState({ icon: 'search', title: t('err.404'), body: '' });
  return html`<div style="max-width:640px;margin:20px auto" class="stack"><div class="empty"><div class="ico" style="background:var(--market-soft);color:var(--market)">${icon('check', 'xl')}</div><h1>${t('market.thanks')}</h1><p>${t('market.thanksBody', { n: os.length })}</p></div>${os.map((o) => html`<a class="card card-pad hover" href=${href('student', 'market', 'orders', o.id)}><div class="row between"><b class="num">${o.id}</b>${orderBadge(o.status)}</div><div class="small muted" style="margin:6px 0">${o.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}</div><b>${money(o.total)}</b></a>`)}<div class="row" style="justify-content:center"><a class="btn btn-ghost" href=${href('student', 'market')}>${t('market.continue')}</a><a class="btn btn-market" href=${href('student', 'market', 'orders')}>${t('market.viewOrders')}</a></div></div>`;
}
async function orderDetail(user, id) {
  const o = await db.get('orders', id); if (!o || o.studentId !== user.id) return emptyState({ icon: 'search', title: t('err.404'), body: '', action: html`<a class="btn btn-primary" href=${href('student', 'market', 'orders')}>${t('common.back')}</a>` });
  const [seller, revs] = await Promise.all([db.get('users', o.sellerId), db.where('reviews', (r) => r.orderId === id)]);
  const reviewed = new Set(revs.map((r) => r.productId));
  return html`${back(href('student', 'market', 'orders'), t('market.orders'))}<div class="split"><div class="stack"><section class="card card-pad"><div class="row between" style="align-items:flex-start"><div><h1 class="num">${o.id}</h1><div class="muted small">${fmtDateTime(o.createdAt)} ${demoTag(o)}</div></div><div class="row" style="gap:8px">${refundBadge(o.refund)}${orderBadge(o.status)}</div></div><hr class="divider">
      <div class="upper" style="margin-bottom:6px">${seller?.store?.name}</div>${itemsList(o)}${totals(o)}<hr class="divider">${kv([[t('market.method'), t('method.' + o.method)], o.method === 'delivery' ? [t('market.address'), o.address] : [t('seller.pickup'), seller?.store?.pickup || '—'], [t('market.payment'), t('pay.' + o.payment)], o.refund.status !== 'none' ? [t('market.refund'), html`${refundBadge(o.refund)} ${o.refund.reason ? t(o.refund.reason === 'order.cancelled' ? 'rf.cancelReason' : 'x', {}) === 'x' ? o.refund.reason : t('rf.cancelReason') : ''}`] : null])}
      ${o.refund.simulated ? html`<p class="xs muted">${t('rf.sim')}</p>` : ''}</section>
      <section class="card card-pad"><h3 style="margin-bottom:12px">${t('market.actions')}</h3><div class="row">
        <button class="btn btn-ghost" data-act="receipt" data-id=${o.id}>${icon('receipt', 'sm')} ${t('market.receipt')}</button><button class="btn btn-ghost" data-act="contactSeller" data-id=${o.sellerId} data-name=${o.id}>${icon('message', 'sm')} ${t('market.contact')}</button>
        ${M.canCancel(o, state.user) ? html`<button class="btn btn-ghost" style="color:var(--danger)" data-act="cancelOrder" data-id=${o.id}>${icon('x', 'sm')} ${t('market.cancelOrder')}</button>` : ''}
        ${['ready', 'shipped'].includes(o.status) ? html`<button class="btn btn-market" data-act="markReceived" data-id=${o.id}>${icon('check', 'sm')} ${t('market.markReceived')}</button>` : ''}
        ${o.status === 'completed' && o.refund.status === 'none' ? html`<button class="btn btn-ghost" data-act="refundReq" data-id=${o.id}>${icon('refresh', 'sm')} ${t('market.requestRefund')}</button>` : ''}</div>
        ${o.status === 'completed' ? html`<hr class="divider"><div class="stack" style="gap:8px"><b class="small">${t('market.rateItems')}</b>${o.items.map((i) => html`<div class="row between"><span class="small">${i.emoji} ${i.name}</span>${reviewed.has(i.productId) ? html`<span class="badge ok">${icon('check', 'sm')} ${t('market.reviewed')}</span>` : html`<button class="btn btn-soft btn-sm" data-act="reviewItem" data-oid=${o.id} data-pid=${i.productId} data-name=${i.name}>${icon('star', 'sm')} ${t('market.review')}</button>`}</div>`)}</div>` : ''}</section></div>
      <aside class="card card-pad sticky-card"><h2 style="margin-bottom:14px">${icon('truck')} ${t('market.tracking')}</h2>${orderTimeline(o)}</aside></div>`;
}

act({
  fav: async (el) => { const on = await M.toggleFavourite(state.user, el.dataset.id); toast(t(on ? 'market.favAdded' : 'market.favRemoved'), 'success'); refresh(); },
  qty: (el) => { const span = el.parentElement.querySelector('[data-qty]'); const max = Number(el.parentElement.querySelector('[data-max]')?.dataset.max || 99); span.textContent = Math.max(1, Math.min(max, Number(span.textContent) + Number(el.dataset.d))); },
  addCart: async (el) => { const q = Number(document.querySelector('[data-qty]')?.textContent || 1); await M.addToCart(state.user, el.dataset.id, q); toast(t('market.added'), 'success', { href: '#/student/market/cart' }); refresh(); },
  buyNow: async (el) => { const q = Number(document.querySelector('[data-qty]')?.textContent || 1); await M.addToCart(state.user, el.dataset.id, q); go('student/market/checkout'); },
  gallery: (el) => { view.gallery = { id: el.dataset.id, i: Number(el.dataset.i) }; refresh(); },
  cartQty: async (el) => { const lines = await M.cartLines(state.user.id); const l = lines.find((x) => x.product.id === el.dataset.id); await M.setQty(state.user, el.dataset.id, l.wanted + Number(el.dataset.d)); refresh(); },
  cartRemove: async (el) => { await M.removeFromCart(state.user, el.dataset.id); refresh(); },
  useVoucher: (el) => { view.voucher = el.dataset.code; refresh(); },
  clearVoucher: () => { view.voucher = ''; refresh(); },
  contactSeller: (el) => openModal({ title: t('market.contact'), body: html`<form data-form="contact" data-id=${el.dataset.id} data-name=${el.dataset.name || ''}><p class="banner info small" style="margin-bottom:12px">${icon('info', 'sm')}<span>${t('market.contactSim')}</span></p>${field({ name: 'message', label: t('market.message'), type: 'textarea', required: true, attrs: 'maxlength="300"', value: el.dataset.name ? t('market.contactDefault', { name: el.dataset.name }) : '' })}<div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" type="button" data-act="closeModal">${t('common.cancel')}</button><button class="btn btn-primary" type="submit">${icon('send', 'sm')} ${t('common.send')}</button></div></form>` }),
  reportProduct: (el) => openModal({ title: t('market.report'), body: html`<form data-form="reportProduct" data-id=${el.dataset.id}>${field({ name: 'reason', label: t('market.reportReason'), type: 'textarea', required: true, attrs: 'maxlength="200"' })}<div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" type="button" data-act="closeModal">${t('common.cancel')}</button><button class="btn btn-danger" type="submit">${t('market.report')}</button></div></form>` }),
  reviewItem: (el) => openModal({ title: `${t('market.review')} — ${el.dataset.name}`, body: html`<form data-form="review" data-oid=${el.dataset.oid} data-pid=${el.dataset.pid}><div class="field"><span class="label">${t('rating.label')}</span>${starsInput('rating', 5)}</div>${field({ name: 'comment', label: t('market.comment'), type: 'textarea', attrs: 'maxlength="500"' })}<div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" type="button" data-act="closeModal">${t('common.cancel')}</button><button class="btn btn-primary" type="submit">${t('common.submit')}</button></div></form>` }),
  cancelOrder: async (el) => { if (!(await confirmDialog({ message: t('market.cancelConfirm'), danger: true, confirmLabel: t('market.cancelOrder') }))) return; await M.cancelOrder(state.user, el.dataset.id, 'Cancelled by buyer'); toast(t('market.cancelled'), 'success'); refresh(); },
  markReceived: async (el) => { await M.advanceOrder(state.user, el.dataset.id, 'completed'); toast(t('market.receivedOk'), 'success'); refresh(); },
  refundReq: (el) => openModal({ title: t('market.requestRefund'), body: html`<form data-form="refund" data-id=${el.dataset.id}>${field({ name: 'reason', label: t('market.reportReason'), type: 'textarea', required: true, attrs: 'maxlength="200"' })}<p class="xs muted">${t('rf.sim')}</p><div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" type="button" data-act="closeModal">${t('common.cancel')}</button><button class="btn btn-primary" type="submit">${t('common.submit')}</button></div></form>` }),
  receipt: async (el) => { const o = await db.get('orders', el.dataset.id); const [s, b] = await Promise.all([db.get('users', o.sellerId), db.get('users', o.studentId)]); const txt = receiptText(o, s?.store?.name || '', b?.name || '');
    openModal({ title: t('market.receipt'), body: html`<pre class="receipt pre-wrap">${txt}</pre>`, actions: html`<button class="btn btn-ghost" data-act="printReceipt">${icon('receipt', 'sm')} ${t('common.print')}</button><button class="btn btn-primary" data-act="dlReceipt" data-id=${o.id}>${icon('download', 'sm')} ${t('common.download')}</button>`, size: '' }); },
  printReceipt: () => window.print(),
  dlReceipt: async (el) => { const o = await db.get('orders', el.dataset.id); const [s, b] = await Promise.all([db.get('users', o.sellerId), db.get('users', o.studentId)]); download(`receipt-${o.id}.txt`, receiptText(o, s?.store?.name || '', b?.name || ''), 'text/plain'); }
});
onForm({
  applyVoucher: async (f) => { const code = (formData(f).code || '').trim(); view.voucher = code; if (code) { try { await M.findVoucher(code, await M.cartLines(state.user.id)); toast(t('market.voucherOk'), 'success'); } catch (e) { view.voucher = ''; throw e; } } refresh(); },
  checkout: async (f) => {
    const d = formData(f); const ck = view.ck || {}; const rules = { phone: [['max', 20]] }; if (d.method === 'delivery') rules.address = ['required', ['min', 5]];
    if (!showErrors(f, validate(d, rules))) return;
    const r = await M.checkout(state.user, { method: d.method, address: d.address, phone: d.phone, payment: d.payment, voucherCode: view.voucher });
    view.voucher = ''; view.ck = { ...ck, address: '' }; toast(t('market.orderPlaced'), 'success'); go(`student/market/orders/confirm/${r.groupId}`);
  },
  contact: async (f) => { const d = formData(f); const e = validate(d, { message: ['required'] }); if (!showErrors(f, e)) return; await M.contactSeller(state.user, f.dataset.id, d.message, f.dataset.name); closeModal(); toast(t('market.sent'), 'success'); },
  reportProduct: async (f) => { const d = formData(f); if (!showErrors(f, validate(d, { reason: ['required'] }))) return; await M.reportProduct(state.user, f.dataset.id, d.reason); closeModal(); toast(t('market.reported'), 'success'); },
  review: async (f) => { const d = formData(f); await M.addReview(state.user, { productId: f.dataset.pid, orderId: f.dataset.oid, rating: d.rating, comment: d.comment }); closeModal(); toast(t('market.reviewThanks'), 'success'); refresh(); },
  refund: async (f) => { const d = formData(f); if (!showErrors(f, validate(d, { reason: ['required'] }))) return; await M.requestRefund(state.user, f.dataset.id, d.reason); closeModal(); toast(t('market.refundSent'), 'success'); refresh(); }
});
defineRoutes('student', { market: async (ctx) => { const [a, ...rest] = ctx.args; const c = { ...ctx, args: rest };
  if (a === 'product') return product(c); if (a === 'seller') return sellerPage(c); if (a === 'favourites') return favourites(c); if (a === 'cart') return cartView(ctx.user, false); if (a === 'checkout') return cartView(ctx.user, true); if (a === 'orders') return orders(c); return discover(ctx); } });
void opts; void fmtDate;
