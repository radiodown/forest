from pathlib import Path
import base64,json
notes = {
'63':'침실 2 붙박이장과 드레스룸 선반, 파우더룸 수납장은 확장형에만 표시됩니다.',
'74':'확장형에서 침실 3 붙박이장과 드레스룸 선반, 파우더룸 수납장을 확인할 수 있습니다.',
'84A':'확장형에는 팬트리 3 선반이 추가됩니다. 도면 기준에서는 침실 2 붙박이장과 세탁기를 숨깁니다.',
'84B':'확장형은 드레스룸 두 곳과 팬트리 두 곳에 선반이 있습니다. 냉장고장은 확장형에만 표시됩니다.',
'84C':'확장형에는 침실 2 붙박이장과 드레스룸 선반, 파우더룸 수납장이 있습니다.',
'99':'두 평면 모두 파우더룸 수납장이 있습니다. 침실 2·3 붙박이장과 드레스룸 선반은 확장형에만 표시됩니다.',
'113':'확장형에서 침실 3·4 붙박이장과 주방 팬트리 선반, 키큰장을 확인할 수 있습니다.',
'152-P':'두 평면 모두 드레스룸 세 곳에 선반이 있습니다. 팬트리 4 선반과 침실 2·3 붙박이장은 확장형에만 표시됩니다.',
'171-P':'확장형은 주방 벽면과 아일랜드에 싱크볼이 하나씩 있습니다. 두 평면 모두 복도 수납장이 있습니다.',
'192-P':'두 평면 모두 드레스룸 2에 수납장이 있습니다. 확장형에서는 드레스룸 1 붙박이장과 드레스룸 2 선반을 볼 수 있습니다.',
'197-P':'비확장형은 전용 원도가 없어 192-P 공통부와 197-P 확장형의 동쪽 침실 4 주변 배치를 참고했습니다.'
}
pictures=[]
for unit in notes:
    pictures.append([base64.b64encode(Path(f'tmp/{unit}-qa-{v}.png').read_bytes()).decode() for v in ['exp','basic','kitchen','panel']])
html="""<!doctype html>
<html lang="ko"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>도면 기준 가구 배치 · 운정 아이파크 포레스트</title>
<style>
*{box-sizing:border-box}body{background:#f5f6f4;margin:0;color:#172b26;font:15px/1.55 'Pretendard','Malgun Gothic',sans-serif;word-break:keep-all}
main{width:min(1320px,95vw);margin:0 auto;padding:19px 0}header,nav,.row,#modes,footer{display:flex;align-items:center;gap:8px;flex-wrap:wrap}header,.row,footer{justify-content:space-between}
header{margin-bottom:13px}h1{font-size:24px;letter-spacing:-.045em;line-height:1.3;margin:0}header small,footer{font-size:13px;color:#5b6964}
button{font:inherit;cursor:pointer;border:1px solid #d4dcd7;background:white;color:#203d34;border-radius:7px;padding:7px 14px;font-weight:600;white-space:nowrap}
nav button{flex:1}button:focus-visible{outline:3px solid #318bc5;outline-offset:2px}button:hover{background:#e4efea}button[aria-pressed=true]{background:#195642;border-color:#195642;color:white}
.row{margin:13px 0 9px}#modes{gap:4px}#modes button{font-size:14px;border-color:transparent;background:transparent;padding:5px 10px;color:#5b6964}
#modes button[aria-pressed=true],#modes button:hover{color:#104931;background:#d9eae2}
#frame{padding:0;width:100%;display:block;background:#141617;cursor:zoom-in;overflow:hidden;border:0;border-radius:9px}
img{max-width:100%;height:auto;display:block;margin:auto}#frame img{max-height:max(350px,calc(100vh - 246px));width:auto}
#detail{font-size:16px;letter-spacing:-.025em}
p{margin:10px 0 6px;min-height:1.55em}dialog{border:none;padding:0;max-width:100vw;max-height:100dvh;background:#141617}dialog::backdrop{background:#111e}dialog img{cursor:zoom-out;max-width:none;width:max(100vw,1320px)}dialog button{position:fixed;right:16px;top:16px}
@media(max-width:760px){main{width:94vw}nav{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}h1{font-size:22px}button{padding:7px 4px;font-size:14px}#modes button{font-size:13px;padding:6px}footer{font-size:12px}p{font-size:14px}}
</style>
<main>
<header><h1>도면 기준 가구 배치</h1><small>운정 아이파크 포레스트 &nbsp;·&nbsp; 11개 타입</small></header>
<nav id="units" aria-label="세대 타입"></nav>
<div class="row"><strong id="detail" aria-live="polite"></strong><div id="modes" role="group" aria-label="화면 선택"></div></div>
<button id="frame" aria-label="화면 크게 보기"><img id="view" alt=""></button>
<p id="note"></p>
<footer><span>3D 화면 캡처입니다. 가구의 세부 치수와 구성은 실제 시공과 다를 수 있습니다.</span><span>← → 타입 이동 &nbsp;·&nbsp; 이미지 선택 시 확대</span></footer>
</main>
<dialog aria-label="확대 화면"><button type="button">닫기</button><img alt=""></dialog>
<script>
const notes=NOTES, units=Object.keys(notes), pics=PICTURES, modes=['확장형','비확장형','주방','가구·옵션'];
const q=s=>document.querySelector(s), modal=q('dialog');
let i=0,j=0;
function setup(box,choices,callback){
  choices.forEach((text,n)=>{const b=document.createElement('button');b.textContent=text;b.onclick=()=>{callback(n);show()};q(box).append(b)})
}
setup('#units',units,n=>i=n);setup('#modes',modes,n=>j=n);
function show(){
  for(const [box,k] of [['#units',i],['#modes',j]])Array.from(q(box).children).forEach((b,n)=>b.setAttribute('aria-pressed',n===k));
  const title=units[i]+'형 · '+(j>1?'확장형 ':'')+modes[j];
  q('#detail').textContent=title;q('#note').textContent=notes[units[i]];
  q('#view').alt=title+' 도면 기준 화면';q('#view').src='data:image/png;base64,'+pics[i][j]
}
q('#frame').onclick=()=>{q('dialog img').src=q('#view').src;q('dialog img').alt=q('#view').alt;modal.showModal();modal.scrollTo((modal.scrollWidth-modal.clientWidth)/2,0)};
modal.onclick=()=>modal.close();
document.addEventListener('keydown',e=>{if(modal.open||e.metaKey||e.altKey||e.ctrlKey)return;
  if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();i=(i+units.length+(e.key==='ArrowRight'?1:-1))%units.length;show();q('#units').children[i].focus()}
});
show();
</script></html>"""
html=html.replace('units=Object.keys(notes)','units='+json.dumps(list(notes)))
Path('output/unit-furniture.html').write_text(html.replace("NOTES",json.dumps(notes,ensure_ascii=False)).replace('PICTURES',json.dumps(pictures)),encoding='utf8')
