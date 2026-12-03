// Application-wide configuration. Keep paths relative so GitHub Pages sub-path deployment works.
export const APP = { name: 'PIS Connect', tagline: 'Your Campus, Connected.', institution: 'Politeknik Ibrahim Sultan (PIS)', version: '1.0.0' };
export const DB = { name: 'pis-connect', version: 1, schema: 1 };
export const LS = { lang: 'pis.lang', theme: 'pis.theme', session: 'pis.session', walk: 'pis.walk', lock: 'pis.lock', cartHint: 'pis.cartHint' };
export const SESSION = { defaultTimeoutMin: 30, warnBeforeMs: 60 * 1000 };
export const STORES = [
  'meta', 'users', 'images', 'products', 'complaints', 'comments', 'orders', 'notifications', 'reviews',
  'announcements', 'events', 'eventRegs', 'timetables', 'logs', 'news', 'facilities', 'contacts', 'exams',
  'calendar', 'vouchers', 'favourites', 'carts', 'bookmarks', 'reads', 'reports'
];
export const IMG = { maxInputMB: 8, targetMaxPx: 1280, quality: 0.78, allowed: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] };
export const DEFAULT_SETTINGS = {
  id: 'settings', deliveryFee: 3, freeDeliveryOver: 30, sessionTimeoutMin: 30,
  allowRegistration: true, allowAnonymous: true, banner: '', maintenance: false
};
export const DEMO_ACCOUNTS = {
  student: { email: 'student@pis.demo', password: 'demo123', id: 'u-student' },
  admin: { email: 'admin@pis.demo', password: 'demo123', id: 'u-admin' },
  seller: { email: 'seller@pis.demo', password: 'demo123', id: 'u-seller1' }
};
