# PIS Connect — *Your Campus, Connected.*

Frontend-only prototype for Politeknik Ibrahim Sultan (Group 3). One app, three roles, built on the **Hub & Orbit** idea: a Student hub with **Campus**, **Aduan** (complaints) and **Market** orbiting it.

Pure HTML5 + CSS3 + vanilla ES6 modules. No framework, no backend, no build step.

## Run locally
ES modules need HTTP (not `file://`):

```bash
cd PIS-CONNECT
python3 -m http.server 8080
# open http://localhost:8080
```

## Demo accounts (password `demo123`)
| Role | Email |
|---|---|
| Student | student@pis.demo |
| Admin | admin@pis.demo |
| Seller | seller@pis.demo |

The login page also has one-click demo buttons. All seeded data is labelled as demo data. Admin → Settings → *Reset demo* restores it.

## Deploy to GitHub Pages
1. Push the folder contents to a repo (`index.html` at the root).
2. Settings → Pages → Deploy from branch → `main` / root.
3. Open `https://<user>.github.io/<repo>/`.

All paths are relative and routing uses `#/…` hashes, so subpath hosting works without config.

## Features
- **Student:** dashboard, Campus (announcements, events, timetable, directory, facilities, lost & found, etc.), Aduan complaints with tracking, Market (browse, cart, multi-seller checkout, vouchers, orders, reviews, favourites, receipts), notifications, profile.
- **Admin:** campus content CRUD, complaint handling, seller verification, product moderation, orders, analytics, users, activity log, audit log, backup export/import, settings (incl. maintenance mode).
- **Seller:** dashboard, products (with images), orders, promos/vouchers, reviews, store profile.
- **Cross-role workflows:** complaint → admin → status → student notified; product → moderation → cart → split orders → status updates; announcement → notifications; seller registration → verification → notification.
- EN / BM language switcher, light/dark theme, responsive (bottom nav on mobile, sidebar on desktop/tablet), reduced-motion support.

## Structure
```
index.html
assets/branding/   logo & icons
css/               variables, reset, typography, layouts, components, responsive
js/app.js          bootstrap & render loop
js/router.js       hash router
js/state.js        app state
js/components/     html template (auto-escaping), modal, toast, shell, charts, icons
js/services/       IndexedDB, auth, notifications, analytics, seed data
js/modules/        auth, student, campus, aduan, market, seller, admin, profile, notifications
js/i18n/           en.js, ms.js
tests/             Playwright suites (Python)
tools/check-i18n.mjs  checks EN/BM key parity
```

## Data & storage
IndexedDB holds records and images; LocalStorage holds session, language, theme. Data lives in one browser only. Use Admin → Export for a JSON backup and Import to restore.

## Tests
Needs Python 3, Playwright and Chrome, with the app served on the port configured in `tests/e2e.py`.

```bash
python3 tests/smoke.py   # every route × 3 roles: no blank pages, overflow or JS errors
python3 tests/e2e.py     # 47 end-to-end checks
python3 tests/extra.py   # 25 edge-case checks
node tools/check-i18n.mjs
```

Last run in the build sandbox: e2e 47/47, extra 25/25, smoke clean (no page errors), i18n check 0 problems. The only console error seen was the Google Fonts request being blocked by the sandbox network.

Not covered by automation: idle-timeout warning, real-device/touch testing, screen-reader testing, browsers other than Chrome, and a full visual review of dark theme.

## Known limitations
- **Demo-only security.** Passwords are salted SHA-256 hashes in the browser; roles are enforced client-side. This is not production-grade and must not hold real credentials.
- Payments, delivery, email and SMS are simulated; the password-reset code is shown on screen.
- No server: no cross-device sync; clearing site data erases everything.
- Fonts (Plus Jakarta Sans, Inter) load from Google Fonts; offline it falls back to system fonts.
- Uploaded images are validated for type and size and stored locally only.
