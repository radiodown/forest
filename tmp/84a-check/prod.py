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
        page.set_default_timeout(6500)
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
    page=start(1560,1000)
    def click(name): page.get_by_role('button',name=name,exact=True).first.click()
    def ready():
        page.wait_for_selector('.unit-mode')
        page.wait_for_function("!!document.querySelector('.unit-labels button')?.style.left")
        page.wait_for_timeout(480)
    def shot(name):
        page.wait_for_timeout(600)
        page.screenshot(path=str(folder/(name+'.png')))
        print(name,flush=True)
    assert not any(x.startswith(('three-','UnitViewer')) for x in requests)
    print('2D startup scripts:', [x for x in requests if x.endswith('.js')])
    click('Type 별 3D')
    ready()
    print('3D scripts:',[x for x in requests if x.endswith('.js')])
    assert len(set(x for x in requests if x.startswith('three-')))==2
    shot('84A-overview')
    click('실내 탐색')
    click('미니맵')
    shot('84A-living')
    click('주방')
    shot('84A-kitchen')
    click('침실 1')
    shot('84A-bedroom')
    page.get_by_label('공간 선택',exact=True).select_option('욕실 2')
    shot('84A-bathroom')
    click('현관')
    shot('84A-entry')
    click('입체 평면도')
    for n in range(3):
        click('도면')
        page.wait_for_selector('.drawing')
        click('3D')
        ready()
        assert page.locator('.unit-canvas canvas').count()==1
    page.close()
    print('switch tabs OK')
    page=start(360,770)
    page.get_by_role('button',name='Type 별 3D',exact=True).tap()
    ready()
    assert not page.locator('aside').is_visible()
    shot('phone')
    page.get_by_role('button',name='실내 탐색').tap()
    page.wait_for_timeout(240)
    first=page.locator('.unit-map g[transform]').last.get_attribute('transform')
    cdp=page.context.new_cdp_session(page)
    box=page.locator('.move-pad').bounding_box()
    x,y=box['x']+36,box['y']+36
    def touch(phase,x,y):
        cdp.send('Input.dispatchTouchEvent',{'type':phase,'touchPoints':[{'x':x,'y':y,'id':1}] if phase!='touchEnd' else []})
    touch('touchStart',x,y)
    touch('touchMove',x,y-24)
    page.wait_for_timeout(420)
    touch('touchEnd',x,y-24)
    page.wait_for_timeout(360)
    after=page.locator('.unit-map g[transform]').last.get_attribute('transform')
    assert first!=after,(first,after)
    print('touch move OK',after)
    page.close()
    print('production runtime errors:',errors)
    assert errors==[]
    page=start(1000,750,True)
    click('Type 별 3D')
    page.wait_for_selector('.unit-alternatives')
    click('84A 도면 열기')
    page.wait_for_selector('svg.drawing')
    print('WebGL failure fallback OK')
    browser.close()
server.shutdown()
