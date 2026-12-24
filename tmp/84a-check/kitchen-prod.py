from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright
from threading import Thread
from functools import partial
import time
folder=Path(__file__).parent
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='frontend/dist'))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
    def start(width,height,nogl=False):
        page=browser.new_page(viewport={'width':width,'height':height},has_touch=True)
        page.set_default_timeout(15500)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.on('request',lambda req:requests.append(req.url.split('/')[-1]))
        page.route('**/api/**',lambda r:r.fulfill(response=page.request.get('http://127.0.0.1:3001/api/'+r.request.url.split('/api/')[1])))
        if nogl: page.add_init_script('HTMLCanvasElement.prototype.getContext=()=>null')
        page.goto('http://127.0.0.1:'+str(server.server_port)+'/')
        page.wait_for_selector('svg.drawing')
        return page
    requests=[]
    errors=[]
    page=start(1380,860)
    out=Path('output/kitchen')
    out.mkdir(parents=True,exist_ok=True)
    def click(label):
        page.get_by_role('button',name=label,exact=True).first.click()
    def capture(name):
        page.wait_for_timeout(470)
        page.locator('.unit-view').screenshot(path=str(out/(name+'.png')))
        print(name,flush=True)
    def turn(degrees):
        canvas=page.locator('.unit-canvas canvas')
        r=canvas.bounding_box()
        x=r['x']+r['width']/2
        y=r['y']+r['height']/2
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+degrees*r['height']/((99-18*r['width']/r['height'])*1.45),y,steps=5)
        page.mouse.up()
    def ready(name):
        page.wait_for_selector('canvas[aria-label^="'+name+'"]')
        page.wait_for_selector('.unit-mode')
        page.wait_for_timeout(200)
    def switch(name):
        return page.get_by_role('switch',name=name,exact=True)
    def basic(v):
        page.get_by_label('발코니 확장 여부',exact=True).select_option('basic' if v else 'expanded')
        page.wait_for_timeout(350)
    assert not any(x.startswith(('three-','UnitViewer')) for x in requests)
    click('Type 별 3D')
    for key in ['84B','84A']:
        a=key=='84A'
        if a: page.locator('aside').get_by_text(key,exact=True).first.click()
        ready(key)
        assert page.get_by_role('button',name='가구·옵션',exact=True).count()==int(a)
        click('3D 조작법과 도면 기준')
        assert '1,110 mm' in page.locator('.unit-info').inner_text()
        page.keyboard.press('Escape')
        click('주방')
        click('미니맵')
        capture(key+'-kitchen')
        turn(36 if a else -43)
        capture(key+'-fridge')
        if a:
            click('가구·옵션')
            click('도면 설비')
            assert switch('냉장고장').is_checked()
            switch('냉장고장').click()
            click('특화·소품')
            assert not switch('냉장고·김치냉장고').is_checked()
            assert not switch('주방 칸막이').is_checked()
            switch('냉장고·김치냉장고').click()
            click('도면 설비')
            assert switch('냉장고장').is_checked()
            click('가구·옵션 닫기')
            capture(key+'-appliances')
            click('가구·옵션')
            click('모두 끄기')
            click('도면 기준')
            click('가구·옵션 닫기')
            page.get_by_label('공간 선택',exact=True).select_option('욕실 1')
            capture(key+'-bath')
        click('주방')
        basic(True)
        ready(key)
        assert page.locator('.unit-rooms button[aria-pressed="true"]').inner_text()=='주방'
        capture(key+'-basic')
        click('도면')
        page.wait_for_selector('svg.drawing:visible')
        bays=page.locator('svg.drawing:visible [data-fitting="fridge"]')
        assert bays.count()==int(a),(key,bays.count())
        click('3D')
        ready(key)
        basic(False)
        ready(key)
        click('도면')
        page.wait_for_selector('svg.drawing:visible')
        assert bays.count()==1
        click('3D')
        ready(key)
        if not a:
            page.get_by_label('동',exact=True).select_option("202")
            ready(key)
            click('주방')
            turn(43)
            capture('84B-mirrored')
    print('production runtime errors:',errors,flush=True)
    assert errors==[]
    browser.close()
server.shutdown()
