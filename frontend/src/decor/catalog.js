// What can be placed, with the sizes that the makers publish: [width, depth,
// height] in mm. IKEA Korea: product pages and dimension drawings, read on
// `checked`. Artemide, Wharfedale, KEF and LEAK: data sheets of the current
// versions. LG and Samsung: Korean product and support pages, to the next mm. The shapes are in builds.js and decor.test.js compares them with
// these sizes.
//
// look: a colour that is sold, with its own article number and price in won.
// `chip` is its colour in the list. `page` is the end of the address.
// back: stands with its back to a wall. top: height for a table lamp.
// bedside: try the free sides at the head of a bed first.
// table: stands on something else if it can. flat: lies on the floor, others stand on it.
// tuck: goes under a table, apart from this much of its back.
// parts: the boxes [x, z, width, depth] that a sofa with a chaise covers.
// foot: a lamp only takes this circle of the floor. beams: how many lights
// it has, 1 unless noted. about: what a buyer has to know about the size.
// hung: on the wall, this high above the floor. screen: a television, which
// stands on a bench in front of the sofa. onto: also fits on this product.
// ahead: free space in front that its door needs. place: the plan has one
// for it. rooms: where it usually stands, if not like others of its group.
// family: one product in the list, whose members differ in their `cells` and,
// if there is a choice, in the `way` they stand. See families below.
export const checked = '2026-12-27'
export const groups = [
  ['sofa','소파'],['chair','의자'],['table','테이블'],['storage','수납'],['bed','침실'],['desk','서재'],['rug','러그'],['lamp','조명'],['audio','스피커·앰프'],['appliance','가전'],
]

const white=['#e9e8e4','matte'], blackBrown=['#2a211d','timber'], black=['#1f1f20','matte'], aluminium=['#b3b6b9','satin']
const oakEffect=['#bfa582','timber'], walnutEffect=['#604636','timber'], anthracite=['#3a3b3d','matte']
const nickel=['#b9b4ab','satin'], kallaxOak=['#cebca5','timber'], bamboo=['#c9955f','timber']
const birch=['#d3c2a6','timber'], ash=['#d2bda1','timber'], blackAsh=['#26221f','timber']
const cloth=(main,seam)=>({fabric:[main,'fabric'],seam:[seam,'fabric']})
const nordvalla=cloth('#4c4e52','#3b3d41'), tibblebyYellow=cloth('#b2935a','#957845')
const ribbed=main=>({fabric:[main,'cord']}), plain=main=>({fabric:[main,'fabric']})
const hide=(main,seam)=>({fabric:[main,'leather'],seam:[seam,'leather']})
const look=(name,article,price,page,chip,paint)=>({name,article,price,page,chip,paint})
const ikea=(group,name,size,looks,more)=>({maker:'IKEA',group,name,size,looks,...more})
const artemide=(name,article,size,reach,paints)=>({maker:'Artemide',group:'lamp',name,size,reach,lamp:true,
  looks:Object.fromEntries(Object.entries(paints).map(([id,[label,chip,paint]])=>[id,look(label,article,null,null,chip,paint)]))})
const audio=(maker,name,article,size,paints,more)=>({maker,group:'audio',name,size,...more,
  looks:Object.fromEntries(Object.entries(paints).map(([id,[label,chip,paint]])=>[id,look(label,article,null,null,chip,paint)]))})
// The first look shows the drivers behind the grille.
const wharfedale=(name,article,size,wood,more)=>audio('Wharfedale',name,article,size,
  {open:['월넛, 그릴 뺀 모습',wood[0],{wood}],covered:['월넛, 그릴 끼운 모습','#1d1d20',{wood,covered:true}]},more)
const kef=(name,size,more)=>audio('KEF',name,'LS50 Meta',size,
  {black:['카본 블랙','#1f2022',{body:['#1f2022','matte'],cone:['#c07c55','satin']}]},more)
const appliance=(maker,name,size,looks,more)=>({maker,group:'appliance',name,size,looks,...more})
// One size of a television, on its foot and on the wall. The middle of a hung
// one is 1050 above the floor, as high as the eyes of somebody who sits, or
// higher if there would be no space for a bench.
const screen=(maker,name,family,id,size,looks,[w,d,h],[deep,high],more)=>Object.fromEntries([['스탠드',[w,deep,high]],['벽걸이',[w,d,h]]].map(([way,own])=>
  [id+(way==='벽걸이' ? 'Wall' : ''),appliance(maker,`${name} ${size}형 ${way}`,own,looks,{family,cells:String(size),way,screen:true,back:true,...more,
    ...(way==='벽걸이' ? {hung:Math.max(600,Math.round(1050-h/2))} : {table:true})})]))
const oled=(size,article,flat,stood)=>screen('LG','올레드 evo C6 TV','oled','oled'+size,size,
  {black:look('블랙',article,null,null,'#17181a',{})},flat,stood)
const frame=(size,article,flat,stood)=>screen('삼성','더 프레임 TV','frame','frame'+size,size,{
  black:look('블랙 베젤',article,null,null,'#202123',{bezel:['#202123','matte']}),
  white:look('화이트 베젤(별매)',article,null,null,'#e6e5e1',{bezel:['#e6e5e1','matte']}),
},flat,stood)
const cota=['#e4e4e1','matte']
const oneDoor=(kind,article)=>appliance('삼성',`비스포크 AI 키친핏 1도어 ${kind}`,[595,688,1853],{
  white:look('코타 화이트',article,null,null,'#e4e4e1',{front:cota}),
},{family:'oneDoor',cells:kind,way:null,back:true,ahead:700,place:'fridge'})
const satin=['#cfc5bc','matte']
const tromCase=['#1c1d20','matte'], tromDark=['#26282a','satin'], tromRim=['#c6cacd','satin'], tromSilver=['#d6d1c8','satin'], tromSteel=['#46454b','matte']
// The Bespoke AI machines that share one design. Model names by colour.
const bespoke=(names)=>Object.fromEntries(Object.entries({
  greige:['그레이지','#e4e3de',['#e2e1dc','matte']],
  white:['화이트','#ecedee',['#ebeced','matte']],
  silver:['실버스틸','#b9babd',['#d2d4d6','satin']],
  steel:['다크스틸','#56575a',['#6e7074','satin']],
  black:['블랙캐비어','#2b2c2e',['#2b2c2e','matte']],
}).filter(([id])=>names[id]).map(([id,[label,chip,body]])=>[id,look(label,names[id],null,null,chip,{body})]))
const billy=(w,h,looks)=>ikea('storage',`BILLY 책장 ${w}×${h}`,[w*10,280,h*10],looks,{back:true,...(h<150 ? {top:h*10} : {})})
const trolley=(name,article,page,chip,wheel='#222223')=>look(name,article,42900,
  'raskog-trolley-'+page+'-'+article.replaceAll('.',''),chip,{metal:[chip,'matte'],wheel:[wheel,'rubber']})
const kallaxPaints={
  white:['화이트','white','#e9e8e4',{board:white}],
  blackBrown:['블랙브라운','black-brown','#352f2d',{board:['#352f2d','timber']}],
  oak:['화이트스테인 참나무 무늬','white-stained-oak-effect','#dccfbe',{board:kallaxOak}],
  grey:['그레이/나무 무늬','grey-wood-effect','#747676',{board:['#707171','matte'],edge:['#ccae8d','timber']}],
  brownRed:['브라운레드, 칸 크기 다름','brown-red','#7d3a45',{board:['#763640','matte'],uneven:true}],
}
// Upright, and on its side as well if that is a difference.
function kallax(columns,rows,[w,h],price,articles) {
  const cells=columns+'×'+rows
  const looks=Object.fromEntries(Object.entries(articles).map(([id,[article,own=price]])=>{
    const [name,page,chip,paint]=kallaxPaints[id]
    return [id,look(name,article,own,`kallax-shelving-unit-${page}-${article.replaceAll('.','')}`,chip,paint)]
  }))
  const one=(way,w,h)=>ikea('storage',`KALLAX 선반유닛 ${cells}칸${way ? ' '+way : ''}`,[w,390,h],looks,
    {family:'kallax',cells,way,back:true,top:h})
  return columns===rows ? {['kallax'+columns+rows]:one(null,w,h)}
    : {['kallax'+columns+rows]:one('세로',w,h),['kallax'+rows+columns]:one('가로',h,w)}
}
const jaettebo=(name,article,price,page,chip,paint)=>look(name,article,price,'jaettebo-2-5-seat-mod-sofa-w-chaise-longue-left-'+page,chip,paint)
const rug=(name,size,article,price,page)=>ikea('rug','STOENSE 단모 러그 '+name,size,
  {offWhite:look('오프화이트',article,price,'stoense-rug-low-pile-off-white-'+page,'#d9cbb8',{pile:['#cbc2b5','pile']})},{flat:true})
const tolomeo={
  aluminium:['알루미늄','#c4c7ca',{metal:['#cfd2d4','polished'],body:aluminium,shade:['#abaeb1','satin']}],
  black:['블랙','#1f1f20',{metal:['#d3d5d6','polished'],body:black,shade:black}],
}
const tizio={black:['블랙','#232324',{body:['#232324','matte'],accent:['#a3261f','matte']}]}

export const catalog = {
  kivik:ikea('sofa','KIVIK 3인용 소파',[2280,950,830],{
    beige:look('티블레뷔 베이지/그레이','594.405.92',649000,'kivik-3-seat-sofa-tibbleby-beige-grey-s59440592','#a69c8f',cloth('#a69c8f','#877d70')),
    anthracite:look('트레순드 앤트러싸이트','694.828.31',749000,'kivik-3-seat-sofa-tresund-anthracite-s69482831','#3b3c3f',cloth('#3a3b3e','#2b2c2f')),
    blue:look('군나레드 블루','694.848.73',699000,'kivik-3-seat-sofa-gunnared-blue-s69484873','#566878',cloth('#556676','#45545f')),
    leather:look('그란/봄스타드 블랙','805.195.26',1290000,'kivik-3-seat-sofa-grann-bomstad-black-80519526','#211f1e',hide('#211f1e','#141313')),
  },{back:true}),
  kivik2:ikea('sofa','KIVIK 2인용 소파',[1900,950,830],{
    beige:look('티블레뷔 베이지/그레이','194.405.94',539000,'kivik-2-seat-sofa-tibbleby-beige-grey-s19440594','#a69c8f',cloth('#a69c8f','#877d70')),
  },{back:true}),
  ektorp:ikea('sofa','EKTORP 3인용 소파',[2180,880,880],{
    beige:look('킬란다 라이트베이지','495.090.11',599000,'ektorp-3-seat-sofa-kilanda-light-beige-s49509011','#c9bfa9',cloth('#c0b8a8','#a39b8b')),
    grey:look('하케보 다크그레이','195.089.99',579000,'ektorp-3-seat-sofa-hakebo-dark-grey-s19508999','#55565a',cloth('#535458','#3f4044')),
  },{back:true}),
  landskrona:ikea('sofa','LANDSKRONA 3인용 소파',[2040,890,780],{
    brown:look('그란/봄스타드 골든브라운','092.703.04',1029000,'landskrona-3-seat-sofa-grann-bomstad-golden-brown-metal-s09270304','#a25a34',{...hide('#8c5637','#70432a'),leg:['#7c4c31','timber']}),
    black:look('그란/봄스타드 블랙','790.317.01',1029000,'landskrona-three-seat-sofa-grann-bomstad-black-metal-s79031701','#222020',{...hide('#222020','#131212'),leg:['#231f1d','timber']}),
  },{back:true}),
  // The chaise is at the left when you look at the sofa.
  jaettebo:ikea('sofa','JÄTTEBO 2.5인용 모듈소파, 왼쪽 긴 의자',[1900,1600,710],{
    greyBeige:jaettebo('삼살라 그레이베이지','394.713.39',1480000,'samsala-grey-beige-s39471339','#b7a193',ribbed('#b39e90')),
    darkBrown:jaettebo('삼살라 다크브라운','896.176.88',1480000,'samsala-dark-brown-s89617688','#54362a',ribbed('#54382d')),
    darkBlue:jaettebo('삼살라 다크블루','996.175.98',1480000,'samsala-dark-blue-s99617598','#2f5277',ribbed('#314f70')),
    green:jaettebo('삼살라 다크 옐로그린','294.694.88',1480000,'samsala-dark-yellow-green-s29469488','#5d7043',ribbed('#5b6c44')),
    brownRed:jaettebo('삼살라 브라운레드','596.175.76',1480000,'samsala-brown-red-s59617576','#a0402f',ribbed('#964032')),
    yellowBrown:jaettebo('삼살라 옐로브라운','296.177.47',1480000,'samsala-yellow-brown-s29617747','#b5893f',ribbed('#ab8344')),
    greyBlue:jaettebo('악스발 다크 그레이블루','996.185.31',1540000,'axvall-dark-grey-blue-s99618531','#4c7389',plain('#4d7084')),
    offWhite:jaettebo('악스발 오프화이트','296.174.17',1540000,'axvall-off-white-s29617417','#e0dfd1',plain('#d6d4c7')),
    brownBeige:jaettebo('요한네스호브 브라운/베이지','096.183.33',1580000,'johanneshov-brown-beige-s09618333','#b2a38a',plain('#ab9d86')),
  },{back:true,parts:[[-950,-800,1900,950],[-950,150,950,650]]}),
  strandmon:ikea('chair','STRANDMON 윙체어',[820,960,1010],{
    grey:look('노르드발라 다크그레이','303.598.27',279000,'strandmon-wing-chair-nordvalla-dark-grey-30359827','#4d4f53',{...nordvalla,leg:black}),
    yellow:look('티블레뷔 옐로','206.131.69',279000,'strandmon-wing-chair-tibbleby-yellow-20613169','#c69a45',{...tibblebyYellow,leg:['#5a3c28','timber']}),
  },{back:true}),
  strandmonStool:ikea('chair','STRANDMON 수납풋스툴',[600,400,440],{
    grey:look('노르드발라 다크그레이','506.213.56',84900,'strandmon-footstool-with-storage-nordvalla-dark-grey-50621356','#4d4f53',{...nordvalla,leg:black}),
    yellow:look('티블레뷔 옐로','006.131.89',84900,'strandmon-footstool-with-storage-tibbleby-yellow-00613189','#c69a45',{...tibblebyYellow,leg:birch}),
    beige:look('톰마보다 딥베이지','206.131.93',99900,'strandmon-footstool-with-storage-tommaboda-deep-beige-20613193','#cebea7',{...cloth('#cabb9f','#aea086'),leg:black}),
    red:look('톰마보다 레드브라운','306.131.83',99900,'strandmon-footstool-with-storage-tommaboda-brown-red-30613183','#983f2c',{...cloth('#923f30','#753124'),leg:birch}),
  }),
  poaeng:ikea('chair','POÄNG 암체어',[680,830,1000],{
    beige:look('자작나무/크니사 라이트베이지','192.407.88',99900,'poaeng-armchair-birch-veneer-knisa-light-beige-s19240788','#b9b1a6',{wood:birch,fabric:['#b5aca0','fabric']}),
    black:look('자작나무/크니사 블랙','492.408.24',99900,'poaeng-armchair-birch-veneer-knisa-black-s49240824','#2a2a2c',{wood:birch,fabric:['#29292b','fabric']}),
  },{back:true}),
  ekenaeset:ikea('chair','EKENÄSET 암체어',[650,780,760],{
    beige:look('참나무 무늬/킬란다 라이트베이지','106.243.33',199000,'ekenaeset-armchair-oak-effect-kilanda-light-beige-10624333','#c9bfb3',{...cloth('#c2b8ac','#a59b8f'),wood:['#c8a87a','timber']}),
  },{back:true,about:'본문 표는 65×74×75 cm, 치수 도면은 64×78×76 cm입니다. 방향마다 큰 쪽으로 자리를 잡습니다.'}),
  lisaboChair:ikea('chair','LISABO 의자',[460,510,800],{
    ash:look('물푸레나무','804.572.36',79900,'lisabo-chair-ash-80457236','#d2bda1',{wood:ash}),
    black:look('블랙','104.572.30',79900,'lisabo-chair-black-10457230','#26221f',{wood:blackAsh}),
  },{tuck:140}),
  pinntorp:ikea('chair','PINNTORP 의자',[420,490,900],{
    pine:look('라이트 스테인 브라운/소나무','805.904.81',54900,'pinntorp-chair-light-brown-stained-pine-80590481','#dfbb97',{wood:['#dcb994','timber']}),
    blue:look('블루 스테인/소나무','106.351.76',54900,'pinntorp-chair-blue-stained-pine-10635176','#5d7e96',{wood:['#597a92','timber']}),
    white:look('화이트스테인/소나무','706.351.78',54900,'pinntorp-chair-white-stained-pine-70635178','#e9e8e4',{wood:['#e9e8e4','timber']}),
    black:look('블랙스테인/소나무','806.351.68',54900,'pinntorp-chair-black-stained-pine-80635168','#282828',{wood:['#282828','timber']}),
  },{tuck:120}),
  lisabo:ikea('table','LISABO 식탁',[1400,780,740],{
    ash:look('물푸레 무늬목','803.657.17',249000,'lisabo-table-ash-veneer-80365717','#d2bda1',{top:ash,leg:['#ceb79a','timber']}),
    black:look('블랙/물푸레 무늬목','303.824.51',249000,'lisabo-table-black-ash-veneer-30382451','#26221f',{top:blackAsh,leg:blackAsh}),
  },{top:740}),
  stenared:ikea('table','STENARED 식탁',[1400,750,740],{
    white:look('석영 스톤 효과/대나무','604.678.87',null,'stenared-dining-table-stone-effect-quartz-bamboo-60467887','#e8e7e2',{stone:['#e6e5e0','matte'],wood:bamboo}),
  },{top:740}),
  moerbylanga:ikea('table','MÖRBYLÅNGA 식탁',[2200,1000,740],{
    brown:look('참나무 무늬목 브라운','803.658.02',999000,'moerbylanga-table-oak-veneer-brown-stained-80365802','#6b4834',{board:['#6e4a34','timber']}),
  },{top:740}),
  docksta:ikea('table','DOCKSTA 원형 식탁',[1030,1030,750],{
    white:look('화이트/화이트','793.249.97',219000,'docksta-table-white-white-s79324997','#e9e8e4',{top:white,frame:['#e4e3df','matte']}),
  },{round:true,top:750}),
  lackLarge:ikea('table','LACK 커피테이블 118×78',[1180,780,450],{
    white:look('화이트','404.498.99',59900,'lack-coffee-table-white-40449899','#e9e8e4',{board:white}),
    blackBrown:look('블랙브라운','803.529.51',59900,'lack-coffee-table-black-brown-80352951','#2a211d',{board:blackBrown}),
  },{top:450}),
  lackSmall:ikea('table','LACK 커피테이블 90×55',[900,550,450],{
    white:look('화이트','704.499.06',29900,'lack-coffee-table-white-70449906','#e9e8e4',{board:white}),
  },{top:450}),
  borgeby:ikea('table','BORGEBY 커피테이블',[700,700,420],{
    birch:look('자작나무 무늬목','704.494.02',129000,'borgeby-coffee-table-birch-veneer-70449402','#d9c19b',{wood:birch}),
  },{round:true,top:414}),
  stockholm:ikea('table','STOCKHOLM 2025 커피테이블',[970,970,380],{
    oak:look('참나무 무늬목/유리','005.865.53',349000,'stockholm-2025-coffee-table-oak-veneer-glass-00586553','#c99f6b',{wood:['#c39c6c','timber']}),
  },{round:true,top:370}),
  holmerud:ikea('table','HOLMERUD 보조테이블',[805,305,520],{
    oak:look('참나무 무늬','005.414.23',54900,'holmerud-side-table-oak-effect-00541423','#c8a87c',{board:oakEffect}),
  },{top:520}),
  gladom:ikea('table','GLADOM 트레이테이블',[450,450,530],{
    black:look('블랙','004.119.97',17900,'gladom-tray-table-black-00411997','#1f1f20',{metal:black}),
  },{round:true,top:498}),
  bestaDoors:ikea('storage','BESTÅ TV장 도어형',[2400,420,500],{
    oak:look('블랙브라운/비에르셰비켄 참나무','696.233.03',561000,'besta-tv-bench-with-doors-black-brown-bjoerkoeviken-stubbarp-oak-veneer-s69623303','#c8a87c',{board:blackBrown,leg:black,front:['#bd9f78','timber'],top:['#bd9f78','timber'],ribbed:true}),
    white:look('라프비켄 화이트','396.233.09',421000,'besta-tv-bench-with-doors-white-lappviken-stubbarp-white-s39623309','#e9e8e4',{board:white,front:white}),
  },{back:true,top:500}),
  bestaOpen:ikea('storage','BESTÅ TV장 오픈형',[1200,400,480],{
    white:look('화이트','992.194.10',136000,'besta-tv-bench-white-s99219410','#e9e8e4',{board:white}),
  },{back:true,top:480}),
  bestaLong:ikea('storage','BESTÅ TV장 오픈형 180',[1800,400,380],{
    white:look('화이트','902.945.26',110000,'besta-tv-bench-white-90294526','#e9e8e4',{board:white}),
  },{back:true,top:380}),
  billyTall:billy(80,202,{
    white:look('화이트','005.220.47',89900,'billy-bookcase-white-00522047','#e9e8e4',{board:white}),
    oak:look('참나무 무늬','604.927.83',99900,'billy-bookcase-oak-effect-60492783','#c8a87c',{board:oakEffect}),
  }),
  billyTallNarrow:billy(40,202,{white:look('화이트','305.220.41',64900,'billy-bookcase-white-30522041','#e9e8e4',{board:white})}),
  billyLow:billy(80,106,{
    white:look('화이트','705.220.44',64900,'billy-bookcase-white-70522044','#e9e8e4',{board:white}),
    oak:look('참나무 무늬','204.927.80',74900,'billy-bookcase-oak-effect-20492780','#c8a87c',{board:oakEffect}),
  }),
  billyLowNarrow:billy(40,106,{
    white:look('화이트','905.220.38',44900,'billy-bookcase-white-90522038','#e9e8e4',{board:white}),
    walnut:look('브라운 월넛 무늬','905.086.26',49900,'billy-bookcase-brown-walnut-effect-90508626','#604636',{board:walnutEffect}),
  }),
  ...kallax(1,4,[415,1465],79900,{white:['403.518.83'],blackBrown:['903.518.90'],oak:['103.629.20']}),
  ...kallax(2,2,[765,765],64900,{white:['703.518.86'],blackBrown:['503.518.92'],oak:['903.629.21']}),
  ...kallax(2,3,[765,1115],89900,{white:['006.289.30'],blackBrown:['206.323.80'],oak:['006.323.81']}),
  ...kallax(2,4,[765,1465],109000,{white:['203.518.84'],blackBrown:['703.518.91'],oak:['703.629.17'],grey:['103.469.25'],brownRed:['106.041.51',129000]}),
  ...kallax(3,3,[1115,1115],129000,{white:['704.485.44'],blackBrown:['204.826.01']}),
  ...kallax(3,4,[1115,1465],149000,{white:['604.099.39'],blackBrown:['004.099.37'],oak:['204.099.41']}),
  ...kallax(4,4,[1470,1465],189000,{white:['603.518.82'],blackBrown:['103.518.89'],oak:['503.629.18']}),
  ...kallax(5,5,[1820,1820],279000,{white:['103.535.86'],blackBrown:['303.535.85'],oak:['303.629.19']}),
  raskog:ikea('storage','RÅSKOG 트롤리',[450,350,770],{
    white:trolley('화이트','205.867.88','white','#e9e8e4','#dbdad5'),
    greyGreen:trolley('그레이그린','305.916.66','grey-green','#787b69'),
    redBrown:trolley('레드브라운','206.372.07','red-brown','#a14632','#833e2b'),
    beige:trolley('베이지','206.297.21','beige','#e6dcc1'),
    yellow:trolley('베이지-옐로','105.916.67','beige-yellow','#d4b777'),
    black:trolley('블랙','605.867.86','black','#242425'),
    pink:trolley('핑크','006.297.22','pink','#ebd2c7','#e3dfd8'),
  },{rooms:['주방','거실']}),
  malm150:ikea('bed','MALM 높은 침대 150×200',[1660,2090,1000],{
    white:look('화이트/뢴세트','390.191.88',429000,'malm-bed-frame-high-white-loenset-s39019188','#e9e8e4',{board:white,linen:['#b0b6af','fabric']}),
  },{back:true,about:'가격은 프레임과 갈빗살만입니다. 함께 보이는 매트리스는 VESTERÖY 20 cm(504.700.60, 259,000원) 기준이고, 침구는 연출입니다.'}),
  malm120:ikea('bed','MALM 높은 침대 120×200',[1350,2090,1000],{
    white:look('화이트/뢴세트','690.195.87',344000,'malm-bed-frame-high-white-loenset-s69019587','#e9e8e4',{board:white,linen:['#b0b6af','fabric']}),
  },{back:true,about:'가격은 프레임과 갈빗살만입니다. 함께 보이는 매트리스는 VESTERÖY 20 cm(604.700.50, 219,000원) 기준이고, 침구는 연출입니다.'}),
  brimnes:ikea('bed','BRIMNES 협탁',[390,410,530],{
    white:look('화이트','003.540.63',69900,'brimnes-bedside-table-white-00354063','#e9e8e4',{board:white,glass:['#cddbd6','matte']}),
  },{back:true,bedside:true,top:530}),
  nordkisa:ikea('bed','NORDKISA 침대협탁',[400,400,675],{
    bamboo:look('대나무','404.476.78',99900,'nordkisa-bedside-table-bamboo-40447678','#d5af80',{wood:['#d1a977','timber']}),
  },{back:true,bedside:true,top:675,about:'제품 표의 높이는 67 cm이고 치수 도면은 67.5 cm입니다. 상판 높이는 도면에 맞췄습니다.'}),
  brimnesWardrobe:ikea('bed','BRIMNES 옷장, 도어 3개',[1171,502,1905],{
    white:look('화이트','104.079.28',null,'brimnes-wardrobe-with-3-doors-white-10407928','#e9e8e4',{board:white}),
  },{back:true}),
  malmDresser:ikea('bed','MALM 화장대',[1203,410,774],{
    white:look('화이트','403.554.09',129000,'malm-dressing-table-white-40355409','#e9e8e4',{board:white,glass:['#e3e9e5','matte']}),
  },{back:true,top:774}),
  nordli3:ikea('bed','NORDLI 3칸 서랍장',[800,470,760],{
    white:look('화이트','592.084.23',190000,'nordli-chest-of-3-drawers-white-s59208423','#e9e8e4',{board:white}),
    anthracite:look('앤트러싸이트','892.117.11',190000,'nordli-chest-of-3-drawers-anthracite-s89211711','#3a3b3d',{board:anthracite}),
  },{back:true,top:760}),
  nordli6:ikea('bed','NORDLI 6칸 서랍장',[1200,470,760],{
    white:look('화이트','892.084.26',320000,'nordli-chest-of-6-drawers-white-s89208426','#e9e8e4',{board:white}),
    anthracite:look('앤트러싸이트','292.117.14',320000,'nordli-chest-of-6-drawers-anthracite-s29211714','#3a3b3d',{board:anthracite}),
  },{back:true,top:760}),
  lagkaptenAlex:ikea('desk','LAGKAPTEN/ALEX 책상',[1200,600,730],{
    white:look('화이트','094.168.20',168900,'lagkapten-alex-desk-white-s09416820','#e9e8e4',{board:white}),
  },{back:true,top:730,flips:true}),
  micke:ikea('desk','MICKE 책상',[1050,500,750],{
    white:look('화이트','803.542.76',119000,'micke-desk-white-80354276','#e9e8e4',{board:white}),
  },{back:true,top:750,flips:true}),
  alex:ikea('desk','ALEX 서랍유닛',[360,580,700],{
    white:look('화이트','404.735.49',119000,'alex-drawer-unit-white-40473549','#e9e8e4',{board:white}),
  },{back:true,top:700}),
  markus:ikea('desk','MARKUS 사무용 의자',[690,656,1290],{
    grey:look('비슬레 다크그레이','502.611.51',199000,'markus-office-chair-vissle-dark-grey-50261151','#37383a',{fabric:['#38393b','fabric'],mesh:['#2b2c2e','fabric'],frame:['#1d1d1e','matte']}),
  },{tuck:170,about:'시트를 가장 낮춘 상태(46 cm)입니다. 본문 표의 62×60 cm가 아니라 치수 도면의 바퀴 폭 69 cm로 자리를 잡습니다.'}),
  stoense133:rug('133×195',[1330,1950,18],'904.255.27',79900,'90425527'),
  stoense170:rug('170×240',[1700,2400,18],'004.255.36',129000,'00425536'),
  stoense200:rug('200×300',[2000,3000,18],'004.268.09',179000,'00426809'),
  stoenseRound:{...rug('⌀130',[1300,1300,18],'804.268.05',null,'80426805'),round:true},
  isjakt:ikea('lamp','ISJAKT LED 상향등/독서등',[500,240,1800],{
    nickel:look('니켈 도금','904.597.15',149000,'isjakt-led-floor-uplighter-reading-lamp-dimmable-nickel-plated-90459715','#b9b4ab',{metal:nickel}),
  },{lamp:true,foot:240,beams:2}),
  naevlinge:ikea('lamp','NÄVLINGE LED 작업등',[250,120,520],{
    black:look('블랙','904.049.16',19900,'naevlinge-led-work-lamp-black-90404916','#242425',{body:black}),
    white:look('화이트','304.049.24',19900,'naevlinge-led-work-lamp-white-30404924','#e9e8e4',{body:white}),
    green:look('그린','906.402.68',19900,'naevlinge-led-desk-lamp-green-90640268','#00664b',{body:['#00664b','matte'],cord:white}),
    yellow:look('옐로/화이트','905.747.20',19900,'naevlinge-led-desk-lamp-yellow-white-90574720','#efbd22',{body:white,neck:['#efbd22','matte']}),
  },{lamp:true,table:true,foot:120,about:'제품 길이는 66 cm입니다. 목을 구부린 모습이라 폭은 약 25 cm로 추정했습니다. 밝기는 220 lm, 색온도는 2,700 K입니다.'}),
  // [width, depth, height] of the floor space and as drawn by the maker,
  // with one arm upright and one level. reach: fully extended.
  tolomeoFloor:{...artemide('톨로미오 플로어 LED','A004430',[890,330,1620],2260,tolomeo),foot:330},
  tolomeoTable:{...artemide('톨로미오 테이블 LED','A004800',[780,230,645],1290,tolomeo),foot:230,table:true},
  tizio:{...artemide('티지오 LED','A009210',[780,110,660],1190,tizio),foot:110,table:true},
  tizio35:{...artemide('티지오 35','A005010',[650,100,560],1000,tizio),foot:100,table:true},
  // One loudspeaker each. The depth includes the terminals.
  denton:wharfedale('덴톤 85 스피커','Denton 85th Anniversary',[240,287,340],['#7d5a41','timber'],{table:true,about:'한 대 기준입니다. 깊이는 본체 27.5 cm에 뒤쪽 단자 1.2 cm를 더한 값입니다.'}),
  linton:wharfedale('린톤 헤리티지 스피커와 전용 스탠드','Linton Heritage',[300,360,1002],['#67432f','timber'],{back:true,about:'한 대 기준입니다. 본체 높이 56.5 cm에 전용 스탠드 43.7 cm를 더했고, 깊이에는 뒤쪽 단자 3 cm가 들어 있습니다.'}),
  lintonBody:wharfedale('린톤 헤리티지 스피커, 본체만','Linton Heritage',[300,360,565],['#67432f','timber'],{table:true,about:'한 대 기준입니다. 깊이에는 뒤쪽 단자 3 cm가 들어 있습니다.'}),
  ls50:kef('LS50 Meta 스피커',[200,281,302],{table:true,about:'한 대 기준입니다. 깊이는 뒤쪽 단자까지 28.05 cm입니다.'}),
  ls50Stand:kef('LS50 Meta 스피커와 S2 스탠드',[226,308,959],{back:true,about:'한 대 기준입니다. S2 플로어 스탠드(22.6×30.8×65.7 cm) 위에 올린 크기입니다.'}),
  // Sizes of the sheet alone, and on its foot.
  ...oled(55,'OLED55C6ENA',[1222,45,703],[230,757]),
  ...oled(65,'OLED65C6ENA',[1441,45,826],[230,880]),
  ...oled(77,'OLED77C6SNA',[1711,47,982],[267,1035]),
  ...oled(83,'OLED83C6SNA',[1842,53,1055],[297,1096]),
  ...frame(55,'KQ55LSH03E',[1238,28,709],[218,744]),
  ...frame(65,'KQ65LSH03E',[1457,28,832],[257,867]),
  ...frame(75,'KQ75LSH03E',[1682,30,960],[320,999]),
  ...frame(85,'KQ85LSH03E',[1904,30,1085],[369,1130]),
  stanbyme:appliance('LG','스탠바이미 2',[623,398,1265],{
    beige:look('베이지','27LX6TPGA',null,null,'#e3dacf',{body:['#ded5ca','matte']}),
  },{about:'화면(62.3×36.4×2.9 cm)을 가장 높이고 똑바로 세운 크기입니다.'}),
  fridge875:appliance('삼성','비스포크 AI 냉장고 4도어 875L',[912,930,1853],{
    white:look('코타 화이트(메탈)','RF85C90F101',null,null,'#e4e4e1',{front:cota}),
  },{family:'fourDoor',cells:'875L',way:null,back:true,ahead:700,place:'fridge',about:'프리스탠딩형이라 깊이 60 cm대의 키친핏보다 앞으로 더 나옵니다.'}),
  fridge615:appliance('삼성','비스포크 AI 냉장고 4도어 키친핏 615L',[912,683,1853],{
    white:look('코타 화이트','RF60DB9KF201',null,null,'#e4e4e1',{front:cota}),
  },{family:'fourDoor',cells:'키친핏 615L',way:null,back:true,ahead:700,place:'fridge'}),
  fridgeCold:oneDoor('냉장','RR40C7905AP'), fridgeFrozen:oneDoor('냉동','RZ34C7805AP'), fridgeKimchi:oneDoor('김치','RQ34C7945AP'),
  washer:appliance('삼성','비스포크 AI 세탁기 25 kg',[686,875,984],{
    beige:look('새틴 라이트베이지','WF25CB8890BB',null,null,'#cfc5bc',{body:satin}),
  },{back:true,top:984,ahead:600,place:'washer'}),
  dryer:appliance('삼성','비스포크 AI 건조기 22 kg',[686,872,984],{
    beige:look('새틴 라이트베이지','DV22DB8890BB',null,null,'#cfc5bc',{body:satin}),
  },{back:true,ahead:600,place:'washer',onto:'washer',about:'세탁기 옆에 두거나, 세탁기 위로 끌어 쌓을 수 있습니다. 쌓을 때 필요한 거치대는 따로 삽니다.'}),
  aiWasher:appliance('삼성','비스포크 AI 세탁기 25 kg, 7형 화면',[686,875,984],
    bespoke({greige:'WF90F25ADY',silver:'WF90F25ADT',steel:'WF90F25ADS'}),{back:true,top:984,ahead:600,place:'washer'}),
  aiDryer:appliance('삼성','비스포크 AI 건조기 22 kg, 7형 화면',[686,872,984],
    bespoke({greige:'DV90F22CDY',silver:'DV90F22CDT',steel:'DV90F22CDS'}),
    {back:true,ahead:600,place:'washer',onto:'aiWasher',about:'7형 화면 세탁기 옆에 두거나, 그 위로 끌어 쌓을 수 있습니다. 쌓을 때 필요한 거치대는 따로 삽니다.'}),
  washTower:appliance('삼성','비스포크 AI 원바디 세탁건조기 25/22 kg',[686,875,1890],{
    white:look('화이트','WH90F2522BBHW',null,null,'#e6e6e6',{body:['#e2e2e2','matte']}),
    greige:look('그레이지','WF2522HDEEE',null,null,'#bdb2a7',{body:['#bcb1a6','matte']}),
    steel:look('다크스틸','WH90F2522AAHS',null,null,'#56585b',{body:['#7b7d81','satin']}),
  },{back:true,ahead:600,place:'washer'}),
  aiCombo:appliance('삼성','비스포크 AI 콤보 25/20 kg',[686,875,1110],
    bespoke({greige:'WD90H25AHY',white:'WD90H25BHW',silver:'WD90H25AHT',steel:'WD90H25AHS',black:'WD90H25BHB'}),
    {back:true,top:1110,ahead:600,place:'washer',about:'한 대로 세탁과 건조를 모두 합니다.'}),
  trom:appliance('LG','트롬 오브제컬렉션 세탁기 25 kg',[700,830,990],{
    white:look('릴리 화이트','FX25WSQR',null,null,'#ececea',{body:['#ececea','matte'],shell:['#ececea','matte'],rim:tromDark}),
    beige:look('네이처 베이지','FX25ENR',null,null,'#e6e2da',{body:['#e6e2da','matte'],shell:tromCase,rim:tromDark}),
    green:look('네이처 그린','FX25GFG',null,null,'#4d5b56',{body:['#4d5b56','matte'],shell:tromCase,rim:tromDark}),
    black:look('스페이스 블랙','FX25KF',null,null,'#363737',{body:['#363737','matte'],shell:tromCase,rim:tromDark}),
  },{back:true,top:990,ahead:600,place:'washer'}),
  tromTower:appliance('LG','트롬 워시타워 세탁 25 kg, 건조 25 kg',[700,830,1890],{
    beige:look('네이처 베이지/그린','WA2525EGP6R',null,null,'#66736f',{lower:['#ede6e0','matte'],upper:['#66736f','matte'],shell:tromCase,rim:tromRim}),
    taupe:look('토프','WA2525TTP6R',null,null,'#c4bab2',{lower:['#c4bab2','matte'],upper:['#c4bab2','matte'],shell:tromCase,rim:tromRim}),
    silver:look('럭스 실버','WA2525UUP6R',null,null,'#cbc6bd',{lower:tromSilver,upper:tromSilver,shell:tromCase,rim:tromRim}),
    black:look('스틸 블랙','WA2525SSP6R',null,null,'#434248',{lower:tromSteel,upper:tromSteel,shell:tromCase,rim:tromRim}),
    navy:look('네이처 네이비/크림 그레이','WA2525YMP6R',null,null,'#393f55',{lower:['#393f55','matte'],upper:['#d0ccd4','matte'],shell:tromCase,rim:tromRim}),
  },{back:true,ahead:600,place:'washer'}),
  combo:appliance('LG','트롬 워시콤보 25/21 kg',[700,885,990],{
    taupe:look('토프','FC2521TX6C',null,null,'#d0c7bf',{body:['#d0c7bf','matte'],shell:tromCase,rim:tromRim}),
    silver:look('럭스 실버','FC2521UX6C',null,null,'#cbc6bd',{body:tromSilver,shell:tromCase,rim:tromRim}),
    black:look('스틸 블랙','FC2521SX6C',null,null,'#434248',{body:tromSteel,shell:tromCase,rim:tromRim}),
  },{family:'combo',cells:'25/21 kg',way:null,back:true,top:990,ahead:600,place:'washer',about:'한 대로 세탁과 건조를 모두 합니다.'}),
  comboSmall:appliance('LG','트롬 워시콤보 컴팩트 11/6 kg',[600,565,850],{
    beige:look('네이처 베이지','FH11EA',null,null,'#d6cdc7',{body:['#d6cdc7','matte'],shell:tromCase,rim:tromRim}),
  },{family:'combo',cells:'컴팩트 11/6 kg',way:null,back:true,top:850,ahead:600,place:'washer',about:'한 대로 세탁과 건조를 모두 합니다. 옆면 사진으로 보아 뒤쪽 배수 호스는 치수에 빠진 것으로 추정합니다.'}),
  styler:appliance('LG','스타일러 AI 오브제컬렉션',[600,620,1965],{
    beige:look('샌드 베이지','SC5MBR52S',null,null,'#e4dccb',{front:['#e2dac9','matte']}),
    mirror:look('블랙틴트미러','SC5GMR5ES',null,null,'#5f676e',{front:['#6d747b','mirror']}),
  },{back:true,ahead:600,rooms:['드레스룸','드레스룸 1','침실 1','침실 2','침실 3'],about:'문을 열면 앞으로 119 cm까지 나옵니다.'}),
  robot:appliance('삼성','비스포크 AI 스팀 로봇청소기',[445,510,547],{
    greige:look('새틴 그레이지','VR7MD97716G',null,null,'#dbd8d3',{body:['#d9d6d1','matte']}),
  },{back:true,ahead:600,about:'청정스테이션에 로봇(35.9×36.4×10 cm)이 들어가 있는 크기입니다.'}),
  purifier:appliance('LG','퓨리케어 360° 공기청정기 알파',[377,377,1100],{
    brown:look('네이처 클레이 브라운','AS352NB2A',null,null,'#8f897c',{ribs:['#8b8577','ribs'],head:['#d8cec0','matte']}),
    beige:look('네이처 베이지','AS332NS1C',null,null,'#d6ccbd',{ribs:['#d0c6b7','ribs'],head:['#dcd3c5','matte']}),
  },{round:true,about:'헤드를 눕힌 상태의 높이입니다.'}),
  leak:audio('LEAK','스테레오 130 앰프','Stereo 130',[326,276,146],{walnut:['월넛','#7b5239',{wood:['#7b5239','timber']}]},{table:true}),
}

// first: the member that the list starts with. sizes: what its `cells` are,
// and the unit after each. ways: what one can choose between, and its name.
export const families={
  kallax:{name:'KALLAX 선반유닛',first:'kallax24',sizes:'칸 배열',unit:'칸',turns:'놓는 방향',ways:['세로','가로']},
  oled:{name:'올레드 evo C6 TV',first:'oled65Wall',sizes:'화면 크기',unit:'형',turns:'설치',ways:['스탠드','벽걸이']},
  frame:{name:'더 프레임 TV',first:'frame65Wall',sizes:'화면 크기',unit:'형',turns:'설치',ways:['스탠드','벽걸이']},
  fourDoor:{name:'비스포크 AI 냉장고 4도어',first:'fridge875',sizes:'용량',unit:''},
  oneDoor:{name:'비스포크 AI 키친핏 1도어',first:'fridgeCold',sizes:'종류',unit:''},
  combo:{name:'트롬 워시콤보',first:'combo',sizes:'용량',unit:''},
}
export const members=family=>Object.entries(catalog).filter(([,product])=>product.family===family)
export function memberOf(family,cells,way) {
  const fit=members(family).filter(([,product])=>product.cells===cells)
  return (fit.find(([,product])=>product.way===way) ?? fit[0])[0]
}
