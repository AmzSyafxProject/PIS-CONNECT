"""Focused responsive, image and contrast regression checks for PIS Connect 1.1.
Run with a static server on :8765 and pip install playwright; playwright install chromium.
Optional: BASE, CHROME_PATH. Tests use isolated browser data and never the user's account.
"""
import os, struct, zlib
from playwright.sync_api import sync_playwright

BASE = os.getenv("BASE", "http://localhost:8765/index.html")
WIDTHS = [320, 360, 375, 390, 430, 600, 767, 768, 1024, 1440]
ROUTES = {
    "student": ["home", "campus", "campus/calendar", "campus/timetable", "campus/announcements", "campus/events", "campus/exams", "campus/facilities", "campus/contacts", "campus/news", "aduan", "aduan/mine", "aduan/new", "market", "market/cart", "market/favourites", "market/orders", "notifications", "profile"],
    "seller": ["dashboard", "products", "products/new", "orders", "promos", "reviews", "store", "notifications", "profile"],
    "admin": ["overview", "users", "campus/news", "campus/announcements", "campus/events", "campus/timetable", "campus/exams", "campus/calendar", "campus/facilities", "campus/contacts", "complaints", "sellers", "products", "orders", "analytics", "moderation", "logs", "audit", "export", "settings", "notifications", "profile"],
}

def png(w, h):
    def chunk(name, body):
        return struct.pack(">I", len(body)) + name + body + struct.pack(">I", zlib.crc32(name + body) & 0xffffffff)
    raw = (b"\0" + b"\x32\xa0\x78\xff" * w) * h
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")

def boot(page, role):
    page.goto(BASE)
    page.locator(f'[data-act="demoLogin"][data-role="{role}"]').click()
    page.locator("#main").wait_for()
    page.locator("#splash").wait_for(state="detached")

def go(page, path):
    new_hash = "#/" + path
    if page.evaluate("location.hash") == new_hash:
        page.evaluate("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
        return
    page.evaluate("window.__priorMain = document.querySelector('#main')")
    page.evaluate("(hash) => location.hash = hash", new_hash)
    page.wait_for_function("document.querySelector('#main') && document.querySelector('#main') !== window.__priorMain")
    page.evaluate("document.fonts.ready")

def assert_fit(page, label):
    sizes = page.evaluate("""() => ({
      viewport: document.documentElement.clientWidth,
      scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
      main: document.querySelector('#main')?.getBoundingClientRect().right || 0
    })""")
    if sizes["scroll"] > sizes["viewport"] + 1:
        offenders = page.evaluate("""() => [...document.querySelectorAll('#main *')].filter(el => {
          const r = el.getBoundingClientRect();
          if (!r.width || r.right <= document.documentElement.clientWidth + 1) return false;
          for (let p=el.parentElement;p && p.id!=='main';p=p.parentElement) {
            if (['auto','scroll','hidden','clip'].includes(getComputedStyle(p).overflowX)) return false;
          }
          return true;
        }).slice(0,10).map(el => [el.tagName, String(el.className).slice(0,80), Math.round(el.getBoundingClientRect().right)])""")
        raise AssertionError((label, sizes, offenders))
    assert sizes["main"] <= sizes["viewport"] + 1, (label, sizes)
    bad_centers = page.evaluate("""() => [...document.querySelectorAll('.btn-icon, .btn')].flatMap(el => {
      const child = el.querySelector(':scope > .icon, :scope > .avatar, :scope > b');
      if (!child || (!el.classList.contains('btn-icon') && el.textContent.trim())) return [];
      const a=el.getBoundingClientRect(), b=child.getBoundingClientRect();
      if (!a.width || !a.height || !b.width || !b.height) return [];
      const dx=Math.abs((a.left+a.right-b.left-b.right)/2), dy=Math.abs((a.top+a.bottom-b.top-b.bottom)/2);
      return dx > 2 || dy > 2 ? [[el.dataset.act || el.ariaLabel || el.className, dx, dy]] : [];
    })""")
    assert not bad_centers, (label, "icon button alignment", bad_centers)
    mobile = sizes["viewport"] < 768
    # The viewport can apply one frame after resize; check both complementary nav layouts.
    try:
        page.wait_for_function("""mobile => {
          const b = document.querySelector(".bottom-nav"), s = document.querySelector(".sidebar");
          return b && s && (getComputedStyle(b).display !== "none") === mobile && (getComputedStyle(s).display !== "none") !== mobile;
        }""", arg=mobile, timeout=3000)
    except Exception:
        raise AssertionError((label, "nav breakpoint", page.evaluate("""() => [innerWidth, getComputedStyle(document.querySelector(".bottom-nav")).display, getComputedStyle(document.querySelector(".sidebar")).display]""")))

def assert_contrast(page):
    ratios = page.evaluate("""() => {
      const channel = v => {v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4};
      const lum = color => {
        const v = color.match(/[\\d.]+/g).slice(0, 3).map(Number).map(channel);
        return v[0]*.2126+v[1]*.7152+v[2]*.0722;
      };
      return ['primary','campus','aduan','market','danger'].map(kind => {
        const el = document.createElement('button'); el.className = 'btn btn-' + kind;
        document.body.append(el); const css = getComputedStyle(el);
        const a = lum(css.color), b = lum(css.backgroundColor); el.remove();
        return [kind, (Math.max(a,b)+.05)/(Math.min(a,b)+.05)];
      });
    }""")
    for kind, ratio in ratios:
        assert ratio >= 4.5, (kind, ratio)

with sync_playwright() as p:
    kwargs = {"executable_path": os.environ["CHROME_PATH"]} if os.getenv("CHROME_PATH") else {}
    browser = p.chromium.launch(**kwargs)
    failures = []
    errors = []
    checks = 0
    for role, routes in ROUTES.items():
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.route("https://fonts.googleapis.com/**", lambda r: r.abort())
        boot(page, role)
        for lang in ("en", "ms"):
            page.evaluate("""async (lang) => {
              const {setLang} = await import('./js/i18n/index.js');
              const {refresh} = await import('./js/state.js'); setLang(lang); await refresh();
            }""", lang)
            for theme in ("light", "dark"):
                page.evaluate("(theme) => {document.documentElement.dataset.theme = theme; localStorage.setItem('pis.theme', theme)}", theme)
                assert_contrast(page)
                for width in WIDTHS:
                    page.set_viewport_size({"width": width, "height": 844})
                    for route in routes:
                        go(page, role + "/" + route)
                        label = f"{role}/{route} {width}px {theme} {lang}"
                        try:
                            assert_fit(page, label)
                            checks += 1
                        except AssertionError as e:
                            failures.append(str(e))
        ctx.close()

    print(f"Layout and button alignment: {checks} passed, {len(failures)} failed", flush=True)
    if failures:
        print(failures, flush=True)

    # Actual seller form: portrait, landscape and square uploads; preview and stored image ratios.
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    boot(page, "seller")
    go(page, "seller/products/new")
    form = page.locator('form[data-form="productSave"]')
    form.locator('[name="name"]').fill("Responsive photo test")
    form.locator('[name="desc"]').fill("A demo product with three different photo sizes.")
    form.locator('[name="price"]').fill("12.50")
    form.locator('[name="stock"]').fill("12")
    form.locator('[name="category"]').select_option("food")
    photos = [("portrait.png", 80, 160), ("landscape.png", 160, 80), ("square.png", 100, 100)]
    form.locator('[name="images"]').set_input_files([{"name": n, "mimeType": "image/png", "buffer": png(w,h)} for n,w,h in photos])
    page.wait_for_function("document.querySelectorAll('[data-preview=images] img').length === 3 && [...document.querySelectorAll('[data-preview=images] img')].every(i => i.complete && i.naturalWidth)")
    assert page.locator('[data-preview=images] img').first.evaluate("i => getComputedStyle(i).objectFit") == "contain"
    form.locator('button[type="submit"]').click()
    page.wait_for_function("location.hash === '#/seller/products'")
    page.get_by_text("Responsive photo test", exact=True).wait_for()
    result = page.evaluate("""async () => {
      const {db} = await import('./js/services/database.service.js');
      const product = await db.find('products', p => p.name === 'Responsive photo test');
      const ratios = [];
      for (const id of product.imageIds) {
        const img = await createImageBitmap((await db.get('images', id)).blob);
        ratios.push(img.width / img.height); img.close();
      }
      product.status = 'approved'; await db.put('products', product);
      return {id: product.id, ratios};
    }""")
    assert result["ratios"] == [0.5, 2, 1], result
    page.evaluate("document.querySelector('[data-act=logout]').click()")
    page.locator('.auth').wait_for()
    page.locator('[data-act="demoLogin"][data-role="student"]').click()
    page.locator("#main").wait_for()
    go(page, "student/market/product/" + result["id"])
    page.locator(".gallery .pimg img").wait_for()
    for i, ratio in enumerate([.5, 2, 1]):
        if i: page.locator(f'.gallery [data-act="gallery"][data-i="{i}"]').click()
        page.wait_for_function("(r) => {let i=document.querySelector('.gallery .pimg img'); return i && i.complete && i.naturalHeight && i.naturalWidth/i.naturalHeight === r}", arg=ratio)
        assert page.locator(".gallery .pimg img").evaluate("i => getComputedStyle(i).objectFit") == "contain"
        assert_fit(page, f"product image {i}")
    ctx.close()

    # Notification inbox behavior and non-destructive demo-name migration.
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    boot(page, "student")
    seed_name = page.evaluate("""async () => (await (await import('./js/services/database.service.js')).db.get('users','u-student')).name""")
    assert seed_name == "Amzar Syafiq", (seed_name, page.locator("#main").text_content())
    page.wait_for_function("document.querySelector('#main')?.textContent.includes('Amzar Syafiq')")
    # Simulate an existing v1.0 browser: only matching sample names should change.
    page.evaluate("""async () => {
      const {db} = await import('./js/services/database.service.js');
      await db.update('users','u-student',{name:'Aiman Hakim'});
      await db.update('users','u-admin',{name:'Pn. Rohana Ismail'});
      await db.update('users','u-seller2',{name:'Custom Demo Seller'});
      await db.update('timetables','tt-1',{lecturer:'Pn. Aishah Karim'});
      await db.put('meta',{id:'schema',version:1});
    }""")
    page.reload()
    page.locator("#main").wait_for()
    page.wait_for_function("document.querySelector('#main').textContent.includes('Amzar Syafiq')")
    names = page.evaluate("""async () => {
      const {db} = await import('./js/services/database.service.js');
      return [(await db.get('users','u-student')).name, (await db.get('users','u-admin')).name,
              (await db.get('users','u-seller2')).name,(await db.get('timetables','tt-1')).lecturer,
              (await db.get('meta','schema')).version];
    }""")
    assert names == ["Amzar Syafiq", "Syah Kedah", "Custom Demo Seller", "Nobita", 2], names
    go(page, "student/notifications")
    assert page.locator(".notif-main").first.evaluate("el => getComputedStyle(el).textAlign") == "left"
    assert_fit(page, "notification mobile")
    unread = page.locator(".notif.unread").count()
    assert unread > 0
    page.locator(".notif.unread [data-act=toggleRead]").first.click()
    page.wait_for_function("(n) => document.querySelectorAll('.notif.unread').length === n", arg=unread - 1)
    page.locator(".notif:not(.unread) [data-act=toggleRead]").first.click()
    page.wait_for_function("(n) => document.querySelectorAll('.notif.unread').length === n", arg=unread)
    before = page.locator(".notif").count()
    page.locator(".notif [data-act=delNotif]").first.click()
    page.wait_for_function("(n) => document.querySelectorAll('.notif').length === n", arg=before - 1)
    page.locator("[data-act=readAll]").click()
    page.wait_for_function("document.querySelectorAll('.notif.unread').length === 0")
    page.locator("[data-act=clearRead]").click()
    page.wait_for_function("document.querySelectorAll('.notif').length === 0")
    ctx.close()
    browser.close()
    if failures or errors:
        raise AssertionError(f"Responsive failures: {failures}; page errors: {errors}")
    print(f"{checks} screen/route/theme checks passed; button alignment, contrast, 3 image ratios, notifications and demo-name migration passed.")
