"""End-to-end checks for PIS Connect (headless Chrome via Playwright). Prints PASS/FAIL per check."""
import json, re, sys, os, tempfile
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765/index.html')
results = []; page_errors = []
def check(name, cond, info=''):
    results.append((name, bool(cond))); print(('PASS ' if cond else 'FAIL ') + name + (f'  [{info}]' if (info and not cond) else ''))
def ctxpage(b, w=1280, h=800):
    c = b.new_context(viewport={'width': w, 'height': h}, accept_downloads=True); pg = c.new_page()
    pg.on('pageerror', lambda e: page_errors.append(str(e)))
    return c, pg
def boot(pg):
    pg.goto(BASE); pg.wait_for_selector('.auth, .shell', timeout=15000); pg.wait_for_timeout(1200)
def demo(pg, role):
    pg.locator(f'[data-act="demoLogin"][data-role="{role}"]').first.click(); pg.wait_for_selector('.shell', timeout=10000); pg.wait_for_timeout(600)
def go(pg, h): pg.evaluate(f"location.hash='#{h}'"); pg.wait_for_timeout(800)
def logout(pg):
    pg.evaluate("document.querySelector('[data-act=logout]')?.click()"); pg.wait_for_selector('.auth', timeout=8000)
def login(pg, email, pw='demo123'):
    pg.fill('form[data-form=login] [name=email]', email); pg.fill('form[data-form=login] [name=password]', pw)
    pg.click('form[data-form=login] button[type=submit]'); pg.wait_for_selector('.shell', timeout=8000); pg.wait_for_timeout(500)
def unread(pg):
    v = pg.evaluate("document.querySelector('[data-bell]')?.textContent||'0'"); return int(re.sub(r'\D','',v) or 0)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    c, pg = ctxpage(b); boot(pg)
    # ---- Auth: validation & wrong password
    pg.click('form[data-form=login] button[type=submit]'); pg.wait_for_timeout(300)
    check('login: empty submit shows validation errors', pg.locator('[data-err]:not(:empty)').count() >= 1)
    pg.fill('form[data-form=login] [name=email]', 'student@pis.demo'); pg.fill('form[data-form=login] [name=password]', 'wrong')
    pg.click('form[data-form=login] button[type=submit]'); pg.wait_for_timeout(800)
    check('login: wrong password rejected', pg.locator('.shell').count() == 0)
    login(pg, 'student@pis.demo') if False else None
    pg.fill('form[data-form=login] [name=password]', 'demo123'); pg.click('form[data-form=login] button[type=submit]'); pg.wait_for_selector('.shell', timeout=8000)
    check('login: demo student signs in', pg.locator('.shell').count() == 1)
    # ---- Persistence + language
    pg.reload(); pg.wait_for_selector('.shell', timeout=10000); check('session persists after refresh', pg.locator('.shell').count() == 1)
    pg.evaluate("document.querySelector('.topbar [data-act=setLang]').click()"); pg.wait_for_timeout(700)
    check('language switches to BM', 'Utama' in pg.inner_text('.sidebar'), pg.inner_text('.sidebar')[:80])
    pg.reload(); pg.wait_for_selector('.shell', timeout=10000); check('language persists after refresh', 'Utama' in pg.inner_text('.sidebar'))
    pg.evaluate("document.querySelector('.topbar [data-act=setLang]').click()"); pg.wait_for_timeout(500)
    # ---- Workflow A: complaint
    base_admin_unread = None
    go(pg, '/student/aduan/new'); pg.wait_for_selector('form[data-form=aduanNew]')
    pg.click('form[data-form=aduanNew] button[type=submit]'); pg.wait_for_timeout(300)
    check('A: complaint form validates required fields', pg.locator('form[data-form=aduanNew] [data-err]:not(:empty)').count() >= 2)
    bad = os.path.join(tempfile.gettempdir(), 'bad.txt'); open(bad, 'w').write('not an image')
    if pg.locator('form[data-form=aduanNew] input[type=file]').count():
        pg.set_input_files('form[data-form=aduanNew] input[type=file]', bad); pg.wait_for_timeout(400)
        check('A: non-image upload rejected on selection', pg.locator('form[data-form=aduanNew] [data-err=photo]:not(:empty)').count() == 1 and pg.evaluate("document.querySelector('form[data-form=aduanNew] input[type=file]').files.length") == 0)
    F='form[data-form=aduanNew] '; pg.fill(F+'[name=title]', 'E2E: Flickering light in library'); pg.fill(F+'[name=location]', 'Library Level 2'); pg.fill(F+'[name=description]', 'The ceiling light near the study carrels keeps flickering and sparks sometimes.')
    pg.click('form[data-form=aduanNew] button[type=submit]'); pg.wait_for_selector('.modal', timeout=8000)
    cid = re.search(r'ADU-\d{4}-\d{4}', pg.inner_text('.modal')); cid = cid.group(0) if cid else None
    check('A: complaint created with ID', cid is not None, pg.inner_text('.modal')[:120]); 
    pg.evaluate("document.querySelector('[data-act=closeModal]')?.click()"); pg.wait_for_timeout(300)
    logout(pg); demo(pg, 'admin')
    check('A: admin has unread notifications', unread(pg) >= 1)
    go(pg, f'/admin/complaints/{cid}'); pg.wait_for_selector('form[data-form=admStatus]')
    pg.select_option('form[data-form=admStatus] [name=status]', 'rejected'); pg.click('form[data-form=admStatus] button[type=submit]'); pg.wait_for_timeout(400)
    check('A: rejecting requires a reason', pg.locator('form[data-form=admStatus] [data-err=note]:not(:empty)').count() == 1)
    pg.select_option('form[data-form=admStatus] [name=status]', 'progress'); pg.fill('form[data-form=admStatus] [name=note]', 'Electrician booked for tomorrow.'); pg.click('form[data-form=admStatus] button[type=submit]'); pg.wait_for_timeout(900)
    check('A: status shows In progress on admin detail', 'In progress' in pg.inner_text('#app'))
    go(pg, '/admin/logs'); check('A: activity log recorded status change', 'complaint.status' in pg.inner_text('#app'))
    go(pg, '/admin/audit'); check('A: audit trail has entry', 'complaint.status' in pg.inner_text('#app'))
    logout(pg); demo(pg, 'student'); go(pg, f'/student/aduan/view/{cid}'); pg.wait_for_timeout(500)
    check('A: student sees updated timeline + note', 'Electrician booked' in pg.inner_text('#app') and 'In progress' in pg.inner_text('#app'))
    go(pg, '/student/notifications'); check('A: student notified of status update', cid in pg.inner_text('#app'))
    # ---- Workflow B: product -> moderation -> cart -> checkout -> seller -> status
    logout(pg); demo(pg, 'seller'); go(pg, '/seller/products/new'); pg.wait_for_selector('form[data-form=productSave]')
    pg.click('form[data-form=productSave] button[type=submit]'); pg.wait_for_timeout(300)
    check('B: product form validates', pg.locator('form[data-form=productSave] [data-err]:not(:empty)').count() >= 3)
    G='form[data-form=productSave] '; pg.fill(G+'[name=name]', 'E2E Test Cookies'); pg.fill(G+'[name=desc]', 'Crunchy test cookies baked for the end-to-end run.'); pg.fill(G+'[name=price]', '8.50'); pg.fill(G+'[name=stock]', '12')
    pg.click('form[data-form=productSave] button[type=submit]'); pg.wait_for_timeout(1200)
    check('B: product created as pending', 'E2E Test Cookies' in pg.inner_text('#app') and 'Pending' in pg.inner_text('#app'))
    logout(pg); demo(pg, 'student'); go(pg, '/student/market'); pg.fill('#q-mk-q', 'E2E Test'); pg.wait_for_timeout(700)
    check('B: pending product hidden from students', 'E2E Test Cookies' not in pg.inner_text('#app'))
    logout(pg); demo(pg, 'admin'); go(pg, '/admin/moderation'); pg.wait_for_timeout(500)
    card = pg.locator('article.card', has_text='E2E Test Cookies'); check('B: product in moderation queue', card.count() == 1)
    card.locator('[data-act=modProd]').click(); pg.wait_for_timeout(800)
    logout(pg); demo(pg, 'seller'); go(pg, '/seller/notifications'); check('B: seller notified of approval', 'E2E Test Cookies' in pg.inner_text('#app'))
    logout(pg); demo(pg, 'student'); go(pg, '/student/market'); pg.fill('#q-mk-q', 'E2E Test'); pg.wait_for_timeout(700)
    check('B: approved product visible to students', 'E2E Test Cookies' in pg.inner_text('#app'))
    pg.locator('.pcard a', has_text='E2E Test Cookies').first.click(); pg.wait_for_selector('[data-act=addCart]')
    pg.click('[data-act=qty][data-d="1"]'); pg.click('[data-act=addCart]'); pg.wait_for_timeout(800)
    go(pg, '/student/market/cart'); check('B: cart holds product with qty 2', 'E2E Test Cookies' in pg.inner_text('#app') and '2' in pg.inner_text('.cart-line .qty'))
    pg.click('a:has-text("Checkout")'); pg.wait_for_selector('form[data-form=checkout]'); pg.click('button[form=checkout-form]'); pg.wait_for_selector('text=Thank you for your order', timeout=8000)
    check('B: checkout creates order', 'ORD-' in pg.inner_text('#app'))
    oid = re.search(r'ORD-\d{4}-\d{4}', pg.inner_text('#app')).group(0)
    logout(pg); demo(pg, 'seller'); go(pg, f'/seller/orders/{oid}'); pg.wait_for_selector('[data-act=advance]')
    check('B: seller sees new order', oid in pg.inner_text('#app'))
    for _ in range(3):
        b_ = pg.locator('[data-act=advance]')
        if b_.count() == 0: break
        b_.first.click(); pg.wait_for_timeout(700)
    logout(pg); demo(pg, 'student'); go(pg, f'/student/market/orders/{oid}'); pg.wait_for_timeout(500)
    check('B: student sees advanced order status', any(s in pg.inner_text('#app') for s in ['Ready for pickup', 'Preparing', 'Confirmed']))
    go(pg, '/student/notifications'); check('B: student notified about order', oid in pg.inner_text('#app'))
    # stock decremented
    # ---- Workflow C: announcement
    logout(pg); demo(pg, 'admin'); go(pg, '/admin/campus/announcements'); pg.click('[data-act=entForm]'); pg.wait_for_selector('form[data-form=entSave]')
    pg.click('form[data-form=entSave] button[type=submit]'); pg.wait_for_timeout(300)
    check('C: announcement form validates', pg.locator('form[data-form=entSave] [data-err]:not(:empty)').count() >= 2)
    pg.fill('form[data-form=entSave] [name=title]', 'E2E: Campus power outage notice'); pg.fill('form[data-form=entSave] [name=body]', 'Power will be off from 2 PM to 4 PM for maintenance work.')
    pg.click('form[data-form=entSave] button[type=submit]'); pg.wait_for_timeout(1000)
    check('C: announcement listed in admin', 'E2E: Campus power outage' in pg.inner_text('#app'))
    logout(pg); demo(pg, 'student'); go(pg, '/student/notifications')
    check('C: student notified of announcement', 'E2E: Campus power outage' in pg.inner_text('#app'))
    go(pg, '/student/campus/announcements'); row = pg.locator('a.list-row.unread, .card.unread, a.unread', has_text='E2E: Campus power'); n_unread = row.count()
    check('C: announcement shows unread', n_unread >= 1)
    pg.locator('a', has_text='E2E: Campus power outage').first.click(); pg.wait_for_timeout(800); go(pg, '/student/campus/announcements')
    check('C: announcement marked read after opening', pg.locator('.unread', has_text='E2E: Campus power').count() == 0)
    # ---- Workflow D: seller registration -> verification
    logout(pg); pg.click('a[href="#/auth/register"]'); pg.wait_for_selector('form[data-form=register]')
    pg.check('input[name=role][value=seller]'); pg.wait_for_timeout(400)
    pg.fill('form[data-form=register] [name=name]', 'E2E Seller'); pg.fill('form[data-form=register] [name=email]', 'e2eseller@pis.demo'); pg.fill('form[data-form=register] [name=password]', 'secret123'); pg.fill('form[data-form=register] [name=storeName]', 'E2E Store')
    if pg.locator('form[data-form=register] [name=phone]').count(): pg.fill('form[data-form=register] [name=phone]', '0123456789')
    pg.click('form[data-form=register] button[type=submit]'); pg.wait_for_selector('.shell', timeout=10000)
    check('D: seller registers and lands in dashboard', 'Pending verification' in pg.inner_text('#app') or 'verification' in pg.inner_text('#app').lower())
    logout(pg); demo(pg, 'admin'); go(pg, '/admin/sellers'); pg.wait_for_timeout(500)
    card = pg.locator('article.card', has_text='E2E Store'); check('D: admin sees pending seller', card.count() == 1)
    card.locator('[data-act=verSeller]').click(); pg.wait_for_timeout(900)
    logout(pg); login(pg, 'e2eseller@pis.demo', 'secret123'); go(pg, '/seller/notifications')
    check('D: seller notified of verification', 'verified' in pg.inner_text('#app').lower())
    go(pg, '/seller/dashboard'); check('D: seller dashboard shows no pending banner', 'waiting for admin verification' not in pg.inner_text('#app'))
    # ---- Delete confirmation + role guard
    logout(pg); demo(pg, 'student'); go(pg, '/admin/overview'); check('role guard blocks student from admin routes', 'Access denied' in pg.inner_text('#app'))
    # ---- Export / Import / Reset
    logout(pg); demo(pg, 'admin'); go(pg, '/admin/export')
    with pg.expect_download() as d: pg.click('[data-act=exportJson]')
    path = os.path.join(tempfile.gettempdir(), 'backup.json'); d.value.save_as(path); data = json.load(open(path))
    check('export: JSON backup has app marker and users', data.get('app') == 'PIS Connect' and len(data['stores']['users']) >= 9)
    junk = os.path.join(tempfile.gettempdir(), 'junk.json'); open(junk, 'w').write('{"hello": 1}')
    pg.set_input_files('form[data-form=importBackup] input[type=file]', junk); pg.click('form[data-form=importBackup] button[type=submit]'); pg.wait_for_timeout(500)
    check('import: invalid backup rejected', pg.locator('form[data-form=importBackup] [data-err=file]:not(:empty)').count() == 1)
    pg.set_input_files('form[data-form=importBackup] input[type=file]', path); pg.click('form[data-form=importBackup] button[type=submit]'); pg.wait_for_selector('.confirm, .modal', timeout=5000)
    pg.click('.modal [data-act=modalResult][data-v="1"]'); pg.wait_for_selector('.auth', timeout=10000)
    login(pg, 'admin@pis.demo'); go(pg, '/admin/complaints'); pg.evaluate("document.querySelector('[data-act=vset][data-k=st][data-v=all]')?.click()"); pg.wait_for_timeout(500)
    check('import: data restored (E2E complaint present)', 'E2E: Flickering' in pg.inner_text('#app'))
    go(pg, '/admin/export'); pg.locator('#app [data-act=resetDemo], .content [data-act=resetDemo]').last.click(); pg.wait_for_selector('.modal'); pg.click('.modal [data-act=modalResult][data-v="1"]'); pg.wait_for_selector('.auth', timeout=10000)
    login(pg, 'admin@pis.demo'); go(pg, '/admin/complaints'); pg.select_option('select[data-k=st]', 'all') if False else None
    pg.evaluate("document.querySelector('[data-act=vset][data-k=st][data-v=all]')?.click()"); pg.wait_for_timeout(500)
    check('reset: demo data restored (E2E records gone)', 'E2E: Flickering' not in pg.inner_text('#app'))
    # ---- Settings: simulate suspicious activity
    go(pg, '/admin/settings'); pg.click('[data-act=simSuspicious]'); pg.wait_for_timeout(700); go(pg, '/admin/audit'); check('security: simulated alert in audit trail', 'security.alert' in pg.inner_text('#app'))
    c.close()
    # ---- Responsive overflow
    for w, h, label in [(375, 740, 'mobile'), (768, 900, 'tablet'), (1280, 800, 'desktop')]:
        c2, p2 = ctxpage(b, w, h); boot(p2); demo(p2, 'student'); bad = []
        for r in ['/student/home', '/student/campus/timetable', '/student/aduan', '/student/market', '/student/market/cart', '/student/notifications', '/student/profile']:
            go(p2, r); 
            if p2.evaluate("document.documentElement.scrollWidth>document.documentElement.clientWidth+1"): bad.append(r)
        check(f'responsive {label}: no horizontal overflow (student)', not bad, bad)
        if label == 'mobile': check('mobile: bottom nav visible, sidebar hidden', p2.evaluate("getComputedStyle(document.querySelector('.bottom-nav')).display!=='none' && getComputedStyle(document.querySelector('.sidebar')).display==='none'"))
        if label == 'desktop': check('desktop: sidebar visible', p2.evaluate("getComputedStyle(document.querySelector('.sidebar')).display!=='none'"))
        c2.close()
    b.close()
fails = [n for n, ok in results if not ok]
print(f'\n{len(results)-len(fails)}/{len(results)} checks passed'); print('page errors:', page_errors[:5])
sys.exit(1 if fails else 0)
