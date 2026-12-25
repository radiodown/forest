// Order the switches by space. A group can cover several runs of shelving.
export const fixtures = [
  {id:'electrical',name:'콘센트·통신 단자·분전반·전원 코드'},
  {id:'entry',name:'현관 신발장'},
  {id:'hall',name:'복도 수납장'},
  {id:'dress',name:'드레스룸 선반·옷걸이봉'},
  {id:'dress2',name:'드레스룸 2 선반·옷걸이봉'},
  {id:'dress3',name:'드레스룸 3 선반·옷걸이봉'},
  {id:'wardrobe',name:'드레스룸 1 붙박이장'},
  {id:'powder',name:'파우더룸 수납장'},
  {id:'powder4',name:'침실 4 화장대'},
  // The 84A closet is specified in the finish schedule but absent from the drawing.
  {id:'closet',name:'침실 2 붙박이장',basicOnly:true},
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
  {id:'displayDecor',name:'장식장·팬트리 소품 (연출 예시)',basicOnly:true},
]

// Only offer switches for groups present on the selected sheet.
export function fixtureOptions(plan) {
  const ids=new Set(plan.fittings.map(f=>fixtureGroup(f.item)))
  if (plan.paid?.bedroom) ids.delete('closet')
  ids.add('electrical')
  if (ids.has('kitchen')) ids.add('overhead')
  if (ids.has('bath')) ids.add('vanity')
  if (plan.fittings.some(f=>f.display || (f.option==='kitchen' && f.item[0]==='storage')))
    ids.add('displayDecor')
  const labels=plan.key==='84B' && !plan.expanded
    ? {dress:'파우더룸 선반·옷걸이봉',powder:'드레스룸 수납장'} : {}
  if (plan.expanded) labels.powder=plan.key==='152'?'침실 1 화장대':
    ['192','197'].includes(plan.key)?'침실 4 화장대':'파우더룸 화장대'
  else if (['192','197'].includes(plan.key)) labels.powder='침실 4 파우더장'
  if (plan.rooms.some(r=>r.room==='드레스룸 1')) labels.dress='드레스룸 1 선반·옷걸이봉'
  return fixtures.filter(item=>ids.has(item.id)).map(item=>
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
  if (ids.has('kitchen') || kitchen) {
    ids.add('kitchen')
    ids.add('overhead')
  }
  const {fridge,dishwasher,hood,bidet}=plan.selection??{}
  if (fridge) ids.add('fridge')
  if (hood) ids.add('overhead')
  if (bidet || plan.selection?.lightBath) ids.add('bath')
  if (plan.selection?.lightBath) ids.add('vanity')
  if (cooktop || bowl || tap || dishwasher) ids.add('kitchen')
  if (powder) {
    ids.add('powder')
    if (plan.key==='152') ids.add('powder4')
  }
  if (air) ids.add('air')
  if (plan.selection?.lightLiving) ids.add('ceiling')
  return ids
}

export function shownForPlan(plan,shown,powerOnly=false) {
  if (powerOnly) return {electrical:true}
  const effective={...shown}
  for (const id of optionFixtures(plan)) effective[id]=true
  return effective
}

export const basicEquipment={id:'equipment',name:'월패드·스위치·주방 TV·전동건조대',basicOnly:true}
export const presets = [['basic','기본시공'],['plan','도면 기준'],['empty','모두 끄기']]

export function preset(mode,key) {
  // Keep the drawing preset intact for comparing plan symbols with the
  // supplied finish list. Some plans also draw paid bedroom storage.
  if (mode==='basic') {
    const shown={...preset('plan'),equipment:true,displayDecor:true}
    if (key==='84A') shown.closet=true
    if (['63','74','84A','84B','84C'].includes(key)) shown.closet3=false
    return shown
  }
  return Object.fromEntries([...fixtures,basicEquipment].map(({id,basicOnly})=>[id,mode==='plan' && !basicOnly]))
}
export const drawing = {shown:preset('plan')}

// Keep overhead cabinets with their supporting fixtures.
export function toggleItems(shown,items,on) {
  const next = {...shown}
  for (const item of items) next[item.id]=on
  // Dependencies precede their accessories in the list.
  if (on) {
    for (const {id,requires} of fixtures.toReversed()) if (requires && next[id]) next[requires]=true
  } else {
    for (const {id,requires} of fixtures) if (requires && !next[requires]) next[id]=false
  }
  return next
}
