// Every named facility on the site: where it is, what it is called and how it
// is viewed. The 2D map, the 3D model, the search, the hover areas and the
// planting all read this file, so change a position or a name only here.
//
// Positions are points on the A3 sheets A5-1019 / A5-1010 / A5-1001, x to the
// right and y down the page. 1 point is about 0.847 m.

// Circles of a playground, relative to its centre: x, y, radius.
export const playPads = [[-6,3,13],[6,-2,11],[-2,-7,8]]

// Outdoor facilities.
//   at        centre
//   note      description
//   short     shorter map label, if any
//   pin       shift of the map label from the centre
//   offset    leader line from the pin to its label
//   areas     hover ellipses: shift from the centre, then both radii
//   clear     box without random trees: left, top, right, bottom from the centre
// Moving `at` moves everything drawn from the entry. The ponds and paving of
// 시그니처필드 and 네이처필드 (three/parks.js, landscape.js), the daycare
// buildings (three/daycare.js), 소광장 and 선큰 (three/plazas.js) are traced
// from the drawings.
const field = attrs=>({category:'green',...attrs})
const play = (name,at,scale,attrs)=>({kind:'play',category:'kids',name,at,scale,
  areas:playPads.map(([x,y,r])=>[x*scale,y*scale,r*scale,r*scale]),...attrs})
// size: width and height of the pad on the 2D map and the paint under the court.
const workout = (name,at,[width,height],attrs)=>({kind:'workout',category:'sports',name,at,
  size:[width,height],areas:[[0,0,width/2,height/2]],...attrs})

export const outdoor = [
  field({name:'시그니처필드',at:[435,412],pin:[-9,5],areas:[[0,0,65,39]],
    note:'215·216동 사이의 중앙 잔디마당과 수경 공간'}),
  field({name:'아트필드',at:[250,421],areas:[[0,0,30,21]],
    note:'213·215동 사이'}),
  // loops: ring paths with benches. shelters: round pergolas with a table.
  field({name:'커뮤니티필드',at:[576,483],pin:[1,-8],areas:[[0,0,26,19]],
    loops:[[-13,-6,9,10],[4,5,10,9],[16,-10,9,8]],shelters:[[-9,-3],[6,5]],
    note:'209·210동 사이'}),
  field({name:'네이처필드',at:[724,474],pin:[-8,-1],areas:[[0,0,32,26],[4,-40,19,15]],
    loops:[[-9,9,20,15],[4,-40,19,15]],
    note:'208·217동 사이'}),
  field({name:'포레스트필드',at:[850,421],pin:[-1,5],areas:[[0,0,26,17]],
    loops:[[0,0,23,14],[-15,-9,10,8],[10,9,11,7]],shelters:[[3,-1]],clear:[-33,-13,28,14],
    note:'218·219동 사이'}),
  field({name:'소광장',at:[198,474],note:'212·213동 사이'}),
  field({name:'선큰',at:[476,385],note:'223동과 216동 사이 · 지하 커뮤니티와 연결되는 외부 공간'}),

  {category:'kids',name:'어린이집 1',at:[595,434],note:'216·217동 사이의 지상 1층'},
  {category:'kids',name:'어린이집 2',at:[826,511],note:'207동 지상 1층'},
  // colors: the roofs of the two towers. seesaw: the end it stands at, left if not given.
  play('어린이놀이터 1',[315,533],1,{colors:['#d7863b','#539794'],short:'놀이터 1',note:'201·212동 사이'}),
  play('어린이놀이터 2',[635,406],1,{colors:['#89a74b','#da6953'],seesaw:'right',short:'놀이터 2',offset:[-11,-21],note:'217동 옆'}),
  play('어린이놀이터 3',[847,551],1,{colors:['#628aaa','#e0a344'],short:'놀이터 3',note:'205·206동 사이'}),
  play('유아놀이터',[581,405],.64,{colors:['#db796b','#81adac'],seesaw:'right',note:'어린이집 1 옆'}),

  // Read off A5-1019: the equipment drawn at 1 and 3, the open floor inside
  // the running track at 2.
  workout('주민운동시설 1',[344,350],[20,14],{short:'운동시설 1',offset:[0,-14],
    note:'214·224동 사이'}),
  workout('주민운동시설 2',[518,550],[28,16],{short:'운동시설 2',offset:[-12,-7],
    note:'203·210동 사이'}),
  workout('주민운동시설 3',[733,553],[48,20],{short:'운동시설 3',
    note:'204·205동 사이'}),
]

export const plays = outdoor.filter(f=>f.kind==='play')
export const workouts = outdoor.filter(f=>f.kind==='workout')
export const outdoorNamed = name=>outdoor.find(f=>f.name===name)
export const shift = ([x,y],[dx,dy])=>[x+dx,y+dy]

// No random trees in these boxes: left, top, right, bottom. They keep the
// view into courts and stairs open, and crowns out of glazing and furniture.
export const clearings = [
  [375,385,494,441],            // 시그니처필드와 물길 옆 파고라
  [700,451,753,495],            // 네이처필드 연못
  [392,590,507,Infinity],       // 주출입구 1
  [454,542,483,Infinity],       // 근린생활시설 1
  [478,580,509,Infinity],
  [460,365,493,416],            // 선큰
  [565,445,617,467],            // 어린이집 1 앞
  [804,521,846,543],            // 어린이집 2 앞
  [568,311,595,333],            // 주출입구 3 회차로
  [388,325,414,352],            // 224동 현관과 자전거 보관소
  [538,336,558,354],            // 외부 계단 8
  [586,575,595,Infinity],       // 외부 계단 2
  [486,365,496,379],            // 외부 계단 3
  [243,565,261,580],            // 외부 계단 1
  [450,316,465,335],            // 외부 계단 9
  ...outdoor.filter(f=>f.clear).map(({at:[x,y],clear:[l,t,r,b]})=>[x+l,y+t,x+r,y+b]),
]

export const ramps = [
  ['경사로 1',321,477,'211·212동 사이','R1'],
  ['경사로 2',561,477,'209·210동 사이','R2'],
  ['경사로 3',817.5,554,'205·206동 사이','R3'],
  ['경사로 4',846,425,'218·219동 사이','R4'],
  ['경사로 5',596,425,'216·217동 사이','R5'],
  ['경사로 6',262,425,'214·215동 사이','R6'],
]
// Labels are by the three parking-side entrances on each architectural sheet.
const clubEntrances = (left,right)=>[
  ['커뮤니티 출입구 · 215동 쪽',...left,'215동 방향 주차장과 연결','출입구'],
  ['커뮤니티 출입구 · 216동 쪽',...right,'216동 방향 주차장과 연결','출입구'],
  ['커뮤니티 출입구 · 중앙',463.1,411,'215·216동 사이 주차장과 연결','출입구',[0,-6]],
]
const outdoorRows = category=>outdoor.filter(f=>f.category===category).map(
  ({name,at,pin = [0,0],note,short,offset})=>[name,...shift(at,pin),note,short,offset])

// Labels by floor and category, in search order. Each row is
// [name, x, y, description, short label?, leader end?]. `detail` rows only
// appear on the enlarged community plan. Buildings, courts and rooms are drawn
// from the CAD sheets, so moving a row here moves its label alone.
export const labelRows = [
  {floor:'G',category:'gate',rows:[
    ['주출입구 1',434,606,'202·203동 사이 · B1 경비실 1 및 셔틀스테이션 1','주출입구 1',[0,14]],
    ['주출입구 2',936,490,'207·219동 사이 · B1 경비실 2 및 셔틀스테이션 2','주출입구 2',[-9,0]],
    ['주출입구 3',576,312,'222·223동 사이 · B1 경비실 3 및 셔틀스테이션 3','주출입구 3',[0,-16]],
  ]},
  {floor:'G',category:'green',rows:outdoorRows('green')},
  {floor:'G',category:'kids',rows:outdoorRows('kids')},
  {floor:'G',category:'sports',rows:outdoorRows('sports')},
  {floor:'G',category:'life',rows:[
    ['근린생활시설 1',468,577,'주출입구 1 옆 · B1부터 지상 2층까지','근린생활 1',[14,5]],
  ]},
  {floor:'B1',category:'club',rows:[
    ['B1 커뮤니티',461,371,'수영장·피트니스·사우나·파크라운지·골프 등','커뮤니티 상세'],
  ]},
  {floor:'B1',category:'life',rows:[
    ['작은도서관',244,558,'212동과 근린공원 사이','작은도서관',[-34,2]],
    ['다함께돌봄센터',271,581,'201동과 작은도서관 사이','다함께돌봄센터',[-35,12]],
    ['경로당',605,587,'203·204동 사이','경로당',[0,28]],
    ['근린생활시설 1',477,591,'주출입구 1 옆 · B1부터 지상 2층까지','근린생활 1',[-5,25]],
    ['근린생활시설 2',544,592,'203동 쪽','근린생활 2',[0,24]],
    ['근린생활시설 3',896,509,'주출입구 2 옆','근린생활 3',[11,14]],
    ['근린생활시설 4',171,444,'213동 쪽','근린생활 4',[-25,14]],
  ]},
  {floor:'B1',category:'office',rows:[
    ['관리사무소',610,338,'주출입구 3 옆 · 222동 쪽','관리사무소',[54,-26]],
    ['경비실 1 · 셔틀스테이션 1',461,546,'주출입구 1 · 202동 쪽','경비·셔틀 1'],
    ['경비실 2 · 셔틀스테이션 2',896,480,'주출입구 2 · 207동 쪽','경비·셔틀 2',[17,-15]],
    ['경비실 3 · 셔틀스테이션 3',557,345,'주출입구 3 · 223동 쪽','경비·셔틀 3',[-3,-52]],
  ]},
  {floor:'B1',category:'ramp',rows:ramps},
  {floor:'B2',category:'club',rows:[
    ['B2 커뮤니티',487,371,'실내체육관·골프연습장·탁구장·미디어실 등','커뮤니티 상세'],
  ]},
  {floor:'B2',category:'plant',rows:[
    ['전기실 1 · 발전기실 1',355,298,'224·225동 사이','전기·발전 1',[-3,-30]],
    ['저수조 1 · 펌프실 1',388,299,'224동 쪽','저수·펌프 1',[45,-33]],
    ['전기실 2 · 발전기실 2',713,355,'221·222동 사이','전기·발전 2',[24,-35]],
    ['저수조 2 · 펌프실 2',661,350,'222동 쪽','저수·펌프 2',[0,-41]],
    ['수영장·사우나 기계실',433,371,'B1 수영장·사우나 하부','기계실',[-13,11]],
  ]},
  {floor:'B2',category:'ramp',rows:ramps},
  {floor:'B1',category:'club',detail:true,rows:[
    ['수영장',420,396,'4레인 수영장과 보조 풀'],
    ['사우나·샤워실',400.5,364,'수영장과 탈의 공간 사이 · 남녀 구분','사우나'],
    ['라커룸',413,375,'수영장 출입부의 탈의 공간','라커룸'],
    ['피트니스',444,334,'G.X·필라테스 옆의 운동 공간'],
    ['G.X',406,337,'그룹 운동실'],
    ['필라테스',421,337,'G.X 옆 · 건축 평면도 표기'],
    ['카페테리아',483,321,'223동 쪽 · 주방과 연결'],
    ['파크라운지',478,366,'수영장과 골프 시설 사이의 공용 휴게 공간'],
    ['다목적실',480,350,'라운지 옆 · 커뮤니티 안내도 기준'],
    ['코인세탁실',509,350,'다목적실 옆 · 커뮤니티 안내도 기준'],
    ['골프',516,368,'골프 연습 공간 · 건축 도면상 스크린골프'],
    ['선큰',475,384,'파크라운지 옆 외부 공간'],
  ]},
  {floor:'B2',category:'club',detail:true,rows:[
    ['미디어실',442,341,'건축 도면에 미디어실 1~4로 구분'],
    ['골프라운지',468.5,365,'골프연습장 입구의 휴게 공간','골프라운지',[-3,0]],
    ['퍼팅',480,365,'골프라운지 옆 · 커뮤니티 안내도 기준'],
    ['골프연습장',499,354,'스크린골프와 연결된 연습 공간'],
    ['스크린골프',497.5,370,'스크린골프 1·2'],
    ['파크라운지',477,381,'탁구장과 실내체육관 앞의 공용 공간'],
    ['탁구장',477,397,'실내체육관 옆 · 건축 도면상 탁구실'],
    ['실내체육관',508,394,'실내 구기 운동 공간'],
  ]},
  {floor:'B1',category:'gate',detail:true,rows:clubEntrances([389.2,351],[548.4,356])},
  {floor:'B2',category:'gate',detail:true,rows:clubEntrances([415.2,348],[542.1,351])},
]

// 3D views, in menu order. The camera looks at `point`, or at an outdoor
// facility `of` that name plus `shift`. y is the height in metres. w and h are
// the smallest visible span in metres, so a portrait viewport still includes
// the stair landings and the sides of each gate.
// `info` names the entries that describe the view, as floor-name. It is only
// needed where the view has another name or looks into B1 from outside.
export const views = [
  {id:'sunken',name:'선큰 광장',point:[475.6,393.7],y:-2.2,yaw:149,polar:49,w:29,h:23,info:'G-선큰'},
  {id:'signature',name:'시그니처필드',of:'시그니처필드',shift:[0,-6],yaw:157,polar:48,w:117,h:74},
  {id:'art',name:'아트필드',of:'아트필드',shift:[0,-1],yaw:-24,polar:51,w:65,h:44},
  {id:'community',name:'커뮤니티필드',of:'커뮤니티필드',yaw:18,polar:42,w:56,h:41},
  {id:'nature',name:'네이처필드',of:'네이처필드',shift:[-4,1],yaw:24,polar:44,w:65,h:47},
  {id:'forest',name:'포레스트필드',of:'포레스트필드',shift:[-1,4],yaw:-24,polar:51,w:72,h:45},
  {id:'west',name:'보행 진입광장',point:[189,468],y:-2.6,yaw:-47,polar:61,w:55,h:34,info:'G-소광장'},
  {id:'gate1',name:'주출입구 1',point:[451,586],y:6,yaw:6,polar:77,w:102,h:43},
  {id:'parking1',name:'주차장 입구 1',point:[441,528],y:-2,yaw:-20,polar:60,w:34,h:23,info:'B1-지하주차장 차량 출입구 1'},
  {id:'gate2',name:'주출입구 2',point:[910,486],y:-1,yaw:94,polar:53,w:60,h:35},
  {id:'parking2',name:'주차장 입구 2',point:[899,491],y:-1.4,yaw:80,polar:69,w:29,h:16,info:'B1-지하주차장 차량 출입구 2'},
  {id:'gate3',name:'주출입구 3',point:[564,335],y:-.3,yaw:165,polar:67,w:55,h:28},
  {id:'parking3',name:'주차장 입구 3',point:[565,337],y:-2.6,yaw:163,polar:73,w:30,h:16,info:'B1-지하주차장 차량 출입구 3'},
  {id:'daycare',name:'어린이집 1',point:[595,443],y:1.7,yaw:-18,polar:69,w:47,h:23},
  {id:'lobby',name:'224동 현관',point:[399.4,329],y:2.25,yaw:19,polar:78,w:18,h:10,info:'G-224동 동 출입구 2'},
  {id:'library',name:'도서관·돌봄센터',point:[252,576],y:-.8,yaw:-39,polar:69,w:77,h:36,
    info:['B1-작은도서관','B1-다함께돌봄센터']},
  {id:'cafe',name:'카페테리아',point:[474,313],y:-.8,yaw:170,polar:62,w:60,h:30,info:'B1-카페테리아'},
  {id:'arcade',name:'상가·경로당',point:[570,595],y:4,yaw:9,polar:73,w:107,h:45,
    info:['B1-근린생활시설 2','B1-경로당']},
  {id:'bikes',name:'자전거 보관소',point:[388,333],y:1,yaw:19,polar:72,w:17,h:10,info:'G-224동 인근 자전거 보관소 (추정)'},
  {id:'recycle',name:'분리수거장',point:[352,320],y:1.3,yaw:-98,polar:67,w:17,h:10,info:'G-224동 인근 분리수거장 (추정)'},
  {id:'fitness',name:'주민운동시설',of:'주민운동시설 1',shift:[-1,0],y:1,yaw:-21,polar:60,w:30,h:18,info:'G-주민운동시설 1'},
  {id:'play',name:'어린이놀이터',of:'어린이놀이터 1',y:.7,yaw:27,polar:56,w:39,h:24,info:'G-어린이놀이터 1'},
  {id:'daycare2',name:'어린이집 2',point:[827,519],y:2,yaw:-16,polar:66,w:42,h:21},
  {id:'b1',level:'B1',name:'지하 1층 전체',point:[544,437],y:-5.4,yaw:0,polar:22,w:704,h:302},
  {id:'ramp',level:'B1',name:'주차장 경사로',point:[321,476],y:-5.6,yaw:151,polar:51,w:42,h:31,info:'B1-경사로 1'},
  {id:'pool',level:'B1',name:'수영장',point:[424.8,396],y:-6.5,yaw:12,polar:41,w:51,h:27},
  {id:'health',level:'B1',name:'피트니스',point:[443.5,337.4],y:-5.3,yaw:13,polar:45,w:32,h:20},
  {id:'b2',level:'B2',name:'지하 2층 전체',point:[544,437],y:-8.65,yaw:0,polar:22,w:704,h:302},
  {id:'storage',level:'B2',name:'세대창고',point:[264,367],y:-8,yaw:-22,polar:44,w:29,h:20},
  {id:'court',level:'B2',name:'체육관·탁구장',point:[497,395],y:-9.2,yaw:14,polar:42,w:58,h:30,
    info:['B2-실내체육관','B2-탁구장']},
  {id:'golf',level:'B2',name:'골프연습장',point:[500,363],y:-9.1,yaw:-14,polar:46,w:56,h:32},
]
