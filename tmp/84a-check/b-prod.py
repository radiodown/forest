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
    page=start(1560,1000)
    def click(name): page.get_by_role('button',name=name,exact=True).first.click()
    def ready():
        page.wait_for_selector('.unit-mode')
        page.wait_for_function("!!document.querySelector('.unit-labels button')?.style.left")
        page.wait_for_timeout(480)
    def shot(name):
        page.wait_for_timeout(600)
        page.screenshot(path=str(Path('output/84B')/(name+'.png')))
        print(name,flush=True)
    assert not any(x.startswith(('three-','UnitViewer')) for x in requests)
    print('2D startup scripts:', [x for x in requests if x.endswith('.js')])
    click('Type 별 3D')
    ready()
    print('3D scripts:',[x for x in requests if x.endswith('.js')])
    assert len(set(x for x in requests if x.startswith('three-')))==2
    def choose(name): page.get_by_label('공간 선택',exact=True).select_option(name)
    def expansion(): return page.get_by_label('발코니 확장 여부',exact=True)
    def verify_type(name):
        page.wait_for_selector('canvas[aria-label^="'+name+'"]')
        ready()
        assert page.locator('.unit-canvas canvas').count()==1
        assert page.get_by_role('button',name='가구·옵션',exact=True).count()==(1 if name=='84A' else 0)
    def side(name):
        page.locator('aside').get_by_text(name,exact=True).first.click()
        verify_type(name)
    verify_type('84B')
    shot('84B-overview')
    click('공간 이름과 면적')
    click('도면 방향으로 위에서 보기')
    shot('84B-top')
    click('시점 초기화')
    click('벽 세우기')
    shot('84B-walls')
    click('실내 탐색')
    shot('84B-living')
    click('주방')
    shot('84B-kitchen')
    for name in ['욕실 2','욕실 1','침실 1 발코니','팬트리 2']:
        choose(name)
        if name=='욕실 2': shot('84B-bath')
        else: page.wait_for_timeout(260)
    page.locator('.unit-door').click()
    page.wait_for_function("document.querySelector('.unit-door').textContent.includes('문 열기')")
    page.keyboard.press('e')
    page.wait_for_function("document.querySelector('.unit-door').textContent.includes('문 닫기')")
    click('입체 평면도')
    click('벽 낮추기')
    click('공간 이름과 면적')
    page.get_by_label('동',exact=True).select_option("202")
    ready()
    print("mirrored",page.get_by_label('호 라인',exact=True).input_value(),page.locator('.unit-map g').first.get_attribute('transform'))
    shot('84B-mirrored')
    page.get_by_label('동',exact=True).select_option("216")
    ready()
    expansion().select_option('basic')
    ready()
    shot('84B-basic')
    choose('알파룸')
    page.wait_for_timeout(280)
    choose('발코니 3')
    page.wait_for_timeout(260)
    click('도면')
    page.wait_for_selector('svg.drawing')
    assert '84B 비확장형' in page.locator('svg.drawing:visible').get_attribute('aria-label')
    click('3D')
    verify_type('84B')
    assert expansion().input_value()=='basic'
    side('84A')
    assert expansion().input_value()=='expanded'
    click('가구·옵션')
    click('모델하우스')
    slider=page.get_by_role('slider',name='거실 소파 크기',exact=True)
    slider.press('Home')
    assert slider.input_value()=='70'
    click('가구·옵션 닫기')
    side('84B')
    assert expansion().input_value()=='basic'
    side('84A')
    click('가구·옵션')
    assert slider.input_value()=='70'
    print('type and plan state OK')
    page.close()
    page=start(360,770)
    page.get_by_role('button',name='Type 별 3D',exact=True).tap()
    verify_type('84B')
    assert not page.locator('aside').is_visible()
    shot('84B-mobile')
    page.get_by_role('button',name='실내 탐색').tap()
    page.wait_for_timeout(240)
    shot('84B-mobile-living')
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
    click('84B 도면 열기')
    page.wait_for_selector('svg.drawing')
    print('WebGL failure fallback OK')
    browser.close()
server.shutdown()
