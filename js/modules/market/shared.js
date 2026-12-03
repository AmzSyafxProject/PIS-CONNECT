import { html } from '../../components/html.js';
import { t } from '../../i18n/index.js';
import { flowFor } from './market.service.js';
import { money, fmtDateTime } from '../../utils/formatting.js';

const TONE = { pending: 'warn', confirmed: 'campus', preparing: 'indigo', shipped: 'aduan', ready: 'aduan', completed: 'ok', cancelled: 'danger' };
export const orderBadge = (s) => html`<span class="badge ${TONE[s]}"><span class="dot"></span>${t('os.' + s)}</span>`;
export const refundBadge = (r) => !r || r.status === 'none' ? '' : html`<span class="badge ${r.status === 'refunded' ? 'ok' : r.status === 'rejected' ? 'danger' : 'warn'}">${t('rf.' + r.status)}</span>`;
export function orderTimeline(o) {
  const flow = flowFor(o); const done = Object.fromEntries(o.timeline.map((e) => [e.status, e]));
  if (o.status === 'cancelled') return html`<div class="timeline">${o.timeline.map((e) => html`<div class="tl-item ${e.status === 'cancelled' ? 'rejected' : 'done'}"><span class="tl-dot"></span><b>${t('os.' + e.status)}</b><div class="muted xs">${fmtDateTime(e.at)}</div>${e.note ? html`<div class="small">${e.note}</div>` : ''}</div>`)}</div>`;
  return html`<div class="timeline">${flow.map((s) => html`<div class="tl-item ${done[s] ? 'done' : 'pending'}"><span class="tl-dot"></span><b>${t('os.' + s)}</b>${done[s] ? html`<div class="muted xs">${fmtDateTime(done[s].at)}</div>` : ''}</div>`)}</div>`;
}
export const itemsList = (o) => html`${o.items.map((i) => html`<div class="sum-row"><span>${i.emoji} ${i.name} <span class="muted">× ${i.qty}</span></span><span>${money(i.price * i.qty)}</span></div>`)}`;
export const totals = (o) => html`<div class="sum-row"><span class="muted">${t('market.subtotal')}</span><span>${money(o.subtotal)}</span></div>${o.discount ? html`<div class="sum-row"><span class="muted">${t('market.discount')}${o.voucherCode ? ` (${o.voucherCode})` : ''}</span><span style="color:var(--market)">− ${money(o.discount)}</span></div>` : ''}<div class="sum-row"><span class="muted">${t('market.delivery')}</span><span>${o.delivery ? money(o.delivery) : t('market.free')}</span></div><div class="sum-row total"><span>${t('market.total')}</span><span>${money(o.total)}</span></div>`;
export function receiptText(o, sellerName, buyerName) {
  const L = [`PIS CONNECT — ${t('receipt.title')}`, `${t('receipt.sim')}`, '------------------------------', `${t('receipt.order')}: ${o.id}`, `${t('receipt.date')}: ${fmtDateTime(o.createdAt)}`, `${t('receipt.store')}: ${sellerName}`, `${t('receipt.buyer')}: ${buyerName}`, `${t('market.method')}: ${t('method.' + o.method)}`, `${t('market.payment')}: ${t('pay.' + o.payment)}`, '------------------------------'];
  o.items.forEach((i) => L.push(`${i.name} x${i.qty}  ${money(i.price * i.qty)}`));
  L.push('------------------------------', `${t('market.subtotal')}: ${money(o.subtotal)}`);
  if (o.discount) L.push(`${t('market.discount')}: -${money(o.discount)}`);
  L.push(`${t('market.delivery')}: ${money(o.delivery)}`, `${t('market.total')}: ${money(o.total)}`, '------------------------------', `${t('receipt.status')}: ${t('os.' + o.status)}`);
  return L.join('\n');
}
