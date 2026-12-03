import sys, json
from playwright.sync_api import sync_playwright
BASE='http://localhost:8765/index.html'
ROUTES={
 'student':['home','campus','campus/timetable','campus/announcements','campus/events','campus/calendar','campus/exams','campus/facilities','campus/contacts','campus/news','aduan','aduan/mine','aduan/new','market','market/cart','market/favourites','market/orders','notifications','profile'],
 'seller':['dashboard','products','products/new','orders','promos','reviews','store','notifications','profile'],
 'admin':['overview','users','campus/news','campus/announcements','campus/events','campus/timetable','campus/exams','campus/calendar','campus/facilities','campus/contacts','complaints','sellers','products','orders','analytics','moderation','logs','audit','export','settings','notifications','profile'],
}
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for role in ROUTES:
        ctx=b.new_context(viewport={'width':1280,'height':800}); pg=ctx.new_page()
        pg.on('console',lambda m,role=role: errs.append((role,'console',m.text)) if m.type=='error' else None)
        pg.on('pageerror',lambda e,role=role: errs.append((role,'pageerror',str(e))))
        pg.goto(BASE); pg.wait_for_selector('[data-act="demoLogin"], form, .auth', timeout=15000)
        pg.wait_for_timeout(1500)
        # demo login via DOM
        btn=pg.locator(f'[data-act="demoLogin"][data-role="{role}"]')
        if btn.count()==0: errs.append((role,'nobutton',pg.content()[:300])); continue
        btn.first.click(); pg.wait_for_timeout(1500)
        for r in ROUTES[role]:
            pg.evaluate(f"location.hash='#/{role}/{r}'"); pg.wait_for_timeout(700)
            txt=pg.inner_text('#app')
            if len(txt)<30: errs.append((role,'blank',r))
            ov=pg.evaluate("document.documentElement.scrollWidth>document.documentElement.clientWidth+1")
            if ov: errs.append((role,'overflow',r))
        miss=pg.evaluate("window.__i18nMissing||[]")
        if miss: errs.append((role,'i18n-missing',miss))
        ctx.close()
    b.close()
for e in errs: print(e)
print('DONE', len(errs))
