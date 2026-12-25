import { electricalFor } from '../plan/electrical.js'
import { socketSpecs } from '../plan/model.js'
import { wallPanel } from '../plan/optionLayout.js'
import { furnishedOpening, pantryProjection } from '../plan/paidOptions.js'
import { clearAt, insideRing, roomAt } from './movement.js'
import { counterFaces, deviceFaces, roomFaces } from './roomSurfaces.js'

// 171 평면도.pdf, p.3 EP-B1-020. Approximate centres from the expanded
// electrical sheet, registered to the 31,180 × 10,485 mm apartment axes.
const old171 = [
  ['거실','multimedia',3210,6880],['거실','media',8500,8250],
  ['침실 1','media',24310,7040],['침실 1','data',26770,5380],
  ['침실 2','media',15080,6740],['침실 2','data',13620,7920],
  ['침실 3','media',19030,6740],['침실 3','data',20430,7920],
  ['침실 4','media',21760,5110],['침실 4','data',23250,3500],
  ['알파룸','general',23600,3370],['알파룸','general',25780,2690],
  ['파우더룸','general',30800,6440],['팬트리 1','panel',13860,2950],
  ['욕실 1','B',17790,3730],['욕실 2','B',9290,3030],['욕실 3','B',29150,2960],
  ['다용도실','BO',2310,450],['다용도실','F',2310,1940],
  ['주방','G',2710,2940],['주방','G',4400,2940],['주방','G',7620,2900],['주방','G',7620,4360],
  ['보조주방','data',5360,290],['보조주방','general',7340,290],['보조주방','D',7790,290],
]

// The east suite of 197-P changes orientation. Only use 192-P's marks
// in the shared footprint. These east-suite positions are examples.
const east197 = [
  ['드레스룸 2','revision',43100,2730],['드레스룸 2','revision',45700,4300],
  ['욕실 4','B',46020,6020],['침실 4','general',46330,5150],
  ['침실 4','revision',46700,2750],['침실 4','revision',49500,7480],
  ['침실 4','revision',46410,6290],['침실 4','data',49460,3650],['침실 4','media',46330,5660],
]

function marks(plan) {
  const point=([room,kind,x,y])=>({room,kind,x,y})
  if (plan.key==='171') return old171.map(point)
  if (plan.key==='197') return [
    ...Object.values(electricalFor('192')).flat().filter(m=>m.x<36000),
    ...east197.map(point),
  ]
  return Object.values(plan.electrical).flat()
}

export function powerSource({key,expanded}) {
  if (key==='197') return '197-P 전기 도면 없음 · 192-P 참고 추정'
  if (!expanded) return '비확장형 전기 도면 없음 · 확장형 참고 추정'
  if (key==='171') return '171-P 구도면 EP-B1-020 기준 추정'
  return '수정 콘센트 설치 예정도 기준 추정'
}

// Start in front of the plate, then step back or sideways past cabinets
// and door leaves. A narrow pantry may only be visible from its doorway.
export function powerView(plan,point,obstacles) {
  const {x,z,face,elevation,room}=point
  const {vertical,side}=face
  const region=plan.rooms.find(r=>r.room===room)
  const ring=region.rings.find(r=>insideRing(r,vertical?x+side*180:x,vertical?z:z+side*180))
  function pose(a,b,y) {
    if (!ring || !insideRing(ring,a,b) || !clearAt(a,b,obstacles)) return
    return {x:a,z:b,y,yaw:Math.atan2(x-a,b-z),pitch:Math.atan2(elevation-y,Math.hypot(a-x,b-z))}
  }
  // An open leaf can hide the plate even when the eye itself is clear.
  // Test separation on X, Z and the normal to the line of sight.
  function clearSight(a,b) {
    const dx=a-x,dz=b-z
    return obstacles.every(([l,t,w,d])=>{
      if (l>Math.max(x,a) || l+w<Math.min(x,a) || t>Math.max(z,b) || t+d<Math.min(z,b)) return true
      return Math.abs((l+w/2-x)*dz-(t+d/2-z)*dx)>(w*Math.abs(dz)+d*Math.abs(dx))/2
    })
  }
  let fallback
  for (const depth of [720,940,530,1170,370,1450,235]) {
    for (const shift of [0,160,-160,330,-330,510,-510]) {
      const a=x+(vertical?side*depth:shift), b=z+(vertical?shift:side*depth)
      const view=pose(a,b,Math.min(1580,elevation+220))
      if (!view) continue
      if (clearSight(a,b)) return view
      fallback??=view
    }
  }
  // Keep a usable viewpoint for outlets behind furniture the user can hide.
  return fallback
}

function targetRoom(plan,{room,x,y}) {
  if (room==='주방' && plan.key==='113' && plan.expanded && y<2710) return '조리대'
  if (plan.key==='171' && room==='파우더룸' && plan.paid.dress) return '드레스룸 1'
  if (plan.expanded) return room
  if (room==='다용도실') return plan.spec?.terraces?
    (['192','197'].includes(plan.key)?'발코니 5':'발코니 4'):'발코니 2'
  if (room==='보조주방') return '주방'
  if (plan.key==='171' && room==='주방' && x<4960) return '거실 안쪽'
  if (plan.key==='84B' && room==='파우더룸') return '드레스룸'
  if (plan.rooms.some(r=>r.room===room)) return room
  // A former pantry or dressing room can become part of the next room.
  // Do not transfer media terminals of a removed bedroom to a balcony.
  if (room!=='알파룸') return roomAt(plan,x,y)
}

// The drawing marks sit off the wall for readability. Match the room
// side of a solid wall, never a door, window, railing or virtual boundary.
export function powerPoints(plan,faces=roomFaces(plan)) {
  const walls=deviceFaces(plan,faces).filter(f=>!f.rail && !f.threshold)
  const tiles=counterFaces(plan,walls)
  const front=plan.geometry.openings.map(o=>furnishedOpening(plan,o)).find(o=>o.pantry)
  const result=[]
  for (const mark of marks(plan)) {
    const {kind,x,y}=mark
    const room=targetRoom(plan,mark)
    const spec=socketSpecs[kind]
    const panel=kind==='panel'
    const width=panel?360:kind==='multimedia'?286:spec.data?176:spec.power===2?128:86
    const height=panel?470:86
    const kitchen=/주방|조리대/.test(room)
    const elevation=spec.height ?? (panel?1540:kitchen && spec.data?1160:room==='파우더룸'?1000:300)
    let best
    for (const face of walls) {
      if (face.room!==room && !(room==='주방' && face.room==='거실')) continue
      const {vertical,axis,side,start,end}=face
      const border=width/2+36
      // The former pantry becomes an alpha room. Keep the outlet clear
      // of its inward-swinging leaf on the lower wall.
      const behindDoor=plan.key==='84B' && !plan.expanded && room==='알파룸' && !vertical && side<0
      const low=(behindDoor?Math.max(start,5900):start)+border, high=end-border
      if (high<low) continue
      const along=vertical?y:x
      const same=f=>f.axis===axis && f.vertical===vertical && f.side===side
      const occupied=result.filter(p=>same(p.face) && Math.abs(p.elevation-elevation)<(height+p.height)/2+10)
      const gap=p=>(p.width+width)/2+28
      const targets=[along,...occupied.flatMap(p=>[p.u-gap(p),p.u+gap(p)])]
      for (const target of targets) {
        let u=Math.max(low,Math.min(high,target))
        // In the extended 99 kitchen the former alpha-room outlets land
        // on the fixed front beside the pantry door. Keep each plate on it.
        const paneled=front && front.vertical===vertical && front.side===side &&
          axis===front.axis+side*front.depth/2 && u>=front.pantry.ends[0] && u<=front.pantry.ends[1]
        if (paneled) {
          const [left,right]=front.pantry.ends
          u=Math.max(left+width/2+5,Math.min(right-width/2-5,u))
          if (u<low || u>high) continue
        }
        if (occupied.some(p=>Math.abs(p.u-u)<gap(p))) continue
        const distance=Math.hypot(u-along,axis-(vertical?x:y))
        if (best && distance>=best.distance) continue
        // The floor boundary between the 84B kitchen and living room cuts
        // through the counter. Use the space in front of the wall.
        const probe=axis+side*200
        if (roomAt(plan,vertical?probe:u,vertical?u:probe)!==room) continue
        const splash=elevation>908 && elevation<1550 && tiles.some(t=>same(t) && u>=t.start && u<=t.end)
        const finish=wallPanel(plan,face)
        const offset=paneled?pantryProjection:splash?17:finish && finish!=='living'?12:face.art?9:2
        const n=axis+side*(offset+16)
        best={room,kind,face,u,width,height,elevation,offset,distance,x:vertical?n:u,z:vertical?u:n}
      }
    }
    if (best) result.push(best)
  }
  return result
}
