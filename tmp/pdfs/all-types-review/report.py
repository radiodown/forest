from mapcheck import *
from decimal import Decimal, ROUND_HALF_UP
from html import escape
from collections import defaultdict
from datetime import date
from math import isclose
OUT=Path('output/pdf/forest-area-audit.pdf')
dxy['171']=(16,11)
coords['84B'][-1]=('v',0,8355)
ids={k:(k+'-P' if k in ['152','171','192','197'] else k) for k in FLOORS}
def num(n,sg=False,dec=4):
 n=Decimal(round(n*1e6))/1000000
 return ('+' if n>0 and sg else '')+str(n.quantize(Decimal('1.'+'0'*dec),rounding=ROUND_HALF_UP))
def seq(a):
 return ' + '.join(f'{w:,} × {d:,}' for w,d,*c in a)
def tag(n):return f'<i>{n}</i>'
# Source sheet, short verdict, title, summary, first zoom, second zoom, notes.
data={
'63':('A1-1201','유지','주방 옆 빗금은 어디까지 빠졌나','주방과 침실 쪽 발코니를 구분했다.',
 [(3680,-380,10230,3140,[(4930,1180),(8270,900)]),(8600,-400,13350,4050,[(11950,1710)])],
 [('주방 뒤의 깊은 구간','왼쪽 2,325㎜ 구간은 깊이 2,040㎜다. 도면의 가로선은 약 2,042㎜에 있다.'),
 ('그 옆의 얕은 구간','다음 2,785㎜는 약 1,600㎜다. 둘의 바닥 면적에서 접한 길이 × 1.5m를 빼면 1.5340㎡가 남는다.'),
 ('침실 1 쪽 발코니 3','주방 오른쪽의 빗금 부분을 건너 별도 계산한다. 깊이가 1,500㎜여서 산입분은 0㎡다. 새로운 모서리 누락은 보이지 않는다.')]),
'74':('A1-1203','유지','두 구간의 경계에 걸친 설비 공간','설비 구획 0.5810㎡가 한 번 빠진다.',
 [(5780,-420,14450,3230,[(7790,800),(9740,525),(13550,1610)])],
 [('주방 창 앞','깊이는 왼쪽 1,605㎜, 가운데 2,090㎜다. 중앙의 더 깊은 바닥만 따로 더하지 않는다.'),
 ('경계에 걸친 설비 구획','700 × 830㎜가 두 구간에 걸친다. 두 바닥을 합친 뒤 0.5810㎡를 한 번 뺀다. 같은 구획을 실내에서 다시 빼지 않는다.'),
 ('드레스룸 앞 단차','바깥 끝이 985㎜ 들어와 깊이가 1,105㎜다. 후면 전체를 함께 계산한 산입분은 0.7640㎡다.')]),
'84A':('A1-1205','부분 확인','주방 왼쪽에서 두 번 꺾이는 지점','폭 290㎜의 짧은 구간을 확인했다.',
 [(3550,-320,8580,3340,[(5340,1700),(6450,1460)]),(8420,-330,14560,3340,[(12200,1190)])],
 [('왼쪽 낮은 창 쪽','바깥 끝이 1,200㎜ 들어와 있다. 첫 구간은 2,125 × 1,305㎜다.'),
 ('폭 290㎜의 짧은 부분','벽은 먼저 꺾이고 바깥 끝은 나중에 꺾인다. 그래서 그 사이에만 875㎜를 썼다. 앞 구간처럼 1,305㎜로 채우면 0.1247㎡가 늘어난다.'),
 ('주방에서 드레스룸 쪽으로','깊이가 약 2,080㎜에서 1,500㎜로 바뀐다. 도면의 기준선과 벽의 단차가 조금 다르지만 290㎜ 구간을 없앨 근거는 부족하다.')]),
'84B':('A1-1207 스캔','재확인','바닥은 이어져도 거실 벽은 끝난다','모서리는 한 번만 산입 계산에 넣었다.',
 [(5080,9910,9450,15700,[(7960,12080),(7940,14750)]),(7260,4970,11000,10900,[(9390,6380)])],
 [('거실 옆에 벽이 있는 부분','거실 벽은 3,345㎜다. 이 길이에 1.5m를 곱한 값만 측면에서 공제한다.'),
 ('벽이 끝난 아래 모서리','분홍색 1,500 × 1,430㎜는 바닥에 한 번만 들어간다. 전면에서는 다시 세지 않는다. 측면 전체의 산입분은 1.91085㎡다.'),
 ('주방 위쪽 벽선','현재 깊이는 2,205㎜다. 216동의 x 약 8,445㎜ 선을 쓰면 약 2,230㎜로 0.0528㎡ 늘어난다. 설비 빗금까지 잰 2,445㎜는 지지되지 않는다.')]),
'84C':('A1-1209','구분 확인','한 발코니에서 언제 0으로 처리할까','계산 순서에 따라 1.2489㎡가 달라진다.',
 [(8940,-450,14940,5060,[(11050,1360),(10810,3180),(13400,3510)])],
 [('주방 옆의 깊은 부분','2,675 × 2,825㎜의 바닥에서 2.675 × 1.5㎡에 해당하는 면적을 빼면 3.544375㎡가 남는다.'),
 ('욕실과 드레스룸 위쪽','왼쪽은 깊이 1,040㎜, 오른쪽은 1,500㎜다. 두 곳을 합쳐 공제하면 −1.2489㎡가 된다. 현재는 이 값을 0으로 처리한다.'),
 ('원도에는 모두 발코니 2','두 방향의 공제 후 면적을 바로 더하면 2.295475㎡가 남는다. 승인 구분은 미확인이다. 욕실 쪽의 깊이를 1,130㎜로 읽어도 현재 방식의 후면 산입은 여전히 0㎡다.')]),
'99':('A1-1211','유지','길고 깊은 주방 발코니가 차지하는 면적','주방 깊이 2,160㎜가 원도와 맞는다.',
 [(4040,-330,15970,3650,[(7000,1000),(11460,2420),(14400,710)])],
 [('주방 쪽 8,715㎜','깊이 2,160㎜와 도면에서 읽은 약 2,162㎜가 가깝다. 이 부분만 8.715 × 0.660 = 5.7519㎡가 남는다.'),
 ('냉장고와 욕실 뒤쪽','아래쪽 빗금은 실내 경계에서 제외된다. 주방 발코니의 깊이는 그 공간을 지나서 재지 않았다.'),
 ('오른쪽 2,330㎜','깊이 1,530㎜로 0.0699㎡가 더해져 후면은 5.8218㎡다. 산입분이 커도 별도의 누락이나 이중 계산은 확인되지 않았다.')]),
'113':('A1-1213','내부선 확인','발코니를 모두 빼도 남는 차이','실내만으로 공고보다 0.4682㎡ 크다.',
 [(4780,1050,8000,4220,[(5840,2910)]),(10380,-400,15300,6000,[(12010,560),(12940,3990)])],
 [('팬트리 2 옆','설비 구획을 따라 경계가 들어간다. 팬트리 쪽 세로선은 x 약 6,645㎜다. 이 구획은 실내에 포함되지 않는다.'),
 ('발코니 안의 설비 공간','520 × 760㎜를 한 번 뺐다. 후면 0.1552㎡와 전면 0.4160㎡를 합친 산입분은 0.5712㎡다.'),
 ('냉장고와 욕실 2 사이','빗금은 내부선에서 빠져 있다. 실내 114.11895㎡만으로 공고 113.6508㎡를 넘는다. 공고와의 차이 전부를 발코니로 설명할 수 없다.')]),

'152':('A1-1215','작은 차이','후면 발코니가 현관 쪽으로 이어지는 끝','후면 끝의 축과 벽선 차이는 약 105㎜다.',
 [(5550,-340,10700,3990,[(7460,910),(9050,2080)]),(17840,-310,23680,3830,[(20100,2000)])],
 [('주방 옆 좁고 깊은 부분','폭 650㎜의 깊이를 3,060㎜로 계산한다. 211동과 기본형에서 가로 기준선은 약 3,065㎜다.'),
 ('현관 방향 끝선','현재 끝은 x 9,405㎜다. 기준선은 약 9,510㎜까지 이어지며 바깥 끝은 1,200㎜ 물러나 있다. 두 선을 모두 바꾸면 약 0.0495㎡ 늘어난다.'),
 ('반대편 발코니 5','외곽이 물러난 2,375㎜ 구간은 약 1,500㎜, 긴 구간은 2,080㎜로 구분했다. 첫 번째 구간까지 깊게 계산한 흔적은 없다.')]),
'171':('A1-1217 스캔 · 2026.04 변경 후','치수 확인','10,705㎜ 치수선과 벽이 끝나는 곳','후면 양쪽에 약 340㎜가 더 이어진다.',
 [(-490,-470,11580,3540,[(3530,1060),(10150,1010)]),(19550,-420,31570,3440,[(20940,860)])],
 [('왼쪽 발코니 4의 첫 단차','팬트리 2 옆의 깊이는 입력값 2,140㎜다. 스캔과 212동에서 약 2,160㎜의 선을 확인했다. 2,465㎜ 구간에서 0.0493㎡ 차이다.'),
 ('엘리베이터 홀 왼쪽 끝','10,705㎜는 상단 치수선이 가리키는 위치다. 벽선 x 11,045㎜를 쓰면 마지막 폭은 2,840 → 3,180㎜, 깊이는 1,940 → 1,950㎜다. 이 부분은 0.1814㎡ 늘어난다.'),
 ('엘리베이터 홀 오른쪽 끝','x 20,475㎜ 대신 20,135㎜에서 시작하면 340㎜ 늘지만 깊이 1,500㎜라 산입은 그대로다. 두 발코니 합계는 0.2307㎡ 늘어 공고와 차이가 더 커진다.')]),
'192':('A1-1221 · 214동 64쪽','치수 확인','발코니 5의 주방 쪽 단차','주방 기준선을 바꾸면 0.2361㎡ 늘어난다.',
 [(25450,-440,36760,4340,[(28000,1310),(29930,520),(34100,1300)])],
 [('왼쪽 4,235㎜','코드의 깊이는 2,090㎜다. 기본형의 옅은 기준선은 약 2,143㎜, 214동의 대응선은 2,140㎜다. 50㎜ 차이면 0.21175㎡가 달라진다.'),
 ('외곽에 붙은 설비 구획','520 × 780㎜인 0.4056㎡는 이미 한 번 뺐다. 이 면적을 다시 더해 공고 차이를 줄일 근거는 없다.'),
 ('오른쪽 두 구간','같은 기준선에서 약 1,760㎜를 읽었다. 오른쪽 끝은 860㎜ 물러나 깊이가 900㎜다. 두 구간을 합쳐 0.02435㎡ 늘어난다. 승인 중심선은 미확인이다.')]),
'197':('210동 22쪽 · 213동 53쪽 · 확장형','기본형 필요','침실 4 옆의 실외기실을 어디서 나눌까','192-P와 주방 계산이 같다. 침실 4 옆은 별도 추정이다.',
 [(25620,-500,36580,4320,[(28950,1650)]),(45960,1760,52120,8630,[(50500,3280),(50500,5940)])],
 [('주방은 192-P와 공통','210동과 213동에 같은 단차가 있다. 192-P와 같은 기준선을 쓰면 0.2361㎡ 늘어난다. 이때 침실 4 쪽은 그대로 뒀다.'),
 ('실외기실 3이 붙은 쪽','210동은 198㎡형(PH3), 213동은 197㎡형(PH3)으로 표기한다. 두 도면에서 측면 전체 길이는 5,415㎜다.'),
 ('침실 4의 측면','코드는 3,645㎜만 쓴다. 깊이 1,600㎜로 실외기실까지 모두 묶는 가정이면 1,770 × 100㎟만큼, 즉 0.1770㎡ 늘어난다. 기본형이 없어 두 값을 합쳐 보정하지 않았다.')])
}
def change(sections):
 return sum(w*(d-1500) for w,d in sections)/1e6
def scenario(k,face,new):
 f=v[k]['faces'][face]
 return round(max(0,change(new)-f['cutout'])-f['excess'],6)
ph= [(4235,2140),(1725,1760),(3145,900)]
deltas={
 '84B':scenario('84B',2,[(2110,2230),(3085,1925)]),
 '84C':round(sum(q['area']-1.5*q['length']-q['excess'] for q in v['84C']['faces'][1:]),6),
 '152':scenario('152',3,[(4335,1905),(2830,1385),(650,3065),(1695,1865)]),
 '171':scenario('171',3,[(2320,1500),(2465,2160),(3080,1500),(3180,1950)])+scenario('171',4,[(5890,1500),(5155,2160)]),
 '192':scenario('192',4,ph),'197':scenario('197',4,ph),
 'side':scenario('197',5,[(5415,1600)])}
assert deltas=={'84B':.05275,'84C':-1.2489,'152':.049525,'171':.2307,'192':.2361,'197':.2361,'side':.177},deltas
print(deltas)
# Dashed lines locate alternative reference strokes. They are not approved measurements.
traces={
'84B':[[(8445,5460),(8445,7570)]],
'84C':[[(9835,3805),(12475,3805),(12475,4175)]],
'152':[[(7165,3065),(9510,3065),(9510,1200)]],
'171':[[(2320,2160),(4785,2160)],[(7865,1950),(11045,1950),(11045,0)],[(20135,0),(20135,1500),(26025,1500)]],
'192':[[(26695,2140),(30930,2140),(30930,1760),(35800,1760)]],
'197':[[(26695,2140),(30930,2140),(30930,1760),(35800,1760)],[(49700,2510),(49700,7925)],[(49700,4230),(51300,4230)]]}
def figure(k):
 grids=data[k][4];codes=[]
 if k=='63':grids=[(3690,-420,13530,3420,[(4840,1180),(8100,775),(12000,1710)])]
 if k=='84A':grids=[(3660,-360,14760,3410,[(5240,1840),(6410,1405),(12880,810)])]
 i=0
 for l,t,r,b,marks in grids:
    height= 80 if k=="84B" else 88 if len(v[k]['faces'])<=4 else 79 if len(v[k]['faces'])==5 else 72
    pw=(152-(len(grids)-1)*1.8)/len(grids)
    ph=height
    if k=='171':
        pw=152
        ph=(height-1.8)/2
        t,b=-220,2740
    target=pw/ph
    if (r-l)/(b-t)<target:
        # Register the image and overlay to the same zoom window.
        a=(r+l)/2
        if k=='84C':a-=950
        if k=='84B':a-=240
        l,r=a-(b-t)*target/2,a+(b-t)*target/2
    else:
        a=(b+t)/2
        if k!='171':a+=((r-l)/target-(b-t))*.32
        t,b=a-(r-l)/target/2,a+(r-l)/target/2
    ww=1550 if pw>100 else 920
    scale=(r-l)/(pw*3.74)
    xml=render(k,l,t,r,b,ww,stroke=scale*1.3).split('</svg>')[0]
    for points in traces.get(k,[]):
        s=' '.join(f'{a},{z}' for a,z in points)
        xml+=f'<polyline points="{s}" stroke="#00523c" stroke-width="{scale*2.6}" stroke-dasharray="{scale*6} {scale*3}" fill="none"/>'
    for a,z in marks:
        i+=1
        xml+=f'<circle cx="{a}" cy="{z}" r="{scale*9.5}" fill="#0e3547" stroke="white" stroke-width="{scale*1.55}"/><text x="{a}" y="{z+4.2*scale}" text-anchor="middle" style="font:700 {12*scale}px Arial" fill="white">{i}</text>'
    codes.append('<div class="pic">'+xml+'</svg></div>')
 return '<figure>'+''.join(codes)+'</figure>'

css="""<!doctype html><html lang="ko"><head><meta charset="utf-8">
<title>운정 아이파크 포레스트 | 11개 타입 전용면적 산출 재검토</title>
<style>
@page{size:A4 landscape;margin:0}
* {box-sizing:border-box;print-color-adjust:exact;-webkit-print-color-adjust:exact}
body{margin:0;color:#173343;font:10pt/1.5 'Segoe UI','Malgun Gothic',sans-serif;word-break:keep-all;font-variant-numeric:tabular-nums}
h1,h2,h3,p,figure{margin:0}b,h1,h2,h3,th,strong{font-weight:700}
section{position:relative;width:296mm;height:209mm;padding:10mm 12mm;break-after:page}
section:last-child{break-after:auto}
header,footer,.legend,.row,.numbers{display:flex;align-items:center;justify-content:space-between}
header{padding-bottom:3mm;border-bottom:.55mm solid #173343}
small{display:block;font-weight:600;color:#466371;font-size:8.3pt}
header small{color:#006d65;font-size:9pt;margin-bottom:1mm;letter-spacing:.2pt}
h1{font-size:20pt;line-height:1.3;letter-spacing:-.85pt}
h1 em{color:#007363;font-style:normal;padding-right:4mm}
h2{font-size:12pt;line-height:1.36;margin-bottom:1.5mm}
.meta{text-align:right;color:#506a77;font-size:8.5pt}.meta b{display:block;font-size:13pt;color:#116b60;letter-spacing:-.4pt}
footer{position:absolute;left:12mm;right:12mm;bottom:6.5mm;border-top:1px solid #d6dedf;padding-top:1.9mm;font-size:8pt;color:#526976}
footer b{color:#173343}
a {color:#006d65;text-decoration:underline;text-underline-offset:1.6pt}
table{border-collapse:collapse;text-align:right;width:100%;font-size:9pt;line-height:1.24}
th,td{padding:1.22mm 2.3mm;white-space:nowrap;border-bottom:1px solid #d4e0e3}
th{color:white;background:#1e4153;font-size:8.5pt}
tbody tr:nth-child(even){background:#f3f7f7}
th:first-child,td:first-child{text-align:left;font-weight:700}
td:last-child{font-weight:bold;color:#006d65}
.left{text-align:left}
.overview .numbers{margin:3.5mm 0 3.3mm;padding:2.3mm 3.5mm;background:#edf5f3}
.numbers strong{font-size:15pt;color:#116b60;padding-right:2mm}
.overview table{font-size:9.1pt}
.overview td,.overview th{padding:1.93mm 1.9mm}
.overview td:nth-last-child(2){color:#24556a;font-size:8.55pt;text-align:left}
.overview td:nth-child(5){font-weight:bold;color:#006d65}
.boxes{display:grid;grid-template-columns:1fr 1fr;gap:8mm;margin-top:4.5mm}
.boxes p{font-size:9.15pt;line-height:1.56}
.boxes h2{font-size:11.4pt;color:#0b5261;margin-bottom:.8mm}
.btm{background:#f7f2e9;border-left:3px solid #b16f1a;padding:2.3mm 3mm;color:#513d29;font-size:9pt;margin-top:4mm}
.top{display:grid;grid-template-columns:152mm 1fr;gap:6mm;margin-top:4mm}
figure{display:flex;align-items:stretch;gap:1.8mm;height:72mm}
.pic{flex:1;min-width:0;background:#fafbf9;border:1px solid #d6dedf;display:flex;justify-content:center;align-items:center}
.pic svg{width:100%;height:100%;display:block;overflow:hidden}
.legend{justify-content:flex-start;gap:4mm;font-size:7.8pt;padding:1.6mm 0 0;color:#4b5d68}
.legend span:before{content:'';display:inline-block;width:3mm;height:2mm;margin-right:1mm;vertical-align:middle;border:1.5px solid #03709e;background:#e5f3f7}
.legend .o:before{border-color:#e45316;background:#fceddf}
.legend .m:before{border-color:#a12077;background:#f6dce6}
.legend .g:before{height:0;background:none;border:0;width:4mm;border-bottom:2.2px dashed #00523c}
.notes{display:flex;flex-direction:column;justify-content:space-evenly;gap:1.8mm}
.note{position:relative;padding-left:7mm}
.note i {position:absolute;display:flex;justify-content:center;align-items:center;left:0;top:.25mm;width:5.1mm;height:5.1mm;background:#0e3547;color:#fff;border-radius:50%;font:700 9pt Arial}
.note h3{font-size:10.3pt;letter-spacing:-.3pt}
.note p{margin-top:.55mm;font-size:9pt;line-height:1.52;color:#314a59;letter-spacing:-.15pt}
.row{margin-top:3.5mm;margin-bottom:1.8mm}
.row b {font-size:10.6pt}
.faces td,.faces th{font-size:8.6pt;padding:1.04mm 1.9mm}
.faces th:nth-child(2),.faces td:nth-child(2){text-align:left}
.values{position:absolute;left:12mm;right:12mm;bottom:16mm;background:#edf5f3;display:flex;justify-content:space-between;padding:2.2mm 4mm;align-items:center;font-size:8.5pt}
.values b{font-size:12pt;margin-left:1.5mm}
.values span:nth-child(3){color:#006d65}
.calcs td,.calcs th{padding:2.25mm 2mm;font-size:9pt}
.calcs td:nth-child(2),.calcs th:nth-child(2){text-align:left}
.calcs td:nth-child(4){font-weight:700;color:#006d65}
.explain{display:grid;grid-template-columns:1fr 1fr;gap:4mm;margin-top:4.5mm}
.explain article{background:#eef5f4;padding:3.5mm 4mm}
.explain h2 {font-size:11pt;color:#006d65}
.explain p{font-size:9pt;line-height:1.55}
.intro{margin:3mm 0 3.5mm;font-size:9.5pt}
.refs{font-size:8.1pt;line-height:1.6;color:#4b6270;margin-top:3mm}

.f2 figure,.f3 figure,.f4 figure{height:88mm}
.f5 figure{height:79mm}
.k84B.f4 figure{height:80mm}
.k84B.f4 .faces td{padding:1.3mm 1.9mm}
.k171 figure{flex-direction:column}
.pic {min-height:0}
.f2 .faces td,.f3 .faces td,.f4 .faces td{font-size:9pt;padding:1.85mm 1.9mm}
.f5 .faces td{font-size:8.85pt;padding:1.48mm 1.9mm}
.profile.f2 .note p,.profile.f3 .note p,.profile.f4 .note p{font-size:9.55pt}
.profile.f2 .note h3,.profile.f3 .note h3,.profile.f4 .note h3{font-size:10.7pt}
.overview th:nth-last-child(2){text-align:left}
.calcs .explain article{padding:4mm}
.calcs .explain p,.calcs .boxes p{font-size:9.4pt}
.calcs .refs{margin-top:4mm;font-size:8.6pt}
.remark{margin-top:3mm;padding:1.7mm 3mm;font-size:9pt;color:#0c4f5d;border-left:2px solid #007363;background:#f3f7f7}
.remark b{margin-right:3mm}
</style></head><body>"""
def foot(n,label):
 return f'<footer><span>{label}</span><b>운정 아이파크 포레스트　 /　 {n:02d}　·　13</b></footer>'
def heading(title,right,sub='2026. 12. 24　 /　 도면 검토'):
 return f'<header><div><small>{sub}</small><h1>{title}</h1></div><div class="meta">{right}</div></header>'
def table(th,body,cls=''):
 return f'<table class="{cls}"><thead><tr>'+''.join('<th>'+x+'</th>' for x in th)+'</tr></thead><tbody>'+body+'</tbody></table>'
def summary():
 rows=''
 for n,k in enumerate(FLOORS,3):
    a=v[k]; src,state,title,short,*_=data[k]
    rows+=f'<tr><td>{ids[k]}</td>'+''.join(f'<td>{num(a[t],t=="delta")}</td>' for t in ['official','inner','excess','total','delta'])+f'<td>{short}</td><td>{n}</td></tr>'
 tbl=table(['타입','공고','실내 경계 안','발코니 산입','현재 추정','추정 − 공고','주요 확인 사항','쪽'],rows)
 return '<section class="overview">'+heading('11개 타입 전용면적 산출 재검토','<b>운정 아이파크 포레스트</b>면적 단위 ㎡　·　표시 직전에 반올림')+"""
 <div class="numbers"><div><strong>11개</strong>주택형</div><div><strong>42개</strong>계산 묶음</div><div><strong>76개</strong>발코니 구간</div><div><strong>33곳</strong>도면 선 대조</div><div><strong>0건</strong>재구성한 바닥의 중복</div></div>"""+tbl+"""
 <div class="boxes"><article><h2>171-P와 192-P·197-P는 벽선부터 확인</h2><p>후면 발코니에서 도면의 기준선과 코드의 경계가 다르다. 그 선을 따라 다시 계산하면 세 타입 모두 면적이 늘어난다. 171-P만 공고와의 차이가 더 커진다.</p></article>
 <article><h2>84C는 계산 구분, 113은 실내 경계가 중요</h2><p>84C는 꺾인 발코니를 어디까지 한 묶음으로 보는지가 가장 큰 변수다. 113은 발코니를 전부 빼도 공고보다 크므로 발코니 치수만 바꿔서는 차이를 설명할 수 없다.</p></article></div>
 <div class="btm">표에는 앱의 현재 추정치를 실었다. 2쪽은 특정 가정만 바꾼 비교값이다. 승인된 세대별 면적산출표를 확보하지 못해 추정값을 일괄 수정하지 않았다.</div>"""+foot(1,'2025.10.29 입주자모집 정정공고 7쪽 및 60쪽　·　기본형 10종과 197-P 확장형 대조')+'</section>'

def comparisons():
 rows=''
 for j,desc in [('171','발코니 4·5의 끝선과 깊이를 212동 기준선에 맞춤'),('192','주방 깊이 2,090 / 1,755 / 895 → 2,140 / 1,760 / 900'),('197','주방만 192-P와 같은 방법으로 변경'),('152','발코니 4의 오른쪽 끝과 안쪽 선을 변경'),('84B','주방 위쪽 깊이만 2,205 → 2,230'),('84C','두 방향의 공제 후 수치를 합친 뒤 음수만 0으로 처리'),('side','침실 4 옆 길이를 실외기실 포함 5,415로 가정')]:
    k=j if j!='side' else '197';f=v[k]
    d=deltas[j]
    rows+=f'<tr><td>{ids[k]}</td><td>{desc}</td><td>{num(f["total"])}</td><td>{num(d,True)}</td><td>{num(f["total"]+d)}</td><td>{num(f["delta"]+d,True)}</td></tr>'
 return '<section class="calcs">'+heading('같은 도면에서 기준을 바꾸면 얼마나 달라질까','<b>가정별 계산</b>길이 ㎜　·　면적 ㎡')+"""
 <p class="intro">각 행은 현재 계산에서 해당 조건만 바꾼 값이다. 위의 다섯 행은 선의 위치를, 아래 두 행은 발코니 구분을 바꿔 본 것이다. 두 개의 197-P 행은 각각 독립적이다.</p>"""+table(['타입','바꿔 본 조건','현재 추정','변화량','가정 적용 시','적용 시 − 공고'],rows)+"""
 <div class="explain">
 <article><h2>84C　/　0으로 처리하는 순서가 달라진다</h2>
 <p>측면은 공제 후 3.544375㎡가 남는다. 후면은 공제 한도가 바닥보다 1.2489㎡ 크다. 현재는 후면만 0으로 처리한다. 두 값을 먼저 합치면 2.295475㎡가 남는다. 두 방향의 길이를 더한 값은 영향 비교용이다. 법령상 공제 기준은 가장 긴 외벽에 접한 길이다.</p></article>
 <article><h2>171-P　/　같은 340㎜인데 효과가 다르다</h2>
 <p>왼쪽은 2.465 × 0.020 + (3.180 × 0.450 − 2.840 × 0.440) = 0.2307㎡다. 오른쪽은 폭이 늘어도 깊이가 1.5m다. 바닥 면적과 공제 면적이 각각 0.51㎡씩 늘어 산입분은 그대로다.</p></article></div>
 <div class="boxes"><article><h2>계산 검증</h2><p>도면에 맞춰 폭과 깊이를 직사각형으로 복원했다. 실내선과 설비 경계를 함께 잘라 각 칸을 한 번씩 세었다. 11개 합계가 코드와 일치했다. 구간을 놓은 시작점과 방향은 검토자가 재구성했다.</p></article><article><h2>도면 판독의 한계</h2><p>옅은 기준선이나 동별 확장형의 선이 승인 산출에 쓰인 외벽 중심선과 같다는 보장은 없다. 각 타입의 공제 구분과 설비 통로의 공용 여부는 승인 산출표에서 확인해야 한다.</p></article></div>
 <div class="refs">실내 경계는 <a href="https://law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&amp;lsJoLnkSeq=1034225661">주택법 시행규칙 제2조제2호</a>, 발코니 공제는 <a href="https://www.law.go.kr/lsLawLinkInfo.do?chrClsCd=010202&amp;lsJoLnkSeq=900387485">건축법 시행령 제119조제1항제3호 나목</a>을 참고했다. 정정공고 60쪽은 법정 발코니 초과면적 일부가 전용면적에 포함된다고 설명한다.</div>"""+foot(2,'평면도 재구성 결과　·　단지의 승인 면적이나 시공 결과를 판정하는 자료로 사용할 수 없다.')+'</section>'
def profile(n,k):
 a=v[k];src,state,title,short,figs,notes=data[k]
 content=heading('<em>'+ids[k]+'</em> '+title,'<b>'+state+'</b>'+src,'운정 아이파크 포레스트　 /　 '+ ('기본형 추정 경계를 확장형에 표시' if k=='197' else '기본형 원도 확대'))
 txt=''.join(f'<article class="note">{tag(i)}<h3>{sub}</h3><p>{s}</p></article>' for i,(sub,s) in enumerate(notes,1))
 leg='<span>실내 내부선</span><span class="o">공제 전 발코니</span>'
 if a['cutoutRings']:leg+='<span class="m">설비 제외</span>'
 if k=='84B':leg+='<span class="m">벽 없는 모서리</span>'
 if k in traces:leg+='<span class="g">대조한 기준선</span>'
 content+='<div class="top"><div>'+figure(k)+'<div class="legend">'+leg+'</div></div><div class="notes">'+txt+'</div></div>'
 content+='<div class="row"><b>현재 계산에 사용한 구간</b><small>폭 × 깊이 ㎜　 /　 접한 길이 m　 /　 면적 ㎡</small></div>'
 rows=''
 for f in a['faces']:
    name=f['name']
    if k=='113' and name=='측면':name='측면 (발코니 3)'
    rows+=f'<tr><td>{name}</td><td>{seq(f["sections"])}</td><td>{num(f["gross"])}</td><td>{num(f["cutout"]) if f["cutout"] else "–"}</td><td>{f["length"]:.3f}</td><td>{num(f["excess"])}</td></tr>'
 content+=table(['공제 묶음','바닥 구간','바닥 면적','설비 제외','접한 길이','산입 면적'],rows,'faces')
 checks={
   '63':'2.325 × (2.040 − 1.500) + 2.785 × (1.600 − 1.500) = 1.5340㎡. 주방 쪽에서 남는 면적이다.',
   '74':'후면은 12.95495 − 0.5810 − 7.740 × 1.5 = 0.76395㎡다. 이 설비 구획을 한 번 더 빼면 면적이 0.5810㎡ 작아진다.',
   '84A':'290㎜ 구간의 깊이만 430㎜ 바꾸었을 때의 차이는 0.290 × 0.430 = 0.1247㎡다. 현재 치수를 유지했다.',
   '84B':'거실 측면은 4.845 × 1.430 − 3.345 × 1.5 = 1.91085㎡다. 모서리 1.5m는 공제 길이에서 제외한다.',
   '84C':'현재는 3.544375 + 0 = 3.544375㎡다. 두 방향을 합친 후 계산하면 3.544375 − 1.2489 = 2.295475㎡다.',
   '99':'깊은 구간이 길다. 가령 8,715㎜ 구간의 깊이를 10㎜ 잘못 읽으면 산입분이 약 0.0872㎡ 달라진다.',
   '113':'114.11895 − 113.6508 = 0.46815㎡다. 이 차이에 발코니 0.5712㎡를 더하면 현재 차이 1.03935㎡가 된다.',
   '152':'왼쪽 발코니의 끝선과 깊이를 함께 옮겨 보면 0.650 × 0.005 + 1.695 × 0.365 − 1.590 × 0.360 = 0.049525㎡다.',
   '171':'양쪽 발코니의 면적 증가분에서 공제액의 증가분을 빼면 0.0493 + 0.1814 + 0 = 0.2307㎡가 남는다.'}
 if k in checks:content+='<div class="remark"><b>계산 확인</b>'+checks[k]+'</div>'
 content+='<div class="values">' +''.join(f'<span>{cap}<b>{num(a[field],field=="delta")}</b></span>' for cap,field in [('내부선','inner'),('발코니 산입','excess'),('현재 추정','total'),('공고','official'),('차이','delta')])+'</div>'
 content+=foot(n,'원도와 계산 구간을 겹친 검토용 확대도　·　산입 면적은 각 묶음에서 설비와 1.5m 공제분을 뺀 뒤 0 이상으로 계산했다.')
 return f'<section class="profile f{len(a["faces"])} k{k}">'+content+'</section>'
pages=[summary(),comparisons()]+[profile(i,k) for i,k in enumerate(FLOORS,3)]
html=css+''.join(pages)+'</body></html>'
for a,b in [('상단 치수선이 가리키는 위치다','상단 치수선이 가리키는 위치다'),('1,770 × 100㎟만큼, 즉 0.1770㎡','1.770 × 0.100 = 0.1770㎡'),('실내 내부선','실내 경계'),('2.675 × 1.5㎡에 해당하는 면적','2.675m × 1.5m'),('21동','21동'),('검토자가 재구성했다','원도에 맞춰 추정했다')]:
 html=html.replace(a,b)
(A/'review.html').write_text(html,encoding='utf8')
with sync_playwright() as pw:
 b=pw.chromium.launch();p=b.new_page()
 p.goto((A/'review.html').resolve().as_uri())
 p.emulate_media(media='print');p.evaluate('document.fonts.ready')
 gaps=p.evaluate("""()=>Array.from(document.querySelectorAll('section')).map(s=>{const f=s.querySelector('.values')||s.querySelector('footer'),table=s.querySelector('.remark')||s.querySelector('.faces')||s.querySelector('.btm')||s.querySelector('.refs');return [Math.round(f.getBoundingClientRect().top-table.getBoundingClientRect().bottom),Math.round(s.scrollWidth-s.clientWidth),Math.round(s.scrollHeight-s.clientHeight)]})""")
 print('gaps',gaps)
 out=p.pdf(prefer_css_page_size=True,print_background=True)
 b.close()
doc=m.open(stream=out,filetype='pdf')
print('pages',len(doc),'size',len(out))
assert len(doc)==13 and all(gap>4 and x==0 and y==0 for gap,x,y in gaps)
for i,k in enumerate(FLOORS,2):
 s=doc[i].get_text()
 for field in ['inner','excess','total','official','delta']:
    assert num(v[k][field]) in s and num(v[k][field]) in doc[0].get_text(),(k,field,s[:90])
 for f in v[k]['faces']:assert num(f['excess']) in s
assert len(doc[1].get_links())==2
doc.set_toc([[1,'전체 비교',1],[1,'가정별 변화량',2]]+[[1,ids[k]+'  '+data[k][2],i] for i,k in enumerate(FLOORS,3)])
doc.set_metadata({'title':'운정 아이파크 포레스트 | 11개 타입 전용면적 산출 재검토','subject':'2026.12.24 기본형 경계와 발코니 구간 검증'})
doc.save(str(OUT),garbage=3,deflate=True)

