// Marketplace business logic: catalogue, cart, vouchers, multi-seller checkout, orders, refunds, moderation.
import { db, atomic, bumpCounter, getSettings } from '../../services/database.service.js';
import { saveImage, deleteImage } from '../../services/storage.service.js';
import { notify, notifyRole } from '../../services/notification.service.js';
import { logActivity } from '../../services/analytics.service.js';
import { ORDER_FLOW_DELIVERY, ORDER_FLOW_PICKUP, PRODUCT_CATS, PAYMENTS } from '../../utils/constants.js';
import { fail, uid, groupBy, sum } from '../../utils/helpers.js';
import { money } from '../../utils/formatting.js';

const promoActive = (p) => p.promo && p.promo.price != null && (!p.promo.endsAt || p.promo.endsAt > Date.now());
export const effectivePrice = (p) => (promoActive(p) ? p.promo.price : p.price);
export const flowFor = (o) => (o.method === 'delivery' ? ORDER_FLOW_DELIVERY : ORDER_FLOW_PICKUP);
export const isSellerLive = (s) => s && s.status === 'active' && s.verification === 'verified' && s.store?.open !== false;
export const isLive = (p, seller) => p.status === 'approved' && p.available && isSellerLive(seller);

export function ratingOf(reviews, pid) { const r = reviews.filter((x) => x.productId === pid); return { avg: r.length ? sum(r, (x) => x.rating) / r.length : 0, count: r.length }; }
export async function catalogue({ liveOnly = true } = {}) {
  const [products, users, reviews] = await Promise.all([db.all('products'), db.all('users'), db.all('reviews')]);
  const byId = Object.fromEntries(users.map((u) => [u.id, u]));
  return products.filter((p) => !liveOnly || isLive(p, byId[p.sellerId])).map((p) => ({ ...p, seller: byId[p.sellerId], ...(() => { const r = ratingOf(reviews, p.id); return { rating: r.avg, ratingCount: r.count }; })(), unit: effectivePrice(p), onPromo: promoActive(p) }));
}

// ---- Cart ----
export const getCart = async (uidv) => (await db.get('carts', uidv)) || { id: uidv, items: [] };
async function saveCart(cart) { await db.put('carts', cart); }
export async function cartLines(uidv) {
  const cart = await getCart(uidv); const lines = [];
  const users = Object.fromEntries((await db.all('users')).map((u) => [u.id, u]));
  for (const it of cart.items) {
    const p = await db.get('products', it.productId); if (!p) continue;
    const seller = users[p.sellerId];
    const live = isLive(p, seller);
    lines.push({ product: p, seller, qty: Math.min(it.qty, Math.max(p.stock, 0)) || 0, wanted: it.qty, unit: effectivePrice(p), live });
  }
  return lines;
}
export async function cartCount(uidv) { return sum((await getCart(uidv)).items, (i) => i.qty); }
export async function addToCart(user, pid, qty = 1) {
  const p = await db.get('products', pid); if (!p) throw fail('err.notFound');
  const seller = await db.get('users', p.sellerId);
  if (!isLive(p, seller)) throw fail('market.unavailable');
  if (p.sellerId === user.id) throw fail('market.ownProduct');
  const cart = await getCart(user.id); const ex = cart.items.find((i) => i.productId === pid);
  const next = (ex?.qty || 0) + qty;
  if (p.stock <= 0) throw fail('market.outOfStock');
  if (next > p.stock) throw fail('market.stockLimit', { n: p.stock });
  if (ex) ex.qty = next; else cart.items.push({ productId: pid, qty });
  await saveCart(cart);
}
export async function setQty(user, pid, qty) {
  const cart = await getCart(user.id); const ex = cart.items.find((i) => i.productId === pid); if (!ex) return;
  const p = await db.get('products', pid);
  if (qty < 1) cart.items = cart.items.filter((i) => i.productId !== pid);
  else if (qty > p.stock) throw fail('market.stockLimit', { n: p.stock });
  else ex.qty = qty;
  await saveCart(cart);
}
export const removeFromCart = async (user, pid) => { const c = await getCart(user.id); c.items = c.items.filter((i) => i.productId !== pid); await saveCart(c); };
export const clearCart = async (uidv) => saveCart({ id: uidv, items: [] });

// ---- Vouchers & pricing (integer sen arithmetic keeps totals exact) ----
export async function findVoucher(code, lines) {
  const c = String(code || '').trim().toUpperCase(); if (!c) return null;
  const v = await db.find('vouchers', (x) => x.code.toUpperCase() === c);
  if (!v || !v.active) throw fail('voucher.invalid');
  if (v.expiresAt && v.expiresAt < Date.now()) throw fail('voucher.expired');
  if (v.maxUses && v.used >= v.maxUses) throw fail('voucher.usedUp');
  if (v.sellerId && !lines.some((l) => l.product.sellerId === v.sellerId)) throw fail('voucher.notEligible');
  const base = v.sellerId ? sum(lines.filter((l) => l.product.sellerId === v.sellerId), (l) => l.unit * l.qty) : sum(lines, (l) => l.unit * l.qty);
  if (base < v.minSpend) throw fail('voucher.min', { n: money(v.minSpend) });
  return v;
}
export function priceCart(lines, voucher, method, settings) {
  const sen = (n) => Math.round(n * 100);
  const groups = Object.entries(groupBy(lines, (l) => l.product.sellerId)).map(([sellerId, ls]) => ({ sellerId, seller: ls[0].seller, lines: ls, subtotal: sum(ls, (l) => sen(l.unit) * l.qty), discount: 0, delivery: 0, total: 0 }));
  const allSub = sum(groups, (g) => g.subtotal);
  if (voucher) {
    const eligible = voucher.sellerId ? groups.filter((g) => g.sellerId === voucher.sellerId) : groups;
    const base = sum(eligible, (g) => g.subtotal);
    let disc = voucher.type === 'percent' ? Math.round(base * voucher.value / 100) : Math.min(sen(voucher.value), base);
    let left = disc;
    eligible.forEach((g, i) => { const share = i === eligible.length - 1 ? left : Math.min(left, Math.round(disc * g.subtotal / base)); g.discount = share; left -= share; });
  }
  groups.forEach((g) => {
    g.delivery = method === 'delivery' && g.subtotal < sen(settings.freeDeliveryOver) ? sen(settings.deliveryFee) : 0;
    g.total = g.subtotal - g.discount + g.delivery;
  });
  const r = (n) => n / 100;
  groups.forEach((g) => { g.subtotal = r(g.subtotal); g.discount = r(g.discount); g.delivery = r(g.delivery); g.total = r(g.total); });
  return { groups, subtotal: r(allSub), discount: r(sum(groups, (g) => g.discount * 100)), delivery: r(sum(groups, (g) => g.delivery * 100)), total: r(sum(groups, (g) => g.total * 100)) };
}

// ---- Checkout (atomic: stock validation + decrement + order creation) ----
export async function checkout(user, { method, address, phone, payment, voucherCode }) {
  if (!['delivery', 'pickup'].includes(method)) throw fail('err.generic');
  if (!PAYMENTS.includes(payment)) throw fail('err.generic');
  if (method === 'delivery' && !String(address || '').trim()) throw fail('v.required');
  const settings = await getSettings();
  const created = await atomic(async () => {
    const lines = (await cartLines(user.id));
    if (!lines.length) throw fail('market.emptyCart');
    for (const l of lines) {
      if (!l.live) throw fail('market.unavailableItem', { name: l.product.name });
      if (l.wanted > l.product.stock) throw fail('market.insufficient', { name: l.product.name, n: l.product.stock });
    }
    const voucher = voucherCode ? await findVoucher(voucherCode, lines) : null;
    const price = priceCart(lines, voucher, method, settings);
    const groupId = uid('GRP'); const now = Date.now(); const orders = [];
    for (const g of price.groups) {
      const n = await bumpCounter('order');
      const items = g.lines.map((l) => ({ productId: l.product.id, name: l.product.name, price: l.unit, qty: l.wanted, emoji: l.product.emoji || '' }));
      const o = { id: `ORD-${new Date().getFullYear()}-${String(n).padStart(4, '0')}`, groupId, studentId: user.id, studentName: user.name, sellerId: g.sellerId, items, subtotal: g.subtotal, discount: g.discount, delivery: g.delivery, total: g.total, voucherCode: voucher ? voucher.code : null, method, address: method === 'delivery' ? address.trim() : '', phone: phone || '', payment, status: 'pending', refund: { status: 'none' }, createdAt: now, updatedAt: now, timeline: [{ status: 'pending', at: now }] };
      for (const l of g.lines) { const p = await db.get('products', l.product.id); p.stock -= l.wanted; p.sold = (p.sold || 0) + l.wanted; await db.put('products', p); }
      await db.put('orders', o); orders.push(o);
    }
    if (voucher) { voucher.used += 1; await db.put('vouchers', voucher); }
    await clearCart(user.id);
    return { orders, groupId, price };
  });
  for (const o of created.orders) {
    await notify(o.sellerId, { type: 'order', titleKey: 'n.ord.new.t', bodyKey: 'n.ord.new.b', params: { id: o.id, name: user.name, total: money(o.total) }, link: '/seller/orders', priority: 'high' });
    await notify(user.id, { type: 'order', titleKey: 'n.ord.t', bodyKey: 'n.ord.placed', params: { id: o.id }, link: `/student/market/orders/${o.id}` });
    await logActivity({ action: 'order.create', targetType: 'order', targetId: o.id, details: `${money(o.total)} · ${o.method}` });
  }
  return created;
}

// ---- Order lifecycle ----
async function restoreStock(o) {
  for (const it of o.items) { const p = await db.get('products', it.productId); if (p) { p.stock += it.qty; p.sold = Math.max(0, (p.sold || 0) - it.qty); await db.put('products', p); } }
}
export const canCancel = (o, actor) => {
  if (['completed', 'cancelled'].includes(o.status)) return false;
  if (actor.role === 'student') return o.status === 'pending';
  return true;
};
export async function advanceOrder(actor, id, status) {
  const o = await db.get('orders', id); if (!o) throw fail('err.notFound');
  const flow = flowFor(o);
  if (actor.role === 'seller' && o.sellerId !== actor.id) throw fail('err.denied');
  if (actor.role === 'student' && (o.studentId !== actor.id || status !== 'completed' || !['ready', 'shipped'].includes(o.status))) throw fail('err.denied');
  const from = flow.indexOf(o.status), to = flow.indexOf(status);
  if (to < 0 || to !== from + 1) throw fail('order.badTransition');
  o.status = status; o.updatedAt = Date.now(); o.timeline.push({ status, at: Date.now() });
  await db.put('orders', o);
  await logActivity({ action: 'order.status', targetType: 'order', targetId: id, details: `Status → ${status}` });
  if (actor.role === 'student') await notify(o.sellerId, { type: 'order', titleKey: 'n.ord.t', bodyKey: 'n.ord.received', params: { id }, link: '/seller/orders' });
  else await notify(o.studentId, { type: 'order', titleKey: 'n.ord.t', bodyKey: `n.ord.${status}`, params: { id }, link: `/student/market/orders/${id}` });
  return o;
}
export async function cancelOrder(actor, id, reason = '') {
  const o = await atomic(async () => {
    const x = await db.get('orders', id); if (!x) throw fail('err.notFound');
    if (!canCancel(x, actor)) throw fail('order.cantCancel');
    if (actor.role === 'student' && x.studentId !== actor.id) throw fail('err.denied');
    if (actor.role === 'seller' && x.sellerId !== actor.id) throw fail('err.denied');
    x.status = 'cancelled'; x.updatedAt = Date.now(); x.cancelReason = reason; x.cancelledBy = actor.role;
    x.timeline.push({ status: 'cancelled', at: Date.now(), note: reason });
    if (x.payment !== 'cod') x.refund = { status: 'refunded', amount: x.total, at: Date.now(), reason: 'order.cancelled', simulated: true };
    await restoreStock(x); await db.put('orders', x); return x;
  });
  await logActivity({ action: 'order.cancel', targetType: 'order', targetId: id, details: `Cancelled by ${actor.role}${reason ? `: ${reason.slice(0, 60)}` : ''}`, audit: actor.role === 'admin' });
  if (actor.role === 'student') await notify(o.sellerId, { type: 'order', titleKey: 'n.ord.t', bodyKey: 'n.ord.cancelled', params: { id }, link: '/seller/orders' });
  else await notify(o.studentId, { type: 'order', titleKey: 'n.ord.t', bodyKey: 'n.ord.cancelled', params: { id }, link: `/student/market/orders/${id}` });
  if (o.refund.status === 'refunded') await notify(o.studentId, { type: 'order', titleKey: 'n.ord.t', bodyKey: 'n.ord.refunded', params: { id }, link: `/student/market/orders/${id}` });
  return o;
}
export async function requestRefund(user, id, reason) {
  const o = await db.get('orders', id); if (!o || o.studentId !== user.id) throw fail('err.denied');
  if (o.status !== 'completed' || o.refund.status !== 'none') throw fail('order.noRefund');
  if (!reason.trim()) throw fail('v.required');
  o.refund = { status: 'requested', reason: reason.trim(), amount: o.total, at: Date.now() }; o.updatedAt = Date.now(); await db.put('orders', o);
  await logActivity({ action: 'refund.request', targetType: 'order', targetId: id, details: reason.slice(0, 80) });
  await notify(o.sellerId, { type: 'order', titleKey: 'n.ord.refundReq.t', bodyKey: 'n.ord.refundReq.b', params: { id }, link: '/seller/orders', priority: 'high' });
  await notifyRole('admin', { type: 'order', titleKey: 'n.ord.refundReq.t', bodyKey: 'n.ord.refundReq.b', params: { id }, link: '/admin/orders' });
}
export async function resolveRefund(actor, id, approve) {
  const o = await db.get('orders', id); if (!o || o.refund.status !== 'requested') throw fail('order.noRefund');
  if (actor.role === 'seller' && o.sellerId !== actor.id) throw fail('err.denied');
  o.refund.status = approve ? 'refunded' : 'rejected'; o.refund.resolvedAt = Date.now(); o.refund.simulated = true; o.updatedAt = Date.now(); await db.put('orders', o);
  await logActivity({ action: 'refund.resolve', targetType: 'order', targetId: id, details: approve ? 'Refund approved (simulated)' : 'Refund rejected', audit: actor.role === 'admin' });
  await notify(o.studentId, { type: 'order', titleKey: 'n.ord.t', bodyKey: approve ? 'n.ord.refunded' : 'n.ord.refundNo', params: { id }, link: `/student/market/orders/${id}` });
}

// ---- Reviews / messaging / reports ----
export async function addReview(user, { productId, orderId, rating, comment }) {
  const o = await db.get('orders', orderId);
  if (!o || o.studentId !== user.id || o.status !== 'completed' || !o.items.some((i) => i.productId === productId)) throw fail('review.notAllowed');
  if (await db.find('reviews', (r) => r.orderId === orderId && r.productId === productId)) throw fail('review.exists');
  const r = Number(rating); if (!(r >= 1 && r <= 5)) throw fail('review.rating');
  const p = await db.get('products', productId);
  await db.put('reviews', { id: uid('rv'), productId, orderId, userId: user.id, sellerId: o.sellerId, rating: r, comment: (comment || '').trim().slice(0, 500), at: Date.now() });
  await notify(o.sellerId, { type: 'seller', titleKey: 'n.rev.t', bodyKey: 'n.rev.b', params: { product: p?.name || '', rating: r }, link: '/seller/reviews' });
}
export async function contactSeller(user, sellerId, message, productName = '') {
  if (!message.trim()) throw fail('v.required');
  await notify(sellerId, { type: 'seller', titleKey: 'n.msg.t', bodyKey: 'n.msg.b', params: { name: user.name, text: message.trim().slice(0, 140), product: productName }, link: '/seller/dashboard' });
  await logActivity({ action: 'seller.contact', targetType: 'user', targetId: sellerId, details: productName });
}
export async function reportProduct(user, pid, reason) {
  if (!reason.trim()) throw fail('v.required');
  const p = await db.get('products', pid); if (p.reported.some((r) => r.by === user.id)) throw fail('market.alreadyReported');
  p.reported.push({ by: user.id, reason: reason.trim().slice(0, 200), at: Date.now() }); await db.put('products', p);
  await notifyRole('admin', { type: 'seller', titleKey: 'n.rep.t', bodyKey: 'n.rep.b', params: { name: p.name }, link: '/admin/moderation' });
}
export async function toggleFavourite(user, pid) {
  const id = `${user.id}:${pid}`; const ex = await db.get('favourites', id);
  if (ex) { await db.del('favourites', id); return false; }
  await db.put('favourites', { id, userId: user.id, productId: pid }); return true;
}

// ---- Seller: products / promos / vouchers ----
export async function saveProduct(seller, data, files = [], existingId = null) {
  if (!PRODUCT_CATS.includes(data.category)) throw fail('v.required');
  const price = Number(data.price), stock = parseInt(data.stock, 10);
  let p = existingId ? await db.get('products', existingId) : null;
  if (existingId && (!p || p.sellerId !== seller.id)) throw fail('err.denied');
  const previous = p?.imageIds || [];
  const keep = [...new Set(data.keepImages || [])].filter((id) => previous.includes(id));
  if (keep.length + files.length > 4) throw fail('v.imgCount', { n: 4 });
  const newIds = [];
  try {
    for (const file of files) if (file && file.size) newIds.push(await saveImage(file));
    p ||= { id: uid('p'), sellerId: seller.id, sold: 0, reported: [], status: 'pending', createdAt: Date.now() };
    Object.assign(p, { imageIds: [...keep, ...newIds], name: data.name.trim(), desc: data.desc.trim(), price, stock, category: data.category, available: !!data.available, emoji: data.emoji || p.emoji || '' });
    if (p.promo && p.promo.price >= price) p.promo = null;
    await db.put('products', p);
  } catch (e) {
    // A corrupt/unsupported photo must not leave partial uploads or delete existing product photos.
    await Promise.all(newIds.map(deleteImage)); throw e;
  }
  await Promise.all(previous.filter((id) => !keep.includes(id)).map(deleteImage));
  await logActivity({ action: existingId ? 'product.update' : 'product.create', targetType: 'product', targetId: p.id, details: p.name });
  if (!existingId) await notifyRole('admin', { type: 'seller', titleKey: 'n.prod.new.t', bodyKey: 'n.prod.new.b', params: { name: p.name, store: seller.store?.name || seller.name }, link: '/admin/moderation' });
  return p;
}
export async function deleteProduct(seller, id) {
  const p = await db.get('products', id); if (!p || (p.sellerId !== seller.id && seller.role !== 'admin')) throw fail('err.denied');
  for (const img of p.imageIds || []) await deleteImage(img);
  await db.del('products', id);
  for (const r of await db.where('reviews', (x) => x.productId === id)) await db.del('reviews', r.id);
  for (const f of await db.where('favourites', (x) => x.productId === id)) await db.del('favourites', f.id);
  await logActivity({ action: 'product.delete', targetType: 'product', targetId: id, details: p.name, audit: seller.role === 'admin' });
}
export async function adjustStock(seller, id, delta) {
  return atomic(async () => { const p = await db.get('products', id); if (!p || p.sellerId !== seller.id) throw fail('err.denied'); p.stock = Math.max(0, p.stock + delta); await db.put('products', p); return p; });
}
export async function setPromo(seller, id, { type, price, hours }) {
  const p = await db.get('products', id); if (!p || p.sellerId !== seller.id) throw fail('err.denied');
  const pr = Number(price); if (!(pr > 0 && pr < p.price)) throw fail('promo.price');
  p.promo = { type, price: pr, endsAt: type === 'flash' ? Date.now() + Math.max(1, Number(hours) || 1) * 3600e3 : null };
  await db.put('products', p); await logActivity({ action: 'promo.set', targetType: 'product', targetId: id, details: `${type} ${money(pr)}` });
}
export async function clearPromo(seller, id) { const p = await db.get('products', id); if (!p || p.sellerId !== seller.id) throw fail('err.denied'); p.promo = null; await db.put('products', p); }
export async function saveVoucher(seller, data, existingId) {
  const code = data.code.trim().toUpperCase();
  const dup = await db.find('vouchers', (v) => v.code.toUpperCase() === code && v.id !== existingId); if (dup) throw fail('voucher.dup');
  const v = existingId ? await db.get('vouchers', existingId) : { id: uid('v'), used: 0 };
  if (existingId && v.sellerId !== seller.id) throw fail('err.denied');
  Object.assign(v, { code, sellerId: seller.id, type: data.type, value: Number(data.value), minSpend: Number(data.minSpend) || 0, maxUses: parseInt(data.maxUses, 10) || 0, expiresAt: data.expires ? new Date(data.expires + 'T23:59:59').getTime() : null, active: !!data.active, label: `${seller.store?.name || seller.name}: ${data.type === 'percent' ? data.value + '%' : 'RM ' + data.value} off${Number(data.minSpend) ? ` over RM ${data.minSpend}` : ''}` });
  if (v.type === 'percent' && (v.value <= 0 || v.value > 90)) throw fail('promo.pct');
  await db.put('vouchers', v); await logActivity({ action: 'voucher.save', targetType: 'voucher', targetId: v.id, details: v.code });
}

// ---- Admin moderation ----
export async function moderateProduct(admin, id, decision, reason = '') {
  const p = await db.get('products', id); if (!p) throw fail('err.notFound');
  if (decision === 'rejected' && !reason.trim()) throw fail('aduan.rejectNote');
  p.status = decision; p.modNote = reason; p.modAt = Date.now(); await db.put('products', p);
  await logActivity({ action: `product.${decision}`, targetType: 'product', targetId: id, details: `${p.name}${reason ? ` — ${reason.slice(0, 60)}` : ''}`, audit: true });
  await notify(p.sellerId, { type: 'seller', titleKey: 'n.prod.t', bodyKey: `n.prod.${decision}`, params: { name: p.name, reason }, link: '/seller/products' });
}
export async function dismissReports(admin, id) { const p = await db.get('products', id); p.reported = []; await db.put('products', p); await logActivity({ action: 'product.dismiss', targetType: 'product', targetId: id, details: 'Reports dismissed', audit: true }); }
export async function verifySeller(admin, id, approve, reason = '') {
  const u = await db.get('users', id); if (!u || u.role !== 'seller') throw fail('err.notFound');
  if (!approve && !reason.trim()) throw fail('aduan.rejectNote');
  u.verification = approve ? 'verified' : 'rejected'; u.verifiedAt = Date.now(); u.verifyNote = reason; await db.put('users', u);
  await logActivity({ action: approve ? 'seller.verify' : 'seller.reject', targetType: 'user', targetId: id, details: `${u.store?.name || u.name}${reason ? ` — ${reason.slice(0, 60)}` : ''}`, audit: true });
  await notify(id, { type: 'seller', titleKey: approve ? 'n.sel.approved.t' : 'n.sel.rejected.t', bodyKey: approve ? 'n.sel.approved.b' : 'n.sel.rejected.b', params: { reason }, link: '/seller/dashboard', priority: 'high' });
}
