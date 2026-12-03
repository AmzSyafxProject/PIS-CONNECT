// Generic view-state helpers: search boxes, selects and chip filters that persist in memory between re-renders.
import { html, raw } from './html.js';
import { icon } from './icons.js';
import { act, onInput, onChange } from './actions.js';
import { view, refresh } from '../state.js';
import { debounce } from '../utils/helpers.js';
import { t } from '../i18n/index.js';

export const vs = (ns, defaults = {}) => (view[ns] ||= { ...defaults });
const apply = debounce((el) => { vs(el.dataset.ns)[el.dataset.k] = el.value; if (el.dataset.reset) vs(el.dataset.ns)[el.dataset.reset] = 0; refresh(); }, 220);
act({ vset: (el) => { vs(el.dataset.ns)[el.dataset.k] = el.dataset.v; if (el.dataset.reset) vs(el.dataset.ns)[el.dataset.reset] = 0; refresh(); } });
onInput({ vtxt: (el) => apply(el) });
onChange({ vsel: (el) => { vs(el.dataset.ns)[el.dataset.k] = el.value; if (el.dataset.reset) vs(el.dataset.ns)[el.dataset.reset] = 0; refresh(); } });

export const searchBox = (ns, k, value, placeholder, id = `q-${ns}-${k}`) => html`<div class="search">${icon('search', 'sm')}<input class="input" id=${id} type="search" value=${value || ''} placeholder=${placeholder || t('common.search')} aria-label=${placeholder || t('common.search')} data-input="vtxt" data-ns=${ns} data-k=${k} autocomplete="off"></div>`;
export const selectBox = (ns, k, value, options, label) => html`<select class="select" data-change="vsel" data-ns=${ns} data-k=${k} aria-label=${label || k}>${options.map((o) => html`<option value=${o.value} ${String(o.value) === String(value) ? raw('selected') : ''}>${o.label}</option>`)}</select>`;
export const chipAttrs = (ns, k) => `data-ns="${ns}" data-k="${k}"`;
