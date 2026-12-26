import { entryDrive } from '../plan/applianceSpecs.js'
import { ceilingHeightFor } from '../plan/ceilingLayout.js'
import { clearAt, fridgeView, roomAt } from './movement.js'
import { openingProfile } from './structure.js'

// Return the same local pose as the room selector, plus the vertical
// angle for a close-up. Keep the viewer in a clear aisle on either hand.
export function applianceView(plan,boxes,id,room) {
  if (id==='fridge') return fridgeView(plan,boxes)
  const {cooking,dishwasher,air,ceiling}=plan.installation
  const top=ceilingHeightFor(plan)
  function view(vertical,side,u,face,target,height,aim,angle,distances,offsets,rooms) {
    const point=(a,b)=>vertical?[b,a]:[a,b]
    for (const gap of distances) for (const delta of offsets) {
      const [x,z]=point(u+delta,face+side*gap)
      if (!clearAt(x,z,boxes) || !rooms.includes(roomAt(plan,x,z))) continue
      return [x,z,...point(u,target),height,aim,angle]
    }
  }
  const kitchen=['주방','거실','보조주방','주방 조리대','조리대']
  if (id==='curtains') {
    const tracks=plan.installation.glazing.filter(g=>g.track && g.room==='거실')
    for (const {opening:o,side} of tracks.sort((a,b)=>b.opening.end-b.opening.start-(a.opening.end-a.opening.start))) {
      const motor=o.axis+side*(o.depth/2+110)
      const pose=view(o.vertical,side,o.start+96,motor,motor,top-510,top-112,39,
        [715,565,440],[520,310,800,155],['거실'])
      if (pose) return pose
    }
    return
  }
  if (id==='closer') {
    for (const o of plan.installation.entries) {
      const {edge}=entryDrive(o), [,head]=openingProfile(o,plan)
      const offset=o.hingeEnd?-1:1
      const pose=view(o.vertical,edge.side,(edge.start+edge.end)/2,o.axis,o.axis+edge.side*90,1640,head-100,40,
        [795,695,590],[offset*250,offset*145,0,-offset*165],['현관','부현관'])
      if (pose) return pose
    }
    return
  }
  if (id==='dishwasher' && dishwasher) {
    const {run:{vertical,side,start,face},offset,width}=dishwasher
    return view(vertical,side,start+offset+width/2,face,face,740,475,58,
      [915,820,690,540],[145,-145,0,320,-320],kitchen)
  }
  if (id==='air' || id==='fan' || id==='ventilation') {
    const fan=id==='fan'
    const unit=id==='air'?(room?air.find(a=>a.room===room):air[0]):
      ceiling.find(a=>a.kind===(fan?'fan':'diffuser') && a.room===(fan?'욕실 1':'거실'))
    if (!unit) return
    const vertical=unit.d>unit.w
    const [u,face]=vertical?[unit.z,unit.x]:[unit.x,unit.z]
    const reach=id==='air'?650:vertical?-415:415
    const spaces=unit.room==='식당'?['주방']:[unit.space??unit.room]
    return view(vertical,1,u,face,face,top-(id==='air'?1040:715),top-35,id==='air'?46:38,
      [reach,-reach,295,-295,125,-125],[0,210,-210,425,-425],spaces)
  }
  if (id==='bidet') {
    for (const {item:[kind,x,z,angle]} of plan.fittings) {
      if (kind!=='wc') continue
      const vertical=Math.abs(angle)!==90
      const side=angle===180 || angle===-90?-1:1
      const [u,wall]=vertical?[z,x]:[x,z]
      const pose=view(vertical,side,u,wall,wall+side*340,1030,335,53,
        [1130,975,875],[320,-320,140,-140,0],['욕실 1'])
      if (pose) return pose
    }
    return
  }
  if (!cooking) return
  const {vertical,side,face,x,z}=cooking
  const u=vertical?z:x,center=vertical?x:z
  if (id==='cooktop') return view(vertical,side,u,face,center,1490,916,45,
    [245,330,470],[0,95,-95],kitchen)
  if (id==='oven') return view(vertical,side,u,face,face,765,566,44,
    [810,695,540],[155,-155,0,310,-310],kitchen)
  if (id==='hood') return view(vertical,side,u,face,center,1280,1730,58,
    [760,600,475],[-230,230,0],kitchen)
}
