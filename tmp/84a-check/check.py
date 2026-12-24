from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,time
folder=Path(__file__).parent
with sync_playwright() as pw:
    browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1380,'height':860}, has_touch=True)
    page.set_default_timeout(6000)
    page.on('pageerror',lambda e:print('pageerror',e,flush=True))
    page.on('console',lambda msg:print(msg.type,msg.text[:1700],flush=True) if msg.type in ['warning','error'] else None)
    def button(label):
        return page.get_by_role("button",name=label,exact=True).first
    def click(label):
        button(label).click()
    def shot(name):
        page.wait_for_timeout(630)
        page.screenshot(path=str(folder/(name+'.png')))
        print(name,flush=True)
    page.goto('http://localhost:5173/')
    click('Type 별 3D')
    page.wait_for_timeout(1200)
    if len(sys.argv)>1:
        exec(Path(sys.argv[1]).read_text('utf8'))
    else:
        shot('overview')
        click('실내 탐색')
        shot('living')
        click('주방')
        shot('kitchen')
        click('침실 1')
        shot('main')
        click('침실 2')
        shot('small')
        page.get_by_label('공간 선택',exact=True).select_option('욕실 2')
        shot('bath')
    browser.close()
