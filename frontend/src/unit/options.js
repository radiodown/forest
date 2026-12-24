// Order the switches by space. A group can cover several runs of shelving.
export const fixtures = [
  {id:'entry',name:'현관 신발장'},
  {id:'hall',name:'복도 수납장'},
  {id:'dress',name:'드레스룸 선반·옷걸이봉'},
  {id:'dress2',name:'드레스룸 2 선반·옷걸이봉'},
  {id:'dress3',name:'드레스룸 3 선반·옷걸이봉'},
  {id:'wardrobe',name:'드레스룸 1 붙박이장'},
  {id:'powder',name:'파우더룸 수납장'},
  {id:'closet2',name:'침실 2 붙박이장'},
  {id:'closet3',name:'침실 3 붙박이장'},
  {id:'closet4',name:'침실 4 붙박이장'},
  {id:'pantry1',name:'팬트리 1 선반'},
  {id:'pantry2',name:'팬트리 2 선반'},
  {id:'pantry3',name:'팬트리 3 선반'},
  {id:'pantry4',name:'팬트리 4 선반'},
  {id:'kitchenPantry',name:'주방 팬트리 선반'},
  {id:'kitchen',name:'주방 하부장·싱크대·쿡탑'},
  {id:'overhead',name:'주방 상부장·후드',requires:'kitchen'},
  {id:'tall',name:'주방 키큰장'},
  {id:'fridge',name:'냉장고장'},
  {id:'bath',name:'욕실 설비'},
  {id:'vanity',name:'욕실 거울장·선반',requires:'bath'},
]

// Only offer switches for groups present on the selected sheet.
export function fixtureOptions(plan) {
  const ids=new Set(plan.fittings.filter(f=>!f.optional).map(f=>fixtureGroup(f.item)))
  if (ids.has('kitchen')) ids.add('overhead')
  if (ids.has('bath')) ids.add('vanity')
  if (plan.fittings.some(f=>f.display || (f.option==='kitchen' && f.item[0]==='storage')))
    ids.add('displayDecor')
  const labels=plan.key==='84B' && !plan.expanded
    ? {dress:'파우더룸 선반·옷걸이봉',powder:'드레스룸 수납장'} : {}
  if (['192','197'].includes(plan.key)) labels.powder='침실 4 파우더장'
  if (plan.rooms.some(r=>r.room==='드레스룸 1')) labels.dress='드레스룸 1 선반·옷걸이봉'
  return [...fixtures,displayDecor].filter(item=>ids.has(item.id)).map(item=>
    labels[item.id] ? {...item,name:labels[item.id]} : item)
}

export function fixtureGroup([kind,,,,,id]) {
  if (kind==='storage') return id
  if (kind==='washer' || kind==='fridge') return kind
  if (['counter','sink','hob'].includes(kind)) return 'kitchen'
  return 'bath'
}

// An installed option is controlled from the shared option panel. Keep
// the underlying furniture preset intact for when the selection is cleared.
export function optionFixtures(plan) {
  const ids=new Set(plan.fittings.filter(f=>f.option).map(f=>fixtureGroup(f.item)))
  const {kitchen,powder,cooktop,bowl,tap,air}=plan.selection??{}
  if (ids.has('kitchen') || (kitchen && (!plan.spec?.terraces || plan.key==='152'))) {
    ids.add('kitchen')
    ids.add('overhead')
  }
  const {fridge,dishwasher,hood,bidet}=plan.selection??{}
  if (fridge) ids.add('fridge')
  if (hood) ids.add('overhead')
  if (bidet) ids.add('bath')
  if (cooktop || bowl || tap || dishwasher) ids.add('kitchen')
  if (powder) ids.add('powder')
  if (air) ids.add('air')
  return ids
}

export function shownForPlan(plan,shown) {
  const effective={...shown}
  for (const id of optionFixtures(plan)) effective[id]=true
  if (plan.selection?.lightLiving) effective.ceiling=false
  if (plan.selection?.fridge) effective.appliances=false
  return effective
}

export const extras = [
  {id:'closet',name:'침실 2 붙박이장'},
  {id:'washer',name:'다용도실 세탁기',expanded:true},
  {id:'ceiling',name:'거실 우물천장·간접조명'},
  {id:'air',name:'시스템 에어컨·실외기'},
  {id:'kitchenDecor',name:'주방 소품·블라인드',requires:'kitchen',expanded:true},
  {id:'appliances',name:'냉장고·김치냉장고',requires:'fridge',expanded:true},
  {id:'partition',name:'주방 칸막이',expanded:true},
  {id:'bathDecor',name:'욕실 소품',requires:'vanity'},
  {id:'panel',name:'침실 1 벽 패널·간접조명'},
  {id:'accents',name:'커튼·러그·벽 장식·스탠드'},
]

// Size refers to the main piece, before accessories. Limit travel near
// doorways and glass. Anchors are set alongside the geometry in interior.js.
export const furniture = [
  {id:'sofa',name:'거실 소파',mm:[2698,1583],compact:[1528,969],max:110},
  {id:'coffee',name:'거실 원형 테이블',mm:[932,932],max:120},
  {id:'media',name:'거실 TV장',mm:[2812,424],compact:[1642,424],max:110},
  {id:'seat',name:'거실 의자·보조 탁자',mm:[454,460],max:110,expanded:true},
  {id:'dining',name:'식탁·의자',mm:[1780,850],max:110,expanded:true},
  {id:'bed1',name:'침실 1 침대',mm:[1910,2329],max:105},
  {id:'stands',name:'침실 1 협탁',mm:[504,490],max:110},
  {id:'bed2',name:'침실 2 침대',mm:[1105,2070],max:110},
  {id:'desk2',name:'침실 2 책상·의자',mm:[1360,543],max:110,expanded:true},
  {id:'bed3',name:'침실 3 침대',mm:[1105,2070],max:110},
  {id:'desk3',name:'침실 3 책상·의자',mm:[1360,543],max:110,expanded:true},
]
export const minSize = 70
const displayDecor={id:'displayDecor',name:'장식장·팬트리 소품 (연출 예시)'}
export const groups = [...fixtures,...furniture,...extras,displayDecor]
export const basicEquipment={id:'equipment',name:'월패드·스위치·주방 TV·전동건조대'}
export const presets = [['basic','기본시공'],['plan','도면 기준'],['showroom','모델하우스'],['empty','모두 끄기']]

export function preset(mode,key) {
  // Keep the drawing preset intact for comparing plan symbols with the
  // supplied finish list. Some plans also draw paid bedroom storage.
  if (mode==='basic') {
    const shown={...preset('plan'),equipment:true,displayDecor:true}
    if (key==='84A') shown.closet=true
    if (['63','74','84A','84B','84C'].includes(key)) shown.closet3=false
    return shown
  }
  const on = mode==='showroom' ? groups : mode==='plan' ? fixtures : []
  return Object.fromEntries([...groups,basicEquipment].map(item=>[item.id,on.includes(item)]))
}
export const drawing = {shown:preset('plan'),sizes:{}}

// Keep supporting surfaces and their accessories together, also when
// switching a complete category on/off.
export function toggleItems(shown,items,on) {
  const next = {...shown}
  for (const item of items) next[item.id]=on
  // Dependencies precede their accessories in the list.
  if (on) {
    for (const {id,requires} of groups.toReversed()) if (requires && next[id]) next[requires]=true
  } else {
    for (const {id,requires} of groups) if (requires && !next[requires]) next[id]=false
  }
  return next
}
