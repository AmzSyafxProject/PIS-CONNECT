// Safe HTML templating: every interpolated value is escaped unless explicitly wrapped with raw()
// or produced by another html`` call. This keeps untrusted user content out of unsafe DOM injection.
export class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"'`]/g, (c) => MAP[c]);
export const raw = (s) => new Safe(String(s));
const part = (v) => {
  if (v instanceof Safe) return v.s;
  if (Array.isArray(v)) return v.map(part).join('');
  if (v === false || v == null || v === true) return '';
  return esc(v);
};
// Inside an opening tag, `attr=${value}` is auto-quoted so empty values, spaces and quotes can never
// break out of the attribute (the escape step alone does not make unquoted attributes safe).
const inTag = (out) => out.lastIndexOf('<') > out.lastIndexOf('>');
export function html(strings, ...vals) {
  let out = strings[0];
  for (let i = 0; i < vals.length; i++) {
    const v = vals[i];
    const quote = !(v instanceof Safe) && /=\s*$/.test(out) && inTag(out);
    out += (quote ? `"${part(v)}"` : part(v)) + strings[i + 1];
  }
  return new Safe(out);
}
export function mount(el, safe) {
  if (!(safe instanceof Safe)) throw new Error('mount() requires html`` output');
  el.innerHTML = safe.s;
}
