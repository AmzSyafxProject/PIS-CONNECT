// Verifies en.js / ms.js have identical keys and that placeholders match. Run: node tools/check-i18n.mjs
import en from '../js/i18n/en.js'; import ms from '../js/i18n/ms.js';
const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
let bad = 0;
for (const k of Object.keys(en)) { if (!(k in ms)) { console.log('missing in ms:', k); bad++; } else if (ph(en[k]) !== ph(ms[k])) { console.log('placeholder mismatch:', k); bad++; } if (!ms[k]?.trim()) { console.log('empty ms:', k); bad++; } }
for (const k of Object.keys(ms)) if (!(k in en)) { console.log('extra in ms:', k); bad++; }
console.log(`${Object.keys(en).length} keys checked, ${bad} problem(s)`); process.exit(bad ? 1 : 0);
