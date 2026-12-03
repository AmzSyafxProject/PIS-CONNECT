// Demo-only credential hashing. This is NOT production security: everything runs in the browser.
export async function hashPassword(password, salt = '') {
  const data = new TextEncoder().encode(`pis-connect:${salt}:${password}`);
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 2166136261; // FNV-1a fallback for insecure contexts
  for (const b of data) { h ^= b; h = Math.imul(h, 16777619); }
  return 'fnv' + (h >>> 0).toString(16);
}
