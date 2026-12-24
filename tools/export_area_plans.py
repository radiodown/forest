"""Export 11 basic apartment outlines and an audit sheet at physical A4 scale.

Requires a running app, Playwright with Chromium, and PyMuPDF.
"""
from pathlib import Path
import json
import subprocess
import sys

import pymupdf
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'output/pdf/forest-area-plans.pdf'
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5173'
STYLE = """<!doctype html><html lang="ko"><meta charset="utf-8">
<title>운정 아이파크 포레스트 | 전용면적 대조와 원도 기준 평면도</title>
<style>
@page { margin:0; size:A4 landscape }
@page tall { margin:0; size:A4 portrait }
* { box-sizing:border-box; print-color-adjust:exact; -webkit-print-color-adjust:exact }
body { font:10pt/1.45 'Segoe UI','Malgun Gothic',sans-serif; margin:0; color:#172f40 }
section { height:209mm; width:296mm; padding:10mm 13mm; position:relative; break-after:page }
section:last-child { break-after:auto }
section.tall { page:tall; height:296mm; width:209mm }
h1,h2,p { margin:0 }
h1 { font-size:21pt; line-height:1.3; letter-spacing:-.8pt }
h2 { font-size:11pt; margin-bottom:1.5mm }
header, footer, .legend, .metrics { display:flex; justify-content:space-between; align-items:center }
header { border-bottom:.4mm solid #17394c; padding-bottom:3mm }
small { display:block; font-size:8.5pt; color:#546c7b; font-weight:500 }
.eyebrow { color:#007769; font-weight:700; letter-spacing:.45pt }
.number { font-weight:700; color:#036f66; font-size:17pt; text-align:right }
.legend { color:#566c79; font-size:8.5pt; margin-top:2mm }
.legend span:first-child:before { content:""; display:inline-block; background:#fff0cd; border:.45mm solid #c36a00; width:3.7mm; height:2.2mm; margin-right:1.4mm; vertical-align:middle }
.legend span:last-child { color:#11695f; font-weight:600 }
figure { position:absolute; top:36mm; bottom:36mm; left:0; right:0; margin:0; display:flex; align-items:center; justify-content:center }
figure svg { display:block; flex:none }
.room-names { font-weight:600; fill:#2c414d; stroke:#fff; stroke-width:45; paint-order:stroke; letter-spacing:-.025em }
.plan-dimensions { font-family:'Segoe UI',sans-serif; color:#28495f }
.metrics { position:absolute; bottom:19mm; left:13mm; right:13mm; background:#eef5f5; padding:2mm 4mm }
.metrics b { font-size:12pt; font-weight:600 }
.metrics div:first-child b { color:#006f63 }
.tall .metrics b { font-size:10.5pt }
.tall .legend, .tall .metrics small { font-size:7.7pt }
footer { position:absolute; bottom:8mm; left:13mm; right:13mm; font-size:8pt; color:#516572 }
.check { font:8pt 'Segoe UI',sans-serif; text-align:center; width:50mm; border:solid #00564d; border-width:0 .3mm .45mm; height:5mm; color:#00564d }
.page { font-weight:700; letter-spacing:.5pt }
table { width:100%; border-collapse:collapse; font-size:9.5pt; margin-top:3mm; line-height:1.1 }
th,td { padding:2.1mm 2.5mm; text-align:right; border-bottom:1px solid #dbe3e5; font-variant-numeric:tabular-nums }
th { color:white; background:#1c4052; font-size:8.7pt }
tr:nth-child(even) { background:#f2f6f7 }
th:first-child,td:first-child { text-align:left; font-weight:700 }
td:nth-child(2),td:nth-child(7) { color:#006c61; font-weight:700 }
.notes { display:grid; grid-template-columns:1fr 1fr; gap:9mm; margin-top:5mm; font-size:9pt; line-height:1.6; word-break:keep-all }
.guide { margin-top:5mm; border-left:1.1mm solid #dd8c27; padding:2mm 4mm; background:#fff6e7; font-size:9pt; line-height:1.6 }
a { color:#086d65; text-decoration:underline; text-underline-offset:.6mm }
.summary footer { border-top:.3mm solid #bdc9ce; padding-top:2mm }
</style>"""


def interval(values):
    return '–'.join(dict.fromkeys(f'{v:.2f}' for v in values))


def area_text(value, signed=False):
    # Match areaText in exclusiveArea.js at exact half steps such as 0.46815.
    mm2 = round(abs(value) * 1_000_000)
    sign = '-' if value < 0 else '+' if signed and value > 0 else ''
    return f'{sign}{(mm2 + 50) // 100 / 10_000:.4f}'


def summary(rows):
    mean = sum(abs(row['percent']) for row in rows)/len(rows)
    high = sum(row['delta'] > 0 for row in rows)
    peak = max(rows, key=lambda row: abs(row['percent']))
    cautions = ''.join(
        f"<b>{r['id']} 경계 확인</b>　발코니 산입 전에도 내부선 추정 면적이 공고보다 {area_text(r['innerDelta'])} ㎡ 큽니다. 벽과 설비 공간의 구분을 더 확인해야 합니다.<br>"
        for r in rows if r['innerDelta'] > 0)
    cells = []
    for r in rows:
        raw = r['raw']
        cells.append(f"""<tr><td>{r['id']}</td><td>{r['area']:.4f}</td><td>{area_text(raw['inner'])}</td>
          <td>{area_text(raw['excess'])}</td><td>{area_text(raw['total'])}</td><td>{area_text(r['delta'], True)}</td>
          <td>{r['percent']:+.2f}%</td><td>{r['basic']['indoor']:.2f}</td>
          <td>{interval(r['indoor'])}</td></tr>""")
    return f"""<section class="summary">
    <header><div><small class="eyebrow">운정 아이파크 포레스트　 /　면적 검토표</small>
      <h1>전용면적 대조와 원도 기준 평면도</h1></div>
      <div class="number">{len(rows)}개 타입<small>동·층별 {sum(r['bands'] for r in rows)}개 구간　·　면적 단위 ㎡</small></div></header>
    <table><thead><tr><th>타입</th><th>공고 전용</th><th>원도 내부선</th><th>발코니 산입</th>
    <th>전용 추정</th><th>추정 − 공고</th><th>공고 대비</th><th>비확장 총 면적</th><th>확장 총 면적</th></tr></thead>
    <tbody>{''.join(cells)}</tbody></table>
    <div class="notes"><div><h2>전용면적을 추정한 기준</h2>
    <a href="https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1032750457">외벽 내부선</a> 안의 세대 칸막이는 포함하고 공용부는 뺐습니다.
    외벽 중심선부터 잰 <a href="https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1032681725">발코니 면적</a>에서 최장 외벽에 접한 길이 × 1.5 m를 뺀 초과분을 더했습니다.
    승인 산출표가 없어 설비벽과 발코니 구분은 추정입니다. 실외기실이 <a href="https://www.law.go.kr/LSW/expcInfoP.do?expcSeq=338967">법정 대피공간</a>인지 확인되지 않아 별도로 공제하지 않았습니다.</div>
    <div><h2>타입별 평균 절대오차율 {mean:.2f}%　·　최대 {abs(peak['percent']):.2f}% ({peak['id']})</h2>
    {len(rows)}개 타입 중 {high}개의 추정값이 <a href="https://unjeong-iparkcity.com/images/recruitment_full.pdf?ver=1#page=7">정정공고 전용면적</a>보다 큽니다. 평균은 타입별로 같은 비중을 줬습니다. 도면은 원도 축척을 유지했습니다.
    총 면적은 벽체·창틀·설비 통로를 뺀 바닥이며 확장형은 동·층별 범위입니다. 197-P는 기본형 원도가 없어 분양도와 192-P를 참고했습니다.</div></div>
    <div class="guide">{cautions}
    <b>인쇄와 검척</b>　A4 실제 크기(100%)로 인쇄한 뒤 하단 기준선이 50 mm인지 확인하세요. 가구 제작과 시공 전에는 현장에서 다시 측정하세요.</div>
    <footer><span>제공된 건축도와 타입별 기본형 자료 기준　·　면적과 차이는 반올림 전 계산</span>
    <span class="page">01　/　12</span></footer></section>"""


def paper_scale(row):
    return 100 if row['width'] < 20000 else 150 if row['width'] < 40000 else 200


def drawing(page, r, index):
    def click(name):
        page.get_by_role('button', name=name, exact=True).click()

    key = r['id']
    click(key)
    page.wait_for_selector('rect[data-floor=true]')
    click('비확장')
    page.wait_for_selector('svg.drawing[aria-label*="비확장"]')
    page.locator('.area-estimate').click()
    svg = page.locator('svg.drawing')
    svg.locator('[data-plan-layer=exclusive]').wait_for()
    assert svg.get_attribute('data-scale-basis') == 'source'
    title = svg.get_attribute('aria-label').split('호 ')[0]+'호'
    scale = paper_scale(r)
    margin = 350
    w, h = r['width']+2*margin+1370, r['height']+2*margin+1370
    content = svg.evaluate("""(el, [l,w,h,mm,scale])=>{
      const copy = document.createElementNS(el.namespaceURI,'svg')
      copy.setAttribute('viewBox',[-l,-l,w,h].join(' '))
      copy.style.width = w*mm+'mm'
      copy.style.height = h*mm+'mm'
      for(const group of el.children) copy.append(group.cloneNode(true))
      for (const path of copy.querySelectorAll('[data-plan-layer=exclusive] path')) {
        path.removeAttribute('vector-effect')
        path.setAttribute('stroke-width',scale*.42)
        if (path.hasAttribute('stroke-dasharray')) path.setAttribute('stroke-dasharray',scale+' '+scale*.6)
      }
      for(const name of copy.querySelectorAll('.room-names text')){
        const size = Math.min(350, +name.getAttribute('font-size'))
        const limited = name.textContent.startsWith('실외기실') && scale===200
        name.setAttribute('font-size',limited ? 232 : Math.max(size, scale*1.58))
      }
      for(const label of copy.querySelectorAll('.plan-dimensions text')){
        label.setAttribute('font-size',Math.max(262, scale*1.72))
      }
      return copy.outerHTML
    }""", [margin,w,h,1/scale,scale])
    page.locator('.area-estimate').click()
    click('확장')
    # Avoid duplicate SVG references when all types share one print document.
    for name in ['home-floor','tile','boards','shaft']:
        content = content.replace('id="'+name+'"','id="'+key+'-'+name+'"')
        content = content.replace('url(#'+name+')','url(#'+key+'-'+name+')')
    note = {'197-P':'비확장 원도 없음 · 침실 4 측면은 분양도 점선 기준 추정',
            '171-P':'스캔본 판독 · 발코니 및 주방 경계 추정',
            '84B':'A1-1207 기준 추정 · 거실 측면 공제 3.345 m · 주방 상단 깊이 2.205 m',
            '113':'A1-1213 기준 · 팬트리 2와 냉장고 뒤 설비벽의 실내 쪽 선 적용'}.get(key, '타입별 기본형 건축도 기준 · 외벽 및 개구부 추정')
    estimate = r['raw']
    cutout = sum(f['cutout'] for f in estimate['faces'])
    key_note = f'　 /　점선은 발코니 설비 공간 {area_text(cutout)} ㎡ 제외' if cutout else ''
    if estimate['voidArea']:
        key_note += f"　 /　점선은 내부 설비 공간 {area_text(estimate['voidArea'])} ㎡ 제외"
    return f"""<section class="{'tall' if key=='84B' else ''}">
      <header><div><small class="eyebrow">운정 아이파크 포레스트　 /　{title} 배치</small>
      <h1>{key}　기본형 평면</h1></div><div class="number">1 : {scale}
      <small>A4 실제 크기 100%　·　치수 mm</small></div></header>
      <div class="legend"><span>외벽 내부선 추정　·　발코니 산입분 별도{key_note}</span>
      <span>원도 {r['width']:,} × {r['height']:,} mm</span></div>
      <figure>{content}</figure>
      <div class="metrics">
        <div><small>공고 전용</small><b>{r['area']:.4f} ㎡</b></div>
        <div><small>외벽 내부선</small><b>{area_text(estimate['inner'])} ㎡</b></div>
        <div><small>발코니 산입분</small><b>{area_text(estimate['excess'])} ㎡</b></div>
        <div><small>전용 추정</small><b>{area_text(estimate['total'])} ㎡</b></div>
        <div><small>공고 대비 {r['percent']:+.2f}%</small><b>{area_text(r['delta'], True)} ㎡</b></div>
      </div>
      <footer><span>{note}</span><div class="check">50 mm　/　{scale/20:g} m</div>
      <span class="page">{index:02}　/　12</span></footer></section>"""


def check_print_scale(page, row):
    # Measure diagonal end ticks in the exported PDF itself, after CSS pagination.
    paths = page.get_drawings()
    ticks = [path['items'] for path in paths if len(path['items']) == 2 and all(
        t[0] == 'l' and t[1].x != t[2].x and t[1].y != t[2].y for t in path['items'])]
    assert len(ticks) == 2
    for axis, key in enumerate(('width', 'height')):
        a, b = ticks[axis]
        actual = abs(a[1][axis] - b[1][axis]) * 25.4/72
        expected = row[key] / paper_scale(row)
        assert abs(actual-expected) < .02, (row['id'], key, actual, expected)
    assert any(abs(path['rect'].width * 25.4/72 - 50) < .02
               for path in paths if path['rect'].y0 > page.rect.height - 50)


def run():
    rows = json.loads(subprocess.check_output(['node','tools/check_areas.mjs','--json'], cwd=ROOT))
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width':1900,'height':1140})
        page.set_default_timeout(8000)
        page.goto(URL)
        body = summary(rows) + ''.join(drawing(page, r, i) for i,r in enumerate(rows, 2))
        report = browser.new_page()
        report.set_content(STYLE + '<body>'+body+'</body></html>')
        report.emulate_media(media='print')
        report.evaluate('document.fonts.ready')
        assert report.evaluate("""()=>[...document.querySelectorAll('figure')].every(figure=>{
          const box=figure.querySelector('svg').getBoundingClientRect()
          return box.width <= figure.clientWidth+1 && box.height <= figure.clientHeight+1
        })""")
        pdf = report.pdf(prefer_css_page_size=True, print_background=True)
        browser.close()
    with pymupdf.open(stream=pdf, filetype='pdf') as doc:
        assert len(doc) == 12
        for page, r in zip(list(doc)[1:], rows):
            check_print_scale(page, r)
            assert f"{r['area']:.4f}" in page.get_text()
            for field in ('inner', 'excess', 'total'):
                value = area_text(r['raw'][field])
                assert value in page.get_text() and value in doc[0].get_text(), (r['id'], field, value)
            assert area_text(r['delta'], True) in page.get_text()
            for axis in ('width','height'):
                assert f"{r[axis]:,}" in page.get_text()
            assert abs(min(page.rect.width,page.rect.height)*25.4/72-210) < .5
            assert abs(max(page.rect.width,page.rect.height)*25.4/72-297) < .5
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_bytes(pdf)
    print(OUTPUT)


if __name__ == '__main__':
    run()
