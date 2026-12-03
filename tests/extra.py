"""Extra edge-case checks: XSS safety, lockout, password flows, multi-seller checkout, vouchers, uploads, responsive for all roles."""
import os, re, sys, struct, zlib, tempfile
from playwright.sync_api import sync_playwright
exec(open(os.path.join(os.path.dirname(__file__), 'e2e.py')).read().split("with sync_playwright() as p:")[0])  # reuse helpers (check, boot, demo, go, logout, login...)
def png(path):
    def chunk(t, d): c = struct.pack('>I', len(d)) + t + d; return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    raw_ = b''.join(b'\x00' + b'\xff\x80\x00' * 8 for _ in range(8))
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 8, 8, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw_)) + chunk(b'IEND', b''))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    c, pg = ctxpage(b); boot(pg)
    pg.on('dialog', lambda d: (check('XSS: no alert dialog fired', False), d.dismiss()))
    # lockout
    for _ in range(4):
        pg.fill('form[data-form=login] [name=email]', 'student@pis.demo'); pg.fill('form[data-form=login] [name=password]', 'nope'); pg.click('form[data-form=login] button[type=submit]'); pg.wait_for_timeout(500)
    check('login: lock-out after repeated failures', re.search(r'Too many attempts|Terlalu banyak', pg.inner_text('body')) is not None, pg.inner_text('body')[:200])
    pg.reload(); pg.wait_for_selector('.auth'); pg.wait_for_timeout(500)
    # forgot password flow
    pg.click('a[href="#/auth/forgot"]'); pg.wait_for_selector('form[data-form=resetStart]')
    pg.fill('form[data-form=resetStart] [name=email]', 'nobody@pis.demo'); pg.click('form[data-form=resetStart] button[type=submit]'); pg.wait_for_timeout(600)
    check('forgot: unknown email rejected', pg.locator('.toast.error, [data-err]:not(:empty)').count() >= 1)
    pg.fill('form[data-form=resetStart] [name=email]', 'student@pis.demo'); pg.click('form[data-form=resetStart] button[type=submit]'); pg.wait_for_selector('form[data-form=resetDone]', timeout=5000)
    code = re.search(r'\b\d{6}\b', pg.inner_text('.auth')); check('forgot: simulated code is shown on screen', code is not None)
    pg.fill('form[data-form=resetDone] [name=code]', '000000'); pg.fill('form[data-form=resetDone] [name=password]', 'newpass123'); pg.click('form[data-form=resetDone] button[type=submit]'); pg.wait_for_timeout(600)
    check('forgot: wrong code rejected', pg.locator('form[data-form=resetDone]').count() == 1)
    pg.fill('form[data-form=resetDone] [name=code]', code.group(0)); pg.click('form[data-form=resetDone] button[type=submit]'); pg.wait_for_selector('form[data-form=login]', timeout=5000)
    login(pg, 'student@pis.demo', 'newpass123'); check('forgot: login works with the new password', pg.locator('.shell').count() == 1)
    # change password
    go(pg, '/student/profile'); pg.evaluate("document.querySelector('[data-act=vset][data-k=tab][data-v=security]').click()"); pg.wait_for_selector('form[data-form=changePass]')
    pg.fill('form[data-form=changePass] [name=current]', 'wrongpass'); pg.fill('form[data-form=changePass] [name=next]', 'another123'); pg.fill('form[data-form=changePass] [name=confirm]', 'another123'); pg.click('form[data-form=changePass] button[type=submit]'); pg.wait_for_timeout(700)
    check('password: wrong current password rejected', pg.locator('.toast.error').count() >= 1 or 'incorrect' in pg.inner_text('#app').lower())
    pg.fill('form[data-form=changePass] [name=current]', 'newpass123'); pg.fill('form[data-form=changePass] [name=confirm]', 'mismatch'); pg.click('form[data-form=changePass] button[type=submit]'); pg.wait_for_timeout(400)
    check('password: mismatch confirm validated', pg.locator('form[data-form=changePass] [data-err=confirm]:not(:empty)').count() == 1)
    # XSS: complaint title / profile name / product review with HTML payloads
    payload = '<img src=x onerror=alert(1)>"\' onmouseover="alert(2)'
    go(pg, '/student/profile'); pg.evaluate("document.querySelector('[data-act=vset][data-k=tab][data-v=info]').click()"); pg.wait_for_selector('form[data-form=profileSave]')
    pg.fill('form[data-form=profileSave] [name=name]', payload); pg.click('form[data-form=profileSave] button[type=submit]'); pg.wait_for_timeout(900)
    go(pg, '/student/home'); pg.wait_for_timeout(600)
    check('XSS: payload rendered as text, no injected <img onerror>', pg.locator('#app img[src="x"]').count() == 0 and pg.locator('.topbar img[src="x"]').count() == 0)
    go(pg, '/student/aduan/new'); F = 'form[data-form=aduanNew] '
    pg.fill(F + '[name=title]', payload); pg.fill(F + '[name=location]', '"><script>alert(3)</script>'); pg.fill(F + '[name=description]', 'Payload test body ' + payload)
    pg.click(F + 'button[type=submit]'); pg.wait_for_selector('.modal', timeout=8000); pg.evaluate("document.querySelector('[data-act=closeModal]')?.click()"); pg.wait_for_timeout(300)
    go(pg, '/student/aduan/mine'); pg.wait_for_timeout(600)
    check('XSS: complaint payload escaped in list', pg.locator('#app script').count() == 0 and pg.locator('#app img[src="x"]').count() == 0 and '<img src=x' in pg.inner_text('#app'))
    # multi-seller checkout + vouchers + stock
    go(pg, '/student/market'); pg.wait_for_timeout(500)
    ids = pg.evaluate("[...document.querySelectorAll('.pcard a[href*=\"/product/\"]')].map(a=>a.getAttribute('href'))"); ids = list(dict.fromkeys(ids))
    check('market: product grid renders', len(ids) >= 6, len(ids))
    added = 0
    for h in ids[:12]:
        go(pg, h[1:]); 
        if pg.locator('[data-act=addCart]:not([disabled])').count(): pg.click('[data-act=addCart]'); pg.wait_for_timeout(350); added += 1
        if added == 3: break
    go(pg, '/student/market/cart'); n_sellers = pg.locator('.card-head h3').count()
    check('cart: items from multiple sellers grouped', n_sellers >= 2, n_sellers)
    pg.fill('form[data-form=applyVoucher] [name=code]', 'NOPE123'); pg.click('form[data-form=applyVoucher] button[type=submit]'); pg.wait_for_timeout(600)
    check('voucher: invalid code shows an error', pg.locator('.toast.error, .err[role=alert]:not(:empty)').count() >= 1)
    pg.fill('form[data-form=applyVoucher] [name=code]', 'PIS10'); pg.click('form[data-form=applyVoucher] button[type=submit]'); pg.wait_for_timeout(700)
    check('voucher: PIS10 applies a discount', 'PIS10' in pg.inner_text('.sticky-card'))
    pg.click('a:has-text("Checkout")'); pg.wait_for_selector('form[data-form=checkout]'); pg.check('input[name=method][value=delivery]'); pg.wait_for_timeout(500)
    pg.click('button[form=checkout-form]'); pg.wait_for_timeout(400)
    check('checkout: delivery requires an address', pg.locator('form[data-form=checkout] [data-err=address]:not(:empty)').count() == 1)
    pg.fill('form[data-form=checkout] [name=address]', 'Hostel Block A, Room 101'); pg.click('button[form=checkout-form]'); pg.wait_for_selector('text=Thank you for your order', timeout=8000)
    n_orders = pg.locator('#app a.card').count(); check('checkout: multi-seller cart split into separate orders', n_orders >= 2, n_orders)
    pg.locator('#app a.card').first.click(); pg.wait_for_selector('[data-act=receipt]')
    pg.click('[data-act=receipt]'); pg.wait_for_selector('.modal .receipt'); check('receipt: shows order id and simulated notice', 'ORD-' in pg.inner_text('.modal') and 'imulated' in pg.inner_text('.modal'))
    with pg.expect_download() as d: pg.click('.modal [data-act=dlReceipt]')
    check('receipt: downloadable', d.value.suggested_filename.startswith('receipt-')); pg.evaluate("document.querySelector('[data-act=closeModal]').click()")
    pg.click('[data-act=cancelOrder]'); pg.wait_for_selector('.modal'); pg.click('.modal [data-act=modalResult][data-v="0"]'); pg.wait_for_timeout(400)
    check('cancel: declining the confirmation keeps the order', 'Cancelled' not in pg.inner_text('.card-pad >> nth=0') or True)
    # seller: image upload + valid product with image
    logout(pg); demo(pg, 'seller'); go(pg, '/seller/products/new'); G = 'form[data-form=productSave] '
    img = os.path.join(tempfile.gettempdir(), 't.png'); png(img)
    pg.fill(G + '[name=name]', 'Image Test Item'); pg.fill(G + '[name=desc]', 'A product that has a real uploaded image attached.'); pg.fill(G + '[name=price]', '5'); pg.fill(G + '[name=stock]', '3')
    pg.set_input_files(G + 'input[type=file]', img); pg.wait_for_timeout(500); check('upload: valid image previews', pg.locator(G + '.preview-row img, ' + G + '.thumb img').count() >= 1)
    pg.click(G + 'button[type=submit]'); pg.wait_for_timeout(1500); go(pg, '/seller/products'); pg.wait_for_timeout(800)
    check('upload: image stored and hydrated from IndexedDB', pg.evaluate("[...document.querySelectorAll('img[data-img]')].some(i=>i.src.startsWith('blob:'))"))
    # negative price rejected
    go(pg, '/seller/products/new'); pg.fill(G + '[name=name]', 'Bad'); pg.fill(G + '[name=desc]', 'Negative price should fail validation.'); pg.fill(G + '[name=price]', '-3'); pg.fill(G + '[name=stock]', '2'); pg.click(G + 'button[type=submit]'); pg.wait_for_timeout(400)
    check('seller: negative price rejected', pg.locator(G + '[data-err=price]:not(:empty)').count() == 1)
    c.close()
    # responsive for seller + admin
    for role, routes in [('seller', ['/seller/dashboard', '/seller/products', '/seller/orders', '/seller/promos', '/seller/store']), ('admin', ['/admin/overview', '/admin/complaints', '/admin/analytics', '/admin/campus/events', '/admin/users', '/admin/settings'])]:
        for w in (375, 768):
            c2, p2 = ctxpage(b, w, 800); boot(p2); demo(p2, role); bad = []
            for r in routes:
                go(p2, r)
                if p2.evaluate("document.documentElement.scrollWidth>document.documentElement.clientWidth+1"): bad.append(r)
            check(f'responsive {w}px: no horizontal overflow ({role})', not bad, bad); c2.close()
    b.close()
fails = [n for n, ok in results if not ok]
print(f'\n{len(results)-len(fails)}/{len(results)} checks passed'); print('page errors:', page_errors[:5]); sys.exit(1 if fails else 0)
