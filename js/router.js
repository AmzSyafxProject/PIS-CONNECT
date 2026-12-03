// Hash-based router (works on static hosting under any sub-path).
export const routes = {};
export const defineRoutes = (role, map) => { routes[role] = Object.assign(routes[role] || {}, map); };

export function parse() {
  const h = location.hash.replace(/^#\/?/, '').split('?')[0];
  const parts = h.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
  return { role: parts[0] || '', page: parts[1] || '', args: parts.slice(2), raw: parts.join('/') };
}
export const href = (...p) => '#/' + p.map((x) => encodeURIComponent(x)).join('/');
export function go(path) {
  const h = '#/' + path.replace(/^#?\/?/, '');
  if (location.hash === h) window.dispatchEvent(new Event('hashchange')); else location.hash = h;
}
export const start = (cb) => { window.addEventListener('hashchange', cb); cb(); };
