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
    page.get_by_role('button',name='사이드바 숨기기',exact=True).first.click()
    for width in [1240,320]:
        page.set_viewport_size({'width':width,'height':810})
        for label in ['실내 탐색','입체 평면도']:
            button=page.get_by_role('button',name=label,exact=True)
            assert button.inner_text()=='' and button.get_attribute('title')==label
            button.click()
            page.locator('.unit-mode button[aria-pressed=true][title="'+label+'"]').wait_for()
        print(width,'OK')
