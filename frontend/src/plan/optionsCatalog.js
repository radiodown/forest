import { wideBoards } from './flooring.js'
import { optionData } from './optionData.js'

const airGrades=['일반','일반 공기청정','고급','고급 공기청정']
// 실내기 모델은 에어컨 일반·프리미엄 자료의 같은 용량과 형식을 대조했다.
const airModels={
  '012K':['RNQ0120K2WP','RNQ0121K2UP'],
  '016K':['RNQ0160K2WP','RNQ0161K2UP'],
  '020K':['RNQ0200K2WP','RNQ0201K2UP'],
  '020C':['RNQ0200C2WP','RNQ0201C2UP'],
  '023C':['RNQ0230C2WP','RNQ0231C2UP'],
  '032C':['RNQ0320C2WP','RNQ0321C2UP'],
  '040C':['RNQ0400C2WP','RNQ0401C2UP'],
  '052C':['RNQ0520C2WP','RNQ0521C2UP'],
  '060C':['RNQ0600C2WP','RNQ0601C2UP'],
  '072C':['RNQ0720C2WP','RNQ0721C2UP'],
}

function dataFor(typeId) {
  const key=typeId.split('-')[0]
  return Object.hasOwn(optionData,key) ? optionData[key] : undefined
}

const choice=(id,label,price,note)=>({id,label,price,note})
const group=(id,title,choices,note)=>({id,title,choices,note,preview:'2D·3D'})
const toggle=(id,title,price,note)=>group(id,title,[choice(true,title,price)],note)
const byKitchen=(price,selection)=>Array.isArray(price) ? price[selection.kitchen ? 1 : 0] : price
const hasLessBedrooms=selection=>selection.dress==='wrap' || selection.dress==='split'
const byLayout=(price,selection)=>typeof price==='object'
  ? (hasLessBedrooms(selection)?price.smallDress:selection.kitchen?price.kitchen:undefined) ?? price.base
  : price

function airPackages(typeId,selection,data) {
  const {units,outdoor,prices}=data.air
  const keys=Object.keys(units)
  const basic=keys.filter(room=>['거실','주방','침실 1'].includes(room))
  const storage=selection.bedroom==='storage'
  const extra=['63','74'].includes(typeId) ? '스터디룸' : '멀티룸'
  // 99의 ALT2는 두 주방 배치에서 선택할 수 있다. 113의 ALT2는
  // 수납형·파우더형 전용으로 침실 2 자리의 실내기가 빠진다.
  const omitted={99:'알파룸',113:'침실 2',171:'식당'}[typeId.split('-')[0]]
  const fullSets=prices[0].length===3 ? [keys,keys.filter(room=>room!==omitted)] : [keys]
  return [...fullSets,basic].map((rooms,alt)=>{
    const enabled=typeId==='99' ? alt!==0 || !selection.kitchen
      : typeId==='113' ? alt===2 || (alt===1)===hasLessBedrooms(selection) : true
    const inBasic=alt===fullSets.length
    return {
      enabled, label:'ALT'+(alt+1)+' '+(inBasic?'기본':'전체')+' '+rooms.length+'대',
      outdoor:outdoor[alt],
      indoor:rooms.map(room=>{
        let label=room
        if (storage && room==='침실 2') label=extra
        if (storage && room==='침실 3') label='침실 2'
        if (typeId==='113' && selection.dress==='multi' && room==='침실 2') label='멀티룸'
        if (room==='거실' && !units['주방']) label='거실·주방/식당'
        return {room:label,space:room==='거실'?room:label,unit:units[room]}
      }),
    }
  })
}

function airChoices(typeId,selection,data) {
  const packages=airPackages(typeId,selection,data)
  return airGrades.flatMap((grade,i)=>packages.map(({label,enabled},alt)=>({
    ...choice(i+'-'+alt,grade+' · '+label,data.air.prices[i][alt]),
    disabled:!enabled,
  })))
}

export function airInstallation(typeId,selection) {
  const data=dataFor(typeId)
  if (!data || typeof selection.air!=='string' || !/^[0-3]-[0-2]$/.test(selection.air)) return null
  const [grade,alt]=selection.air.split('-').map(Number)
  const pack=airPackages(typeId,selection,data)[alt]
  if (!pack?.enabled) return null
  return {
    outdoor:pack.outdoor,
    indoor:pack.indoor.map(({room,space,unit})=>({
      room,space,model:airModels[unit][grade>=2?1:0],
    })),
  }
}

function hallPrice(hall,selection) {
  if (typeof hall==='number') return hall
  const keys=[]
  if (selection.entry && Object.hasOwn(hall,'entry')) keys.push('entry')
  if (selection.kitchen && Object.hasOwn(hall,'kitchen')) keys.push('kitchen')
  if (selection.bedroom==='storage' && Object.hasOwn(hall,'storage')) keys.push('storage')
  return hall[keys.join('+') || 'base'] ?? null
}

function lighting(lights,selection) {
  return [
    group('lightLiving','거실 조명',[
      choice('living','거실',lights.living),
      ...(lights.kitchen ? [choice('livingKitchen','거실·주방',lights.kitchen)] : []),
    ],'거실 기본등을 우물천장·벽·커튼박스 간접조명으로 교체합니다.'),
    toggle('lightBedroom','침실 조명',byLayout(lights.bedrooms,selection),'앰버 조명 · 안방 650 / 침실 500 mm'),
    toggle('lightBath','욕실 살균 조명',lights.baths,'거울장 하부 센서등 · 3D에서는 간접조명으로 표시'),
    toggle('downlight','고급 다운라이트',byKitchen(lights.downlight,selection),'현관·복도·주방 · 드레스룸은 특화 선택 시 적용'),
  ]
}

export function optionSections(typeId,selection={}) {
  const data=dataFor(typeId)
  if (!data) return []
  const baths=data.baths ?? 2
  const small=['63','74'].includes(typeId), ph=baths>2
  const dualEntry=baths===4
  const {entry,entryFinish,kitchen,stone,ceramic,living,hall,floor,wardrobePage,powderPage,
    dress,dress4,bedroom,fridge,fridgeSides,hood,tap,bowl,lights,curtains,windows}=data
  const layout=[
    toggle('entry','현관중문',entry,small?'신발장 옆 가벽 철거 · 3연동 슬라이딩':dualEntry?'원슬라이딩 · 메인·서브현관':'원슬라이딩'),
    toggle('kitchen','주방특화',kitchen[0],kitchen[1]),
  ]
  if (bedroom) layout.push(group('bedroom','침실특화',[
    choice('closet','붙박이장형',bedroom[0],'침실 3 붙박이장'),
    choice('storage','수납강화형',bedroom[1],small?'침실 2 드레스룸 · 스터디룸 유리문':'침실 2 드레스룸 · 복도 쪽 멀티룸 유리문'),
  ]))
  const dressNote=typeId==='84B'?'드레스룸·파우더룸 통합 · 화장대 · 안방 쪽 세로살 유리문'
    :'화장대 · 조명형 벽판넬 시스템가구 · 세로살 원슬라이딩 도어 · 조명'
  layout.push(Array.isArray(dress) ? group('dress','드레스룸특화',[
    choice('multi','멀티룸형',dress[0],'드레스룸 고급화 · 멀티룸 · 파우더룸 세로살 유리문'),
    choice('wrap','수납형',dress[1],'드레스룸 통합 연장 · 파우더룸 세로살 유리문'),
    choice('split','파우더형',dress[2],'드레스룸 변경과 유리 장식장'),
  ]) : toggle('dress',dress4?'드레스룸특화 · 침실 1':
    dualEntry?'드레스룸특화 · 침실 4':'드레스룸특화',dress,dressNote))
  if (dress4) layout.push(toggle('dress4','드레스룸특화 · 침실 4',dress4,dressNote))

  const free=[]
  if (wardrobePage) free.push(toggle('wardrobeMove','붙박이장 위치 변경',0,
    '침실조정형 · 측면 가구 거울 마감'))
  if (powderPage) free.push({
    ...group('powder','파우더장',[choice('standing','입식',0,'하부 서랍장')],
      '기본 좌식은 스툴을 포함합니다.'),
    disabled:!!(selection.dress || selection.dress4) && typeId!=='113',
    reason:'드레스룸특화에 화장대가 포함됩니다. 입식 변경은 특화를 해제하면 선택할 수 있습니다.',
  })

  const finishes=[
    toggle('entryFinish','현관특화',entryFinish,ph?'방화문 측벽 시트판넬·현관 PET판넬':'방화문 측벽 시트판넬'),
    toggle('hall','복도특화',hallPrice(hall,selection),small?'시트·PET판넬 · 소파 뒷벽 포함':'시트·PET판넬'),
    toggle('living','거실특화',living,small?'아트월 세라믹':'아트월·소파 뒷벽 세라믹'),
    group('worktop','주방 마감',[
      ...(stone ? [choice('stone','엔지니어드 스톤',byKitchen(stone,selection),small?'상판·벽':'벽')] : []),
      choice('ceramic','세라믹 타일',byKitchen(ceramic,selection),'상판·벽'),
    ]),
    group('floor','마루(국산)',Object.entries(wideBoards).map(([id,label])=>choice(id,label,floor)),
      '동화자연마루'),
  ]
  const kitchenGear=[
    group('fridge','빌트인 냉장고',[
      choice('object','M62BAAA332 + '+fridgeSides[0],fridge[0]),
      choice('objectPair','M62BAAA332 + Z334AAA151',6200),
      choice('collection','BC1L4AA + BC1F4AA'+(fridgeSides[1]?' + '+fridgeSides[1]:''),fridge[1]),
      choice('collectionTrio','BC1L4AA + BC1F4AA + BC1K4AA',6400),
    ],'LG전자 오브제컬렉션'),
    group('dishwasher','식기세척기',[choice('die5','DIE5PT',1190),choice('die6','DIE6PT',1450)],'LG전자 · 14인용'),
    group('cooktop','전기쿡탑',[
      choice('hybrid','인덕션 2구·하이라이트 1구',850,'LG BEY3GSBIE'),
      choice('black','블랙 인덕션 3구',1050,'LG BEI3ASB4BIE'),
      choice('white','화이트 인덕션 3구',1200,'LG BEI3ANHLBIE'),
    ]),
  ]
  if (hood) kitchenGear.push(toggle('hood','렌지후드',hood,'힘펠 아일랜드형'))
  if (bowl!==false) kitchenGear.push(toggle('bowl','사각싱크볼',bowl??320,'리젠스 LQCR 9545 · 엠보 마감'))
  if (tap!==false) kitchenGear.push(toggle('tap','외산 주방 수전',tap??600,'Nobili MANIA'))

  const equipment=[
    group('air','시스템 에어컨',airChoices(typeId,selection,data),'LG 휘센 · 천장형 GRILL TYPE'),
    toggle('ventilation','각실제어 환기시스템',data.ventilation,'HDC랩스 · 공기청정·제균·각방환기'),
    group('curtains','전동커튼',[
      choice('full','전실',byLayout(curtains[0],selection)),
      choice('basic','거실·안방',curtains[1]),
    ],'레일·구동부 · 커튼 원단 미포함'),
    toggle('closer','현관도어 오토클로저',1310,'현관 상부 개폐기 · 작동은 미구현'),
    toggle('bidet','욕실비데',990*baths,'아메리칸 스탠다드 플랫내추럴 일체형 · '+baths+'개소'),
    toggle('fan','욕실팬',550*baths,'힘펠 FHD3-C150P · '+baths+'개소'),
  ]
  if (windows) equipment.push(group('windows','외부창호 업그레이드',[
    choice('full','전체 적용 위치',windows[0]),
    ...(windows[1] ? [choice('living','거실',windows[1])] : []),
  ],'profine KPS88 · 카탈로그 지정 위치'))
  return [
    {title:'평면·가구',groups:layout},
    ...(free.length ? [{title:'무상옵션',groups:free}] : []),
    {title:'마감',groups:finishes},
    {title:'주방 가전·설비',groups:kitchenGear},
    {title:'조명특화',groups:lighting(lights,selection)},
    {title:'에어컨·생활설비',groups:equipment},
  ]
}

export function normalizeOptions(typeId,expanded,selection) {
  const result={}
  if (!expanded || !selection) return result
  for (const {groups} of optionSections(typeId)) for (const {id,choices} of groups) {
    const value=selection[id]
    if (choices.some(choice=>choice.id===value)) result[id]=value
  }
  if ((result.dress || result.dress4) && typeId!=='113') delete result.powder
  if (result.air) {
    const [grade,alt]=result.air.split('-').map(Number)
    const packs=airPackages(typeId,result,dataFor(typeId))
    if (!packs[alt].enabled) {
      const next=packs.findIndex(pack=>pack.enabled)
      result.air=grade+'-'+next
    }
  }
  return result
}

// Both viewers and 내집 price the same normalized selection, including layout-dependent items.
export function optionQuote(typeId,selection={}) {
  const sections=optionSections(typeId,selection)
  const selected=[]
  for (const {groups} of sections) for (const {id,title,choices} of groups) {
    const choice=choices.find(item=>item.id===selection[id])
    if (choice) selected.push({id,title,label:choice.label,price:choice.price})
  }
  const total=selected.reduce((sum,item)=>sum+(item.price??0),0)
  return {sections,selected,total,partial:selected.some(item=>item.price==null)}
}

export function optionSource(typeId) {
  const data=dataFor(typeId)
  if (!data) return null
  const freePages=[data.wardrobePage,data.powderPage].filter(Boolean)
  return {page:data.page,freePages,powderPage:data.powderPage,showroom:data.showroom}
}
