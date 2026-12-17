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

## Version 1.1 — responsive and visual polish
- Adaptive phone, tablet and desktop grids, navigation, form controls, tables and safe-area spacing.
- Higher-contrast module colours, form borders, status labels and keyboard focus in both themes.
- Product photos use full-image fitting (portrait, landscape or square); max 20 MB per file, up to 4 photos. Common raster formats supported, including AVIF/BMP and phone HEIC/HEIF/TIFF when the browser can decode them; SVG is unsupported. Photos are resized proportionally to a maximum 1600 px on the longest side, with transparency retained for compatible formats. Large GIFs are optimised as still photos.
- Animated splash, route/card transitions and touch feedback respect reduced-motion preferences.
- Notification messages are left-aligned; read/unread and delete actions use centered icons and dedicated mobile space. Demo examples use Amzar Syafiq (primary student), Nobita (lecturer) and Syah Kedah (other sample users), with a non-destructive upgrade for existing demo data.

## Tests
Needs Python 3, Playwright and Chrome, with the app served on the port configured in `tests/e2e.py`.

```bash
python3 tests/smoke.py   # every route × 3 roles: no blank pages, overflow or JS errors
python3 tests/e2e.py     # 47 end-to-end checks
python3 tests/extra.py   # 25 edge-case checks
node tools/check-i18n.mjs
python3 tests/responsive.py  # responsive, contrast and product-photo regression checks (Playwright Chromium)
```

Original v1.0 run in the build sandbox: e2e 47/47, extra 25/25, smoke clean (no page errors), i18n check 0 problems. The only console error seen was the Google Fonts request being blocked by the sandbox network.

The v1.1 responsive suite is separate from the original results. Install its browser with `python -m playwright install chromium` or set `CHROME_PATH` to a compatible Chrome executable. Not covered by the original automation: idle-timeout warning, real-device/touch testing, screen-reader testing, browsers other than Chrome, and a full visual review of dark theme.

## Known limitations
- **Demo-only security.** Passwords are salted SHA-256 hashes in the browser; roles are enforced client-side. This is not production-grade and must not hold real credentials.
- Payments, delivery, email and SMS are simulated; the password-reset code is shown on screen.
- No server: no cross-device sync; clearing site data erases everything.
- Fonts (Plus Jakarta Sans, Inter) load from Google Fonts; offline it falls back to system fonts.
- Uploaded images are validated for type and size and stored locally only.
