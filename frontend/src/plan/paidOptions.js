import { counter, door, doubleDoor, gap, h, storageDoor, storage, v } from './wallGeometry.js'
import { kitchenOpening84A } from './slabFrames.js'

// Only the seven expanded layouts in data/타입별 유상옵션 평면도 have
// option drawings. The blue callouts on 99 and 113 are free alternatives.
const kitchen = {
  74:'복도 팬트리 축소와 조명형 유리 장식장',
  '84A':'팬트리 2를 개방형 장식장과 키큰장으로 변경',
  '84B':'조리대 연장과 쿡탑 이동',
  '84C':'현관 팬트리 확장과 팬트리 2 자리의 장식장·복도장',
  99:'알파룸을 주방과 통합하고 팬트리 2 확장',
  113:'아일랜드 확장과 조명형 유리 장식장',
}
const dress113 = [
  ['multi','드레스룸특화 1','멀티룸과 드레스룸'],
  ['wrap','드레스룸특화 2','파우더룸을 둘러싼 드레스룸'],
  ['split','드레스룸특화 3','파우더룸 양쪽에 드레스룸'],
]
const penthouseEntries={
  152:{horizontal:[[5500,10770]]},
  171:{vertical:[[11100,2900,4200,110,2980,4115]]},
  192:{horizontal:[[5360,20230],[5360,39560]]},
  197:{horizontal:[[5360,20230],[5360,41160]]},
}

export function paidOptions(typeId) {
  const key=typeId.split('-')[0]
  if (Object.hasOwn(penthouseEntries,key)) return [
    {id:'entry',name:'현관중문',note:'원슬라이딩'},
    {id:'dress',name:'드레스룸특화',note:['192','197'].includes(key)?'침실 4':'침실 1'},
    ...(key==='152'?[{id:'dress4',name:'드레스룸특화',note:'침실 4'}]:[]),
  ]
  if (key!=='63' && !Object.hasOwn(kitchen,key)) return []
  const groups=[{id:'entry',name:'현관중문',note:key==='63'||key==='74'?'신발장 옆 가벽 철거 · 3연동':'원슬라이딩'}]
  if (kitchen[key]) groups.push({id:'kitchen',name:'주방특화',note:kitchen[key]})
  if (key!=='113' && key!=='99') {
    const extra=key==='63'||key==='74'?'스터디룸':'멀티룸'
    groups.push({id:'bedroom',name:'침실특화',choices:[
      ['closet','붙박이장형','침실 3 붙박이장'],
      ['storage','수납강화형','침실 2 · 드레스룸 · '+extra],
    ]})
  }
  groups.push(key==='113' ? {id:'dress',name:'드레스룸특화',choices:dress113}
    : {id:'dress',name:'드레스룸특화',note:'파우더룸 통합 · 화장대와 조명 선반'})
  return groups
}

// Work on the fresh frame before wall matching and room partitioning.
// All measurements are estimates in the same unmirrored mm axes as the
// architectural plans (74 and 113 are reversed on the option sheets).
// Catalogue pp. 26, 42, 44. Direction is along the run, side is the face
// carrying a surface-mounted track. Both signs precede the unit reflection.
const screen=(a,b,style,panels,direction,side,returnDepth=0)=>[a,b,'screen',side,undefined,undefined,
  {style,panels,direction,returnDepth}]
const entry=(a,b,returnDepth=0)=>screen(a,b,'entry',1,1,1,returnDepth)
const divider=(a,b,direction)=>screen(a,b,'divider',2,direction)
const dressingDoor=(a,b,direction=-1,side=1)=>screen(a,b,'dress',1,direction,side)
const room=(name,x,y,font=255,label=name)=>({room:name,label,x,y,font})
function replaceRooms(plan,names,...rooms) {
  plan.rooms=[...plan.rooms.filter(r=>!names.includes(r.room)),...rooms]
}
function removeStorage(frame,...ids) {
  const keep=([kind,,,,,id])=>kind!=='storage' || !ids.includes(id)
  frame.fittings=frame.fittings.filter(keep)
  if (frame.optional) frame.optional=frame.optional.filter(keep)
}
function horizontal(frame,axis) {
  return frame.runs.find(r=>!r.vertical && r.axis===axis && r.slots.length)
}

function entryDoor({key,frame}) {
  if (key==='84B') {
    const run=frame.runs.find(r=>r.vertical && r.axis===3910)
    run.slots[0]=entry(5280,6450)
    return
  }
  const penthouse=penthouseEntries[key]
  if (penthouse) {
    for (const [axis,start] of penthouse.horizontal??[]) {
      const matches=([a,,kind])=>a===start && kind==='gap'
      const run=frame.runs.find(r=>!r.vertical && r.axis===axis && r.slots.some(matches))
      const i=run.slots.findIndex(matches)
      const [a,b]=run.slots[i]
      // In 192/197 the casing at the common entrance projects past the
      // corridor cabinet. Keep the parked leaf clear of that corner.
      run.slots[i]=entry(a,b,start===20230?34:0)
    }
    // The track in 171-P clears the projecting shoe cabinet return at X 10900.
    for (const [axis,start,end,depth,a,b] of penthouse.vertical??[])
      frame.runs.push(v(axis,start,end,depth,screen(a,b,'entry',1,1,-1,axis-10900)))
    return
  }
  const axis={63:4040,74:4920,'84A':5250,'84C':6540,99:5250,113:5660}[key]
  const run=horizontal(frame,axis)
  const i=run.slots.findIndex(slot=>slot[2]==='gap')
  const [a,b]=run.slots[i]
  // In the two compact layouts the stack takes the place of the short
  // wall across the end of the shoe cabinet, clearing the passage.
  if (key==='63') run.slots[i]=screen(1820,b,'entry',3,-1)
  else if (key==='74') {
    frame.runs=frame.runs.filter(r=>!(r.vertical && r.axis===4050 && r.start===2850))
    run.slots[i]=screen(a,4430,'entry',3,1)
  } else run.slots[i]=entry(a,b)
}

const wardrobes={
  63:storage('closet3',30,5250,1700,5900),
  74:storage('closet3',30,6100,1690,6760),
  '84A':storage('closet3',30,6450,1870,7110),
  '84B':storage('closet3',3675,0,4520,1900,'right'),
  '84C':storage('closet3',60,7750,1870,8410),
}

function bedroom(plan,mode) {
  const {key,frame}=plan
  if (mode==='closet') {
    removeStorage(frame,'closet3')
    frame.fittings.push(wardrobes[key])
    return
  }
  removeStorage(frame,'closet','closet2','closet3')
  const add=(...args)=>frame.fittings.push(storage('dressExtra',...args))
  const split=(x,y,dx,dy)=>replaceRooms(plan,['침실 2','침실 3'],
    room('침실 2',x,y,306),room('침실 2 드레스룸',dx,dy,195,'드레스룸'))
  if (key==='84B') {
    frame.runs=frame.runs.filter(r=>!(r.vertical ? r.axis===5080 && r.start===3185 : r.axis===3185))
    frame.runs.push(
      v(5080,0,2220,100,storageDoor(650,1530,1)),h(2220,3820,5080,100),
      h(3490,5080,8230,100),v(5080,3490,7655,100,divider(3830,6010,-1),doubleDoor(6600,7390,-1)))
    add(3675,0,4270,2220)
    add(4270,0,5080,480)
    add(4270,1770,5080,2220)
    split(6530,1700,4570,1130)
    plan.rooms.push(room('멀티룸',6510,4820,306))
    return
  }

  const compact=key==='63'||key==='74'
  const [left,a,b]=[key==='84C'?60:30,...plan.spec.x.slice(1,3)]
  const top={63:5250,74:6100,'84A':6450,'84C':7750}[key]
  const end=plan.height-125
  const hall=horizontal(frame,top)
  // 63/74 share the study with bedroom 2. The 84 layouts instead open
  // the multi-room to the corridor, with a solid bedroom partition.
  hall.slots=hall.slots.slice(0,1)
  frame.runs=frame.runs.filter(r=>!(r.vertical && r.axis===a && r.start===top))
  if (compact) {
    const z=top+1340
    frame.runs.push(v(a,top,z,100),h(z,a,b,100,storageDoor(a+770,a+1660,1)),
      v(a,z,end,100,divider(z+110,end-130,1)))
    add(a,top,b,top+455)
    add(a,top+455,a+435,z)
    add(b-460,top+455,b,z)
    split(1420,top+2080,(a+b)/2,top+805)
    plan.rooms.push(room('스터디룸',(a+b)/2,z+1030,292))
  } else {
    const z=top+1060, right=2100
    hall.slots=[door(2510,3410,1,true),divider(3600,b-125,-1)]
    frame.runs.push(v(right,top,z,100),h(z,left,right,100,storageDoor(left+660,left+1510,1)),
      v(3530,top,end,110))
    add(left,top,right,top+405)
    add(left,top+405,left+450,z)
    add(right-435,top+405,right,z)
    split(1710,top+2180,left+1100,top+670)
    plan.rooms.push(room('멀티룸',4750,top+1920,302))
  }
}

function dressing(plan,mode) {
  const {frame,key}=plan
  removeStorage(frame,'dress')
  if (key==='113') return dressing113(plan,mode)
  // Catalogue p. 44 (74, 84A). The illuminated run meets the vanity
  // on the bedroom side of the old divider. 84B has it on the left.
  const [,x,z,w]=frame.fittings.find(item=>item[5]==='powder')
  if (key==='84B') {
    frame.runs=frame.runs.filter(r=>r.vertical || r.axis!==9190)
    const entrance=horizontal(frame,10400)
    const [a,b]=entrance.slots[0]
    entrance.slots=[dressingDoor(a,b,1)]
    frame.fittings.push(storage('dress',-80,6615,1980,7090),
      storage('dress',x,7090,x+w,z),storage('dress',1510,7090,1980,9170,'left'))
    replaceRooms(plan,['파우더룸','드레스룸 1'],room('드레스룸 1',1040,8480,220))
    return
  }
  const [left,back,divider,end,shortEnd]={
    63:[11300,1100,2980,4110,2600],74:[12300,1100,3540,4920,3150],
    '84A':[12240,100,3930,5250,3410],'84C':[12420,2770,5200,6500,4740],
    99:[13340,100,3650,5250,3220],
  }[key]
  const right=plan.width
  frame.runs=frame.runs.filter(r=>r.vertical || r.axis!==divider)
  // With the powder room open, the 99 dressing wall reaches the bath jamb.
  if (key==='99') frame.finishes.find(f=>f.vertical && f.axis===left).end=4430
  const wall=horizontal(frame,end)
  wall.slots=wall.slots.map(([a,b,...rest])=>a>left ? dressingDoor(a,b) : [a,b,...rest])
  frame.fittings.push(storage('dress',left,back,left+460,shortEnd),
    storage('dress',x,back,right,z,'left'))
  replaceRooms(plan,['파우더룸','드레스룸'],room('드레스룸',(left+right)/2-40,(back+end)/2))
}

function dressing113(plan,mode) {
  const {frame}=plan
  removeStorage(frame,'powder')
  const wall=horizontal(frame,5660)
  wall.slots=wall.slots.filter(([a])=>a<14780)
  frame.runs=frame.runs.filter(r=>!(r.vertical ? r.axis===15915 : r.axis===3900))
  const add=(...args)=>frame.fittings.push(storage(...args))
  const rooms=[]
  if (mode==='split') {
    wall.slots.push(gap(14980,15790),storageDoor(16420,17260,-1))
    frame.runs.push(v(15915,5660,10740,140),h(3650,14780,17900,110,storageDoor(16420,17260,1)))
    rooms.push(room('드레스룸 1',16850,8040),room('드레스룸 2',16200,2260),
      room('파우더룸',16600,4660))
    add('dress2',14780,970,15250,3120)
    add('dress2',17370,970,17900,3650,'left')
    // Catalogue p. 10, reversed. The stone counter is on the outside
    // wall, with the glass display along the new dressing-room partition.
    add('powder',14780,3650,16200,4150,'down')
    add('powder',17370,3900,17900,5660,'left')
    add('dress',17370,5660,17900,10740,'left')
  } else {
    const multi=mode==='multi'
    const top=multi?3650:2530
    // The vanity sits in a recess behind the bedroom jamb. Its front
    // lines up with the door so both ends of the passage stay clear.
    const rear=16400
    wall.end=rear
    // In the 113 tour the slatted door faces the vanity. The adjacent
    // pair opens into the long dressing aisle, perpendicular to it.
    wall.slots.push(dressingDoor(14980,15790))
    frame.runs.push(v(15915,5660,10740,120,storageDoor(5780,6620,1)),
      v(rear,top,5660,120),
      h(top,14780,multi?17900:rear,110,multi?gap(14930,15800):storageDoor(14930,15800,1)))
    rooms.push(room('드레스룸',16840,7290),room('파우더룸',15360,top+940,200))
    if (multi) {
      rooms.push(room('멀티룸',16380,2240,306))
      add('dress',rear,top,17370,4110)
    } else {
      // The short shelf ends before the opening to the powder room.
      add('dress',14780,970,15230,top-600)
    }
    add('dress',17370,multi?top:970,17900,10740,'left')
    add('powder',15855,top,rear,multi?5660:4640,'left')
  }
  add('dress',15915,mode==='split'?5660:6710,16370,10740)
  replaceRooms(plan,['드레스룸','침실 2','파우더룸'],...rooms)
}

// Catalogue pp. 11–14. In the penthouses the order of the room labels
// differs from the bedroom they serve. Preserve the exterior, bathroom
// and plant-room access and only move the internal closet divider.
function penthouseDressing(plan) {
  const {key,frame,paid}=plan
  const remove=(vertical,axis)=>{ frame.runs=frame.runs.filter(r=>r.vertical!==vertical || r.axis!==axis) }
  function slider(axis,start,direction) {
    const run=frame.runs.find(r=>r.axis===axis && r.slots.some(s=>s[0]===start))
    run.slots=run.slots.map(([a,b,...rest])=>a===start?dressingDoor(a,b,direction):[a,b,...rest])
  }
  // Face the illuminated shelves towards the aisle, including short returns.
  for (const item of frame.fittings) {
    const [kind,x,z,w,d,id,front]=item
    if (kind!=='storage' || front || !id.startsWith('dress')) continue
    if (id==='dress3' ? !paid.dress4 : !paid.dress) continue
    if (key==='152' && (z===5020 || (id==='dress2' && x===27950))) item[6]=w>d?'up':'left'
    if (key==='171' && x===30600) item[6]='left'
    if (key==='192' && x===49570) item[6]='left'
    if (key==='197' && z===3980) item[6]='up'
  }
  if (paid.dress4) {
    remove(true,19770)
    slider(20990,3730,-1)
  }
  if (!paid.dress) return
  if (key==='192') {
    remove(false,4140)
    slider(5360,48380,-1)
  } else if (key==='197') {
    remove(true,44940)
    slider(46180,3500,1)
  } else {
    const type152=key==='152'
    const start=type152?5500:5250, end=type152?6830:6610
    const lower=type152?26590:29200
    frame.runs=frame.runs.filter(r=>r.vertical || r.axis!==end || r.start!==lower)
    // Keep the bedroom side flush with the wall the leaf slides along.
    const depth=frame.runs.find(r=>r.vertical && r.axis===lower && r.start===end).depth
    frame.runs.push(v(lower,start,end,depth,dressingDoor(start+85,end-85,1,-1)))
    replaceRooms(plan,['파우더룸'])
  }
}

function specialKitchen(plan) {
  const {key,frame}=plan
  const tops=frame.fittings.filter(item=>item[0]==='counter')
  const hob=frame.fittings.find(item=>item[0]==='hob')
  if (key==='99') {
    // The alpha room becomes part of the kitchen and pantry 2 gains depth.
    frame.runs=frame.runs.filter(r=>!(r.vertical ? r.axis===7410 : r.axis===3020))
    frame.runs.find(r=>r.vertical && r.axis===6200).start=2450
    frame.runs.push(h(2450,4460,6200,115))
    replaceRooms(plan,['알파룸'])
    // 99 paid floor plan inset: a freestanding island below the rear
    // counter. Keep the room annotation in the aisle on the dining side.
    Object.assign(plan.rooms.find(r=>r.room==='주방'),{x:8390,y:4050})
    removeStorage(frame,'pantry2')
    frame.fittings.push(storage('pantry2',4460,2450,6200,2740),
      storage('pantry2',4670,2790,5050,5250),storage('pantry2',5050,4890,6200,5250))
    // Keep the worktops below the sink and hob symbols in SVG paint order.
    frame.fittings=[counter(4460,100,10680,1090),counter(4460,1090,5170,2450,'wall','right'),
      counter(7000,2140,9700,3070,'island','up'),
      ...frame.fittings.filter(([kind])=>kind!=='counter')]
    hob.splice(1,3,7350,675,0)
  } else if (key==='113') {
    tops[1].splice(1,4,8080,2120,2600,870)
    hob[1]=7870
  } else if (key==='84B') {
    tops[1].splice(1,4,6740,9850,3810,910)
    tops[0][4]=9850-tops[0][2]
    hob[1]=8730
  } else if (key==='84C') {
    tops[1].splice(1,4,8080,2980,3550,850)
    hob[1]=10690
    horizontal(frame,6540).end=6160
    frame.runs=frame.runs.filter(r=>r.vertical ? ![5560,7060].includes(r.axis) : r.axis!==4660)
    frame.runs.push(v(6160,4520,6540,110))
    removeStorage(frame,'pantry1','pantry2')
    frame.fittings.push(storage('pantry1',5780,4520,6160,6515,'left'),
      storage('pantry1',4780,4520,5780,4790,'down'),
      storage('hall',4780,6080,5780,6540,'down'),
      storage('tall',6160,4660,6690,6520,'right'))
    replaceRooms(plan,['팬트리 1','팬트리 2'],room('팬트리 1',5420,5850,225))
  } else {
    const compact=key==='74'
    const last=tops.at(-1)
    last[3]=(compact?8500:8760)-last[1]
    last[6]='up'
    hob[2]=compact?1850:1910
    if (compact) {
      const pantryWall=frame.runs.find(r=>r.vertical && r.axis===6410)
      pantryWall.end=3390
      frame.runs.push(v(6120,3390,4920,110))
      removeStorage(frame,'pantry2')
      frame.fittings.push(storage('pantry2',4480,3390,6120,3720),
        storage('pantry2',4480,3720,4800,4810),storage('pantry2',5820,3720,6120,4810),
        storage('tall',6120,2910,6760,4860,'right'))
    } else {
      frame.runs=frame.runs.filter(r=>!(r.vertical && r.axis===5210 && r.start===3330))
      removeStorage(frame,'pantry2')
      frame.fittings.push(storage('tall',4260,3370,kitchenOpening84A,5210,'right'))
      replaceRooms(plan,['팬트리 2'])
    }
  }
}

export function applyPaidOptions(plan,selection) {
  const paid={}
  if (plan.expanded && selection) {
    for (const {id,choices} of paidOptions(plan.key)) {
      const value=selection[id]
      if (choices ? choices.some(([v])=>v===value) : value===true) paid[id]=value
    }
  }
  plan.paid=paid
  if (paid.kitchen) specialKitchen(plan)
  if (paid.bedroom) bedroom(plan,paid.bedroom)
  if (paid.dress || paid.dress4) {
    if (Object.hasOwn(penthouseEntries,plan.key)) penthouseDressing(plan)
    else dressing(plan,paid.dress)
  }
  if (paid.entry) entryDoor(plan)
}

// Mark just the fittings installed by each option. Both views can then
// distinguish these from the ordinary furniture visibility switches.
export function fittingOption(plan,[kind,,,,,id]) {
  const {paid,key}=plan
  if (paid.kitchen && ['counter','sink','hob'].includes(kind)) return 'kitchen'
  if (kind!=='storage') return
  if (plan.selection?.kitchen && (id==='tall' || id===kitchenPantries[key]?.shelf ||
      (id==='hall' && key==='84C'))) return 'kitchen'
  if (plan.selection?.wardrobeMove && ['closet2','closet3','closet4'].includes(id)) return 'wardrobeMove'
  if (paid.bedroom && ['closet3','dressExtra'].includes(id)) return 'bedroom'
  if (paid.dress && id==='powder') return 'dress'
  if (Object.hasOwn(penthouseEntries,key)) {
    if (paid.dress4 && (id==='dress3' || id==='powder4')) return 'dress4'
    if (paid.dress && (id==='dress2'||(id==='dress' && ['152','171'].includes(key)))) return 'dress'
    return
  }
  if (paid.dress && (id==='dress' || (key==='113' && id==='dress2'))) return 'dress'
}

// The hall and kitchen have other doors on the same wall. Identify the
// pantry opening by its jamb as well as the axis. Panel ends are in mm.
const kitchenPantries={
  '74': {shelf:'pantry2',axis:4920,jamb:5030,ends:[4480,6470]},
  '84A':{shelf:'pantry3',axis:3330,jamb:5280,ends:[kitchenOpening84A,6215]},
  '84C':{shelf:'pantry1',axis:4780,jamb:4800,ends:[4625,6480]},
  '99': {shelf:'pantry2',axis:6200,jamb:3730,ends:[2450,5250]},
  '113':{shelf:'kitchenPantry',axis:7190,jamb:1160,ends:[1070,2710]},
  '171':{shelf:'pantry2',axis:3310,jamb:780,ends:[130,2180]},
  '192':{shelf:'pantry2',axis:5360,jamb:27290,ends:[26650,28680]},
  '197':{shelf:'pantry2',axis:5360,jamb:27290,ends:[26650,28680]},
}

// 84A includes the fitted kitchen front as standard. Its 16 mm panels
// sit 5 mm off the wall, including under any electrical plates.
export const pantryProjection=21
export function furnishedOpening(plan,o) {
  const front=kitchenPantries[plan.key]
  if (o.paired && front?.axis===o.axis && front.jamb===o.start &&
      (plan.key==='84A' || plan.selection?.kitchen)) return {...o,pantry:front}
  if (o.kind==='slide' && plan.selection?.fridge && o.vertical && ((plan.key==='152' && o.axis===7560) ||
      (plan.key==='171' && o.axis===6880))) return {...o,kind:'gap'}
  return o
}

// Kitchen catalogue pp. 28–29. Distances along the cabinet run are taken
// from its clipped edges. The side modules and display widths are estimates.
export function kitchenDisplay(key,{item,rings,option}) {
  if (option!=='kitchen' || item[5]!=='tall') return
  const vertical=item[6]==='right'
  const axis=vertical?1:0
  const along=rings[0].map(p=>p[axis]), normal=rings[0].map(p=>p[1-axis])
  const front=Math.max(...normal)
  // A return in 171-P leaves a narrow scribe at the end of the run.
  const start=Math.min(...along.filter((_,i)=>normal[i]<front-30))
  const length=Math.max(...along)-start
  if (length<1000) return
  const depth=front-Math.max(...normal.filter(v=>v<front-30))
  const [style,left,right]=({
    '74':['glass',26,26],
    '84A':['open',335,335],
    '84C':['open',260,455],
    '113':['flap',470,470],
    '152':['glass',320,320],
  })[key] ?? ['flap',510,510]
  const display={vertical,start,length,front,depth,style,left,right}
  if (key==='84A') {
    // The cabinet fills the former pantry. Keep the lit recess shallow
    // and allow for the projecting fronts inside the corridor wall line.
    display.bodyDepth=depth
    display.depth=445
    display.frontInset=25
  }
  return display
}

// Retain all source coordinates and counts. Regroup marks in converted
// rooms, including marks on a wall that no longer has its old room name.
export function optionOutlets({key,paid,electrical},locate) {
  if (!electrical || !paid) return electrical
  const affected={}
  if (paid.bedroom==='storage') {
    affected['침실 3']='침실 2'
    affected['침실 2']=key==='63'||key==='74'?'스터디룸':'멀티룸'
  }
  if (key==='99' && paid.kitchen) affected['알파룸']='주방'
  if (key==='84A' && paid.kitchen) affected['팬트리 2']='주방'
  if (key==='84C' && paid.kitchen) affected['팬트리 2']='팬트리 1'
  if (paid.dress) {
    affected['파우더룸']=({ '84B':'드레스룸 1',152:'드레스룸 2',171:'드레스룸 1',
      192:'드레스룸 2',197:'드레스룸 2' })[key]??'드레스룸'
    if (key==='113') {
      affected['드레스룸']=paid.dress==='split'?'드레스룸 1':'드레스룸'
      affected['침실 2']=({multi:'멀티룸',wrap:'드레스룸',split:'드레스룸 2'})[paid.dress]
      affected['파우더룸']='파우더룸'
    }
  }
  if (!Object.keys(affected).length) return electrical
  function reassign(mark) {
    if (!affected[mark.room]) return mark
    const name=locate(mark.x,mark.y)?.names[0] ?? affected[mark.room]
    return {...mark,room:name,location:'기본 설치 예정도 기준 · 옵션 적용 후 위치 미확인'}
  }
  return Object.fromEntries(Object.entries(electrical).map(([group,marks])=>[group,marks.map(reassign)]))
}
