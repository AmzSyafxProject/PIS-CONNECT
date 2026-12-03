import { html } from '../../components/html.js';
import { icon } from '../../components/icons.js';
import { openModal } from '../../components/modal.js';
import { t } from '../../i18n/index.js';

// Guided walkthrough: four connected cross-role scenarios the evaluator can step through.
const SCENARIOS = [
  { k: 'A', icon: 'aduan', tone: 'aduan', steps: [['student', '/student/aduan/new', 'walk.a1'], ['admin', '/admin/complaints', 'walk.a2'], ['student', '/student/aduan/mine', 'walk.a3']] },
  { k: 'B', icon: 'market', tone: 'market', steps: [['seller', '/seller/products', 'walk.b1'], ['admin', '/admin/moderation', 'walk.b1b'], ['student', '/student/market', 'walk.b2'], ['seller', '/seller/orders', 'walk.b3'], ['student', '/student/market/orders', 'walk.b4']] },
  { k: 'C', icon: 'campus', tone: 'campus', steps: [['admin', '/admin/campus/announcements', 'walk.c1'], ['student', '/student/campus/announcements', 'walk.c2']] },
  { k: 'D', icon: 'shield', tone: 'indigo', steps: [['admin', '/admin/sellers', 'walk.d1'], ['seller', '/seller/dashboard', 'walk.d2']] }
];
export function openWalkthrough() {
  openModal({ title: t('demo.walk'), size: 'wide', body: html`<p class="muted" style="margin-bottom:14px">${t('walk.intro')}</p>
    ${SCENARIOS.map((s) => html`<div class="card card-pad" style="margin-bottom:14px"><div class="card-head"><h3><span class="list-row ico ${s.tone}" style="display:inline-grid;width:34px;height:34px;border-radius:11px">${icon(s.icon, 'sm')}</span> ${t('walk.' + s.k)}</h3></div>
      <p class="small muted" style="margin:-6px 0 12px">${t('walk.' + s.k + 'd')}</p>
      ${s.steps.map(([role, to, key], i) => html`<div class="walk-step"><span class="n">${i + 1}</span><div class="grow"><div class="strong small">${t('role.' + role)}</div><div class="small muted">${t(key)}</div></div><button class="btn btn-soft btn-sm" data-act="walkGo" data-role=${role} data-to=${to}>${t('walk.go')}</button></div>`)}</div>`)}
    <p class="xs muted">${t('walk.note')}</p>` });
}
