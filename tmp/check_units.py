from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as pw:
 browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
 for key in (sys.argv[1:] or '63 74 84C 99 113 152-P 171-P 192-P 197-P'.split()):
    page=browser.new_page(viewport={'width':1536,'height':940})
    page.set_default_timeout(14000)
    page.on('pageerror',lambda e:print(e,flush=True))
    page.on('console',lambda m:print(m.text,flush=True) if m.type=='error' else None)
    page.add_init_script("""localStorage.setItem('forest.workspace',JSON.stringify({tabIds:['overview','unit-%s'],activeId:'unit-%s'}))"""%(key,key))
    page.goto('http://localhost:5173/')
    page.wait_for_function("!!document.querySelector('.unit-labels button')?.style.left")
    def shot(label):
        page.wait_for_timeout(420)
        page.screenshot(path=str(Path('output')/key/(key+'-'+label+'.png')))
        print(key,label,flush=True)
    shot('overview')
    page.locator('.unit-rooms select').select_option(label='거실')
    shot('living')
    page.locator('.unit-mode button').first.click()
    page.wait_for_selector('.unit-view[data-inside="false"]')
    page.get_by_role('button',name='발코니 확장',exact=True).click()
    page.wait_for_function("!!document.querySelector('.unit-labels button')?.style.left")
    shot('basic')
    page.close()


