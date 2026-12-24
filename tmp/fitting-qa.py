from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--enable-unsafe-swiftshader'])
    for key in sys.argv[1:]:
        page=browser.new_page(viewport={'width':1320,'height':820})
        page.set_default_timeout(20000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.add_init_script("""localStorage.setItem('forest.workspace',JSON.stringify({tabIds:['overview','unit-%s'],activeId:'unit-%s'}))"""%(key,key))
        page.goto('http://localhost:5173/')
        b=lambda name:page.get_by_role('button',name=name,exact=True)
        def ready():
            page.wait_for_function("!!document.querySelector('.unit-labels button')?.style.left")
        def shot(name):
            page.wait_for_timeout(230)
            page.screenshot(path=f'tmp/{key}-qa-{name}.png')
        ready()
        b('사이드바 숨기기').first.click()
        for exp in [True,False]:
            mode='exp' if exp else 'basic'
            if not exp:
                b('발코니 확장').click()
                ready()
            b('가구·옵션').click()
            if exp:
                assert b('기본시공').get_attribute('aria-pressed')=='true'
                b('도면 기준').click()
            assert b('도면 기준').get_attribute('aria-pressed')=='true'
            if key=='84A': b('도면 설비').click()
            else: assert b('모델하우스').count()==0
            switches=page.locator('.unit-panel [role=switch]')
            print(key,mode, switches.evaluate_all('a=>a.map(el=>el.ariaLabel)'),flush=True)
            assert switches.count()>=5 and switches.evaluate_all('a=>a.every(el=>el.checked!==el.ariaLabel.includes("월패드"))')
            if exp: shot('panel')
            b('모두 끄기').click()
            assert switches.evaluate_all('a=>a.every(el=>!el.checked)')
            page.get_by_role('switch',name='주방 상부장·후드').click()
            assert page.get_by_role('switch',name='주방 하부장·싱크대·쿡탑').is_checked()
            b('도면 기준').click()
            if not exp:
                page.set_viewport_size({'width':360,'height':780})
                page.wait_for_timeout(160)
                assert b('도면 기준').is_visible()
                assert page.locator('.unit-presets').evaluate('e=>e.scrollWidth<=e.clientWidth')
                shot('mobile')
                page.set_viewport_size({'width':1320,'height':820})
            b('가구·옵션').click()
            b('공간 이름과 면적').click()
            b('도면 방향으로 위에서 보기').click()
            shot(mode)
            b('공간 이름과 면적').click()
            if exp:
                page.locator('.unit-rooms select').select_option(label='주방')
                page.wait_for_selector('.unit-view[data-inside=true]')
                shot('kitchen')
                b('입체 평면도').click()
        assert not errors,errors
        print(key,'OK',flush=True)
        page.close()
