"""Render a local, self-contained plan comparison. Requires Playwright and a running dev server."""
from pathlib import Path
import json
import sys
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
TYPES = [u['id'] for u in json.loads((ROOT / 'frontend/src/complex/complex.json').read_text(encoding='utf8'))['unitTypes']]
OUTPUT = ROOT / 'tmp/plan-review.html'
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5173'

HTML = """<!doctype html><html lang="ko"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>운정 아이파크 포레스트 평면 검토</title>
<style>
*{box-sizing:border-box} body{font:16px/1.5 'Malgun Gothic',sans-serif;color:#203344;margin:0;background:#f1f4f6}
header,main{max-width:1700px;margin:auto;padding:18px 3%}h1{font-size:22px}p{font-size:14px}
nav{display:flex;gap:5px;flex-wrap:wrap}button{font:inherit;cursor:pointer;border:1px solid #bdcbd5;border-radius:6px;padding:6px 12px;color:inherit;background:white}
button[aria-pressed=true]{background:#075d75;color:white;border-color:#075d75}
aside{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin:16px 0 0}
main{padding-top:0}section{background:white;border:1px solid #c9d4de;border-radius:10px;padding:18px;margin-bottom:12px}
h2{margin:0;font-size:17px}svg{display:block;width:100%;max-height:72vh;margin:auto}
.room-names{fill:#293a44;stroke:#ffffffc0;stroke-width:55;paint-order:stroke;font-weight:500}
.hidden .room-names text,.hidden [data-plan-layer=fixtures]{display:none}
.furniture .room-names text{display:none}
.furniture [data-fitting=storage]>path:first-child{fill:#ffcf80;stroke:#92561b}
.furniture [data-fitting=counter]>path:first-child{fill:#9ce0d7;stroke:#13665c}
.room-detail text{pointer-events:none}
.room-detail path{fill:transparent;stroke:none}
.edges .room-detail path{stroke:#077786;stroke-width:28;fill:#16889c0c}
.room-detail:hover path{stroke:#ba5618;stroke-width:34;fill:#e4902833}
@media print{header{display:none}article[hidden]{display:block}article{break-after:page}svg{max-height:40vh}}
</style><header><h1>운정 아이파크 포레스트 평면 검토</h1>
<nav></nav>
<aside><button data-mode="both">나란히 검토</button><button data-mode="0">확장</button>
<button data-mode="1">비확장</button><label><input id="edges" type="checkbox">바닥 경계 표시</label>
<label><input id="hide" type="checkbox">공간 이름과 가구 숨기기</label>
<label><input id="furniture" type="checkbox">수납장·조리대 강조</label></aside>
<p>타입별로 동일한 동·호수의 두 평면을 같은 축척으로 표시합니다. 확장과 비확장 버튼을 번갈아 누르면 벽과 창의 이동을 볼 수 있습니다.
공간에 마우스를 올리면 해당 바닥의 윤곽과 원도 치수로 계산한 추정 면적을 확인할 수 있습니다.
비확장형은 구도면 기준이며 171-P는 스캔본 판독, 197-P는 192-P와 침실 4 옆 분양도 점선 기준 추정입니다. 실제 시공 치수는 현장에서 확인하세요.</p>
</header><main>"""
SCRIPT = """</main><script>
const plans=[...document.querySelectorAll('article')],nav=document.querySelector('nav')
plans.forEach(p=>{
 const button=document.createElement('button')
 button.textContent=p.dataset.type
 button.onclick=()=>{location.hash=p.dataset.type}
 nav.append(button)
})
function select(){
 const chosen=plans.find(p=>p.dataset.type===location.hash.slice(1))||plans[0]
 plans.forEach((p,i)=>{p.hidden=p!==chosen;nav.children[i].ariaPressed=String(p===chosen)})
}
const modes=document.querySelectorAll('[data-mode]')
modes.forEach(b=>b.onclick=()=>{
 modes.forEach(t=>t.ariaPressed=String(t===b))
 plans.forEach(p=>[...p.children].forEach((s,i)=>s.hidden=b.dataset.mode!=='both'&&i!==Number(b.dataset.mode)))
})
const hide=document.querySelector('#hide'),highlight=document.querySelector('#furniture')
hide.onchange=highlight.onchange=e=>{
 if(e.target.checked) (e.target===hide?highlight:hide).checked=false
 document.body.classList.toggle('hidden',hide.checked)
 document.body.classList.toggle('furniture',highlight.checked)
}
document.querySelector('#edges').onchange=e=>document.body.classList.toggle('edges',e.target.checked)
window.onhashchange=select
modes[0].click()
select()
</script></html>"""

def snapshot(page, prefix):
    svg = page.locator('svg.drawing')
    assert page.locator('[data-plan-layer="original"]').count() == 0
    assert page.locator('[data-plan-layer="schematic"]').count() == 1
    assert svg.locator('[data-plan-layer="fixtures"]').count() == 1
    for kind in ['storage','counter']:
        assert svg.locator(f'[data-fitting="{kind}"]').count() > 0
    markup = svg.evaluate("""el=>{
      const copy=el.cloneNode(false)
      const groups=[...el.children].slice(0,3)
      for (const tile of el.querySelectorAll('[data-plan-layer="finishes"] [data-room]')) {
        const path=el.querySelector('.room-detail[data-room="'+tile.dataset.room+'"] path')
        if (!path || tile.getAttribute('d')!==path.getAttribute('d') ||
            !['a','b','c','d','e','f'].every(k=>Math.abs(tile.getCTM()[k]-path.getCTM()[k])<0.001))
          throw Error('바닥 경계 불일치 '+tile.dataset.room)
      }
      const box=groups[2].getBBox()
      copy.setAttribute('viewBox',[-600,-530,box.x+box.width+850,box.y+box.height+830].join(' '))
      groups.forEach(g=>copy.append(g.cloneNode(true)))
      copy.querySelectorAll('.room-detail .measurement').forEach(t=>t.remove())
      return copy.outerHTML
    }""")
    for name in ['home-floor','tile','boards','shaft']:
        markup = markup.replace('id="'+name+'"','id="'+prefix+name+'"').replace('url(#'+name+')','url(#'+prefix+name+')')
    return '<section><h2>'+svg.get_attribute('aria-label')+'</h2>'+markup+'</section>'

def run():
    content = [HTML]
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width':1900,'height':1140})
        page.on('pageerror',lambda err: errors.append(str(err)))
        page.set_default_timeout(6000)
        page.goto(URL)
        def click(label):
            page.get_by_role('button',name=label,exact=True).click()
        for label in TYPES:
            click(label)
            page.wait_for_selector('rect[data-floor=true]')
            click('공간별 면적')
            content.append('<article data-type="'+label+'">')
            content.append(snapshot(page,label+'-e-'))
            click('비확장')
            page.wait_for_selector('svg[aria-label*="비확장"]')
            content.append(snapshot(page,label+'-b-'))
            content.append('</article>')
            click('확장')
            click('공간별 면적')
        OUTPUT.parent.mkdir(exist_ok=True)
        OUTPUT.write_text(''.join(content)+SCRIPT,encoding='utf8')
        page.goto(OUTPUT.as_uri())
        assert page.locator('article').count()==11
        page.locator('#furniture').check()
        assert page.locator('body.furniture').count()==1
        for label in TYPES:
            click(label)
            page.wait_for_selector('article[data-type="'+label+'"]:visible')
            assert page.locator('section:visible').count()==2
            click('비확장')
            assert '비확장' in page.locator('section:visible h2').inner_text()
            click('확장')
            assert '비확장' not in page.locator('section:visible h2').inner_text()
            click('나란히 검토')
        assert not errors,errors
        browser.close()
    print(OUTPUT)

if __name__=='__main__':
    run()
