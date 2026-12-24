"""Check original lengths, scale bar and ruler lines across all 22 plan views."""
import sys
from playwright.sync_api import sync_playwright
from extract_plans import FLOORS


def verify(p):
    def click(name):
        p.get_by_role('button', name=name, exact=True).click()

    for key,(_,_,w,h,*_) in FLOORS.items():
        label=key+'-P' if key in ['152','171','192','197'] else key
        click(label)
        p.wait_for_selector('rect[data-floor=true]')
        click('축소')
        click('축소')
        click('줄자')
        for basic in (False,True):
            if basic:click('비확장')
            mode = '비확장형' if basic else '확장형'
            p.wait_for_selector(f'svg.drawing[aria-label*="{label} {mode}"]')
            svg=p.locator('svg.drawing')
            p.wait_for_selector('.area-estimate b')
            if not basic:
                reading = p.locator('.area-estimate').inner_text()
            assert reading == p.locator('.area-estimate').inner_text()
            meters = svg.evaluate("""(el,[w,h])=>{
                const m = el.getScreenCTM()
                if (Math.abs(m.a - m.d) > 1e-7 || el.dataset.scaleBasis !== 'source')
                    throw Error("axis or conversion mismatch")
                const bar = document.querySelector('.plan-scale')
                const label = bar.querySelector('b').innerText
                const mm = parseFloat(label) * (label.includes("mm") ? 1 : 1000)
                if (Math.abs(bar.getBoundingClientRect().width - m.a*mm) > .05)
                    throw Error("scale mismatch")
                const totals = [...el.querySelectorAll('.plan-dimensions text[y="475"]')]
                if (totals.length !== 2 || totals.some((t,i)=>
                    +t.textContent.replaceAll(',','') !== [w,h][i]))
                    throw Error("dimension mismatch")
                return [[0,h+1220],[w,h+1220],[w+1220,0],[w+1220,h]].map(([x,y])=>{
                    const a = new DOMPoint(x,y).matrixTransform(m)
                    return [a.x,a.y]
                })
            }""", [w, h])
            for i, expected in enumerate([w,h]):
                start, end = meters[2*i:2*i+2]
                p.mouse.move(*start)
                p.mouse.down()
                p.mouse.move(*end, steps=2)
                p.mouse.up()
                line = svg.locator('[data-measurement]').last
                for on in (True,False):
                    p.locator('.area-estimate').click()
                    assert svg.locator('[data-plan-layer=exclusive]').count() == int(on)
                    value = line.locator('text').text_content()
                    coords = line.locator('line').first.evaluate(
                        "(el)=>['x1','y1','x2','y2'].map(k=>+el.getAttribute(k))")
                    assert value == f'{expected:,} mm', (label,basic,value)
                    assert value == p.locator('.measure-hint .measurement').text_content()
                    assert coords == ([0,h+1220,w,h+1220] if i == 0 else [w+1220,0,w+1220,h]), (label,basic,coords)
                click('측정 전체 지우기')
            print(label, mode, w, h, 'ok', flush=True)
        click('확장')
        click('이동')
        click('화면에 맞추기')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': 1590, 'height': 1024}, has_touch=True)
        page.set_default_timeout(5000)
        # Stored settings from an earlier build must not alter dimensions.
        page.add_init_script("localStorage.setItem('forest.areaScale','true')")
        page.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:5173')
        page.wait_for_selector('svg.drawing')
        verify(page)
        browser.close()
