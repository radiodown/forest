from pathlib import Path
root=Path('output')
types='63 74 84C 99 113 152-P 171-P 192-P 197-P'.split()
html="""<!doctype html><html lang="ko"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>운정 아이파크 포레스트 · 세대별 3D 구조</title>
<style>
body{margin:auto;max-width:1680px;padding:32px 4%;background:#151718;color:#eee;font:16px/1.6 system-ui,sans-serif}
h1{font-size:clamp(22px,3vw,36px);margin:0} p,figcaption{color:#c2c9ce} nav{display:flex;flex-wrap:wrap;gap:10px;position:sticky;top:0;background:#151718;padding:14px 0}
a{color:#91d8bb;text-decoration:none}nav a{background:#252b2a;padding:5px 12px;border-radius:6px}section{scroll-margin-top:130px;border-top:1px solid #373a3b;padding-bottom:26px}
div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));gap:16px}
figure{margin:0}img{width:100%;border-radius:8px}h2{margin:16px 0 10px}
</style><h1>운정 아이파크 포레스트 · 세대별 3D 구조</h1>
<p>가구와 설비를 제외한 9개 타입입니다. 이미지를 누르면 원본 크기로 볼 수 있습니다. 천장고 2.4m와 창턱, 조명, 마감은 예시입니다.</p>
<nav>"""+''.join(f'<a href="#t{k}">{k}</a>' for k in types)+'</nav>'
for k in types:
 html+=f'<section id="t{k}"><h2>{k}</h2><div>'
 for slug,name in [('overview','확장형'),('basic','비확장형'),('living','확장형 거실')]:
    path=f'{k}/{k}-{slug}.png'
    assert (root/path).stat().st_size>50000
    html+=f'<figure><a href="{path}"><img loading="lazy" alt="{k} {name}" src="{path}"></a><figcaption>{name}</figcaption></figure>'
 html+='</div></section>'
(root/'unit-models.html').write_text(html+'</html>',encoding='utf8')
