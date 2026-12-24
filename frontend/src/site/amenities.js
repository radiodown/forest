import cad from './cad/amenities.json' with { type: 'json' }

// Marker colours and visibility keys are shared by the menu, map and search.
export const symbols = {
  door: ['동 출입구', '#145a92', 'showDoors'],
  pilotis: ['필로티', '#7059a6', 'showPilotis'],
  bins: ['분리수거장', '#067046', 'showBins'],
  racks: ['자전거 보관소', '#096976', 'showRacks'],
  mail: ['우편함·무인택배함', '#6750a4', 'showMail'],
  lift: ['외부 엘리베이터', '#2357a6', 'showLifts'],
  stair: ['외부 계단', '#574394', 'showStairs'],
  moto: ['이륜차 주차구역', '#775129', 'showMoto'],
  pickup: ['승하차 구역', '#a2490e', 'showPickup'],
  loading: ['하역·조업 주차', '#825127', 'showLoading'],
  waste: ['폐기물 처리시설', '#85452d', 'showWaste'],
  inlet: ['급기', '#036582', 'showAir'],
  outlet: ['배기', '#a14134', 'showAir'],
  tank: ['우수저류조', '#255e97', 'showTanks'],
  electricRoom: ['동 전기실', '#625675', 'showElectricRooms'],
  vehicle: ['차량 출입구', '#9d421e', 'showVehicle'],
}
const nearby = [214,213,212,225,215,211,201,224,202,223,210,216,203,209,217,222,204,208,205,218,221,207,220,206,219]
const nearRack = [212,225,224,223,203,216,204,222,217,205,221,208,218,206,220]
const pickups = [
  [445,587,1],[445,596,1],[915,476,2],[582,334,3],[590,327,3],[570,316,3],
]
const waste = [
  [475,548,'근린생활시설 1 옆 쓰레기 처리장'], [890,517,'근린생활시설 3 옆 쓰레기 처리장'],
  [191,444,'근린생활시설 4 옆 쓰레기 처리장'], [544,373,'커뮤니티 옆 생활폐기물 공간'],
]
const centre = ([x,y,r,b]) => [(x+r)/2,(y+b)/2]
const keywords = {
  bins:'재활용 쓰레기', racks:'자전거 거치대', waste:'쓰레기 처리장',
  inlet:'환기구 통풍구 급배기',outlet:'환기구 통풍구 급배기',
  lift:'승강기', pickup:'셔틀 스쿨버스', moto:'오토바이', loading:'상하차',
}

function amenitiesFor(floor) {
  const rows = cad[floor]
  const places = []
  function add(category, point, name, note, attrs = {}) {
    const [x,y] = point
    places.push({floor, category, name, note, id:floor+'-'+name, label:name, detail:false,
      x,y,keywords:keywords[category],layer:symbols[category][2],...attrs})
  }
  function byBuilding(category, note) {
    const counts = {}
    for (const [n,x,y] of rows[category] ?? []) {
      const i = counts[n] = (counts[n] ?? 0)+1
      const caption = category==='mail' ? '우편함 · 택배함 추정' : category==='electricRoom' ? '전기실' : symbols[category][0]
      add(category,[x,y],n+'동 '+caption+(category==='electricRoom'?'':' '+i),note,
        {tower:String(n),index:i,estimated:category==='mail'})
    }
  }
  byBuilding('door', '건축 도면의 동 출입구 표기 위치입니다. 번호는 이 지도에서 구분하기 위해 붙였습니다.')
  byBuilding('pilotis', '동별 1층 평면도에 필로티로 표시된 지점입니다. 통행 가능 여부는 현장에서 확인해 주세요.')
  byBuilding('electricRoom', '지하 1층 동별 전기실입니다.')
  byBuilding('mail', '도면의 우편함 묶음 위치입니다. 무인택배함은 같은 위치로 추정했으며 정확한 설치 위치는 미확인입니다.')
  for (const key of ['lift','stair','inlet','outlet','tank']) {
    for (const [n,x,y] of rows[key] ?? []) {
      const air = key==='inlet' || key==='outlet'
      const label = symbols[key][0] + (air ? floor==='G'?'구':' 팬룸' : '')
      add(key,[x,y],label+' '+n,air && floor==='G' ? '지하 환기 설비와 연결된 지상 통풍구의 도면 표기 위치입니다.'
        : '건축 도면의 '+label+' '+n+'번 표기 위치입니다.',{index:n})
    }
  }
  if (floor==='G') {
    rows.bins.forEach((point,i)=>add('bins',point,nearby[i]+'동 인근 분리수거장 (추정)',
      '동별 1곳씩 총 25곳을 계획했습니다. 공고 수량과 일치하는 반복 도형에서 추정했으며 동별 배정과 위치는 변경될 수 있습니다.',
      {estimated:true,tower:String(nearby[i])}))
    rows.racks.forEach((rect,i)=>add('racks',centre(rect),nearRack[i]+'동 인근 자전거 보관소 (추정)',
      '지상 조경 도면에서 거치대 모양이 반복되는 위치입니다. 시설명과 수용 대수는 미확인입니다.',
      {estimated:true,rect,tower:String(nearRack[i])}))
    pickups.forEach(([x,y,n],i)=>add('pickup',[x,y],(i===5?'어린이':'어린이 버스')+' 승하차 구역 '+(i+1),
      '주출입구 '+n+' 부근의 승하차 표기입니다. 지상층과 B1에 겹쳐 그려져 지상층에 한 번 표시했습니다.'))
  }
  if (floor==='B1') {
    rows.moto.forEach((rect,i)=>add('moto',centre(rect),'이륜차 주차구역 '+(i+1),
      ['셔틀스테이션 1 옆','커뮤니티 출입구 옆','207동 어린이집 쪽'][i]+' · 이륜차 구획 묶음입니다.',{rect}))
    add('loading',[476.2,552.5],'상가 하역장','근린생활시설 1 옆 물품 하역 공간입니다.')
    rows.loading.forEach((rect,i)=>add('loading',centre(rect),'조업 주차 '+(i+1),
      '근린생활시설 '+(i===0?4:1)+' 쪽 물품 상하차용 주차면입니다.',{rect}))
    waste.forEach(([x,y,name])=>add('waste',[x,y],name,'지상 동별 분리수거장과 별도로 표시된 지하 시설입니다.'))
    ;[[442.8,521.2],[903.9,492.5],[564.4,336.4],[451.1,530.9]].forEach((point,i)=>
      add('vehicle',point,i===3?'상가 차량 출입구':'지하주차장 차량 출입구 '+(i+1),
        '차량 경사로와 B1 주차장이 연결되는 부근입니다.'))
  }
  return places
}

export const amenities = ['G','B1','B2'].flatMap(amenitiesFor)
export const heights = cad.height
