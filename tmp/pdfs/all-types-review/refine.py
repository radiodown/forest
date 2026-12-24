from pathlib import Path
P=Path('tmp/pdfs/all-types-review/report.py')
s=P.read_text(encoding="utf-8-sig")
s=s.replace("    ww=1540 if len(grids)==1 else 920\n    scale=max((r-l)/(560/len(grids)),(b-t)/252)",'''    height= 88 if len(v[k]['faces'])<=4 else 79 if len(v[k]['faces'])==5 else 72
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
        if k=='84C':a-=1220
        if k=='84B':a-=500
        l,r=a-(b-t)*target/2,a+(b-t)*target/2
    else:
        a=(b+t)/2
        if k!='171':a+=((r-l)/target-(b-t))*.32
        t,b=a-(r-l)/target/2,a+(r-l)/target/2
    ww=1550 if pw>100 else 920
    scale=(r-l)/(pw*3.74)''')
s=s.replace(" grids=data[k][4];codes=[]",''' grids=data[k][4];codes=[]
 if k=='63':grids=[(3690,-420,13530,3420,[(4840,1180),(8100,775),(12000,1710)])]
 if k=='84A':grids=[(3660,-360,14760,3410,[(5240,1840),(6410,1405),(12880,810)])]''')
s=s.replace("scale*10","scale*9.5")
s=s.replace("class=\"profile\">", "class=\"profile\">")
s=s.replace("return '<section class=\"profile\">'+content+","return f'<section class=\"profile f{len(a[\"faces\"])} k{k}\">'+content+")
s=s.replace('''</style></head><body>''','''
.f2 figure,.f3 figure,.f4 figure{height:88mm}
.f5 figure{height:79mm}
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
</style></head><body>''')
s=s.replace(" content+='<div class=\"values\">'",''' checks={
   '63':'2.325 × (2.040 − 1.500) + 2.785 × (1.600 − 1.500) = 1.5340㎡. 주방 쪽에서 남는 면적이다.',
   '74':'후면은 12.95505 − 0.5810 − 7.740 × 1.5 = 0.76405㎡다. 이 설비 구획을 한 번 더 빼면 면적이 0.5810㎡ 작아진다.',
   '84A':'290㎜ 구간의 깊이만 430㎜ 바꾸었을 때의 차이는 0.290 × 0.430 = 0.1247㎡다. 현재 치수를 유지했다.',
   '84B':'거실 측면은 4.845 × 1.430 − 3.345 × 1.5 = 1.91085㎡다. 모서리 1.5m는 공제 길이에서 제외한다.',
   '84C':'현재는 3.544375 + 0 = 3.544375㎡다. 두 방향을 합친 후 계산하면 3.544375 − 1.2489 = 2.295475㎡다.',
   '99':'깊은 구간이 길다. 가령 8,715㎜ 구간의 깊이를 10㎜ 잘못 읽으면 산입분이 약 0.0872㎡ 달라진다.',
   '113':'114.11895 − 113.6508 = 0.46815㎡다. 이 차이에 발코니 0.5712㎡를 더하면 현재 차이 1.03935㎡가 된다.',
   '152':'왼쪽 발코니의 끝선과 깊이를 함께 옮겨 보면 0.650 × 0.005 + 1.695 × 0.365 − 1.590 × 0.360 = 0.049525㎡다.',
   '171':'양쪽 발코니의 면적 증가분에서 공제액의 증가분을 빼면 0.0493 + 0.1814 + 0 = 0.2307㎡가 남는다.'}
 if k in checks:content+='<div class="remark"><b>계산 확인</b>'+checks[k]+'</div>'
 content+='<div class="values">' ''')
s=s.replace("12.95505 − 0.5810 − 7.740 × 1.5 = 0.76405","12.95495 − 0.5810 − 7.740 × 1.5 = 0.76395")
s=s.replace("바닥에 한 번 들어간다","바닥에 한 번만 들어간다")
s=s.replace('171-P는 공고와 차이가 커지고 192-P·197-P는 차이가 줄어든다. 모두 같은 방향으로 면적이 늘어난다.', '세 타입 모두 면적이 늘어난다. 171-P만 공고와의 차이가 더 커진다.')
s=s.replace('이 선이 승인 중심선인지는 미확인이다.','승인 중심선은 미확인이다.')
s=s.replace('주방의 두 깊이를','주방의 기준선을')
s=s.replace('주방을 공유한다. 침실 4 옆은 별도 추정이다.','192-P와 주방 계산이 같다. 침실 4 옆은 별도 추정이다.')
s=s.replace('공제를 언제 끝낼까','언제 0으로 처리할까')
s=s.replace('설비 빗금까지 잰','설비 빗금까지 잰')
s=s.replace('입력 치수와 공제 구간','운정 아이파크 포레스트')
s=s.replace('위층 치수 축의 위치다','상단 치수선이 가리키는 위치다')
s=s.replace('code','code')
P.write_text(s,encoding='utf8')

