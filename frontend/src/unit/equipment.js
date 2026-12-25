import { paint as p } from './geometry.js'
import { devices, mountDevice } from './homeDevices.js'
import { counterFaces, deviceFaces, facing } from './roomSurfaces.js'
import { insideRing } from './movement.js'
import { wallPanel } from '../plan/optionLayout.js'

// The TV sits on a solid backsplash near the sink. Prefer the rear wall
// over a counter end, with clearance from the faucet and burners.
function kitchenTV(plan,tiles,sockets) {
  const {elevation,width,height}=devices.tv
  const [,x,z,vertical]=plan.fittings.find(f=>f.item[0]==='sink').item
  const [,hx,hz]=plan.fittings.find(f=>f.item[0]==='hob').item
  let best
  for (const face of tiles) {
    const margin=width/2+53
    for (let u=face.start+margin;u<=face.end-margin;u+=60) {
      const a=face.vertical?face.axis:u, b=face.vertical?u:face.axis
      const distance=Math.hypot(x-a,z-b)
      if (Math.hypot(hx-a,hz-b)<730 || Math.abs((face.vertical?z:x)-u)<300) continue
      if (sockets.some(p=>Math.abs(p.elevation-elevation)<(p.height+height)/2+10 &&
        Math.hypot(p.x-a,p.z-b)<(p.width+width)/2+30)) continue
      const score=distance+(face.vertical===!!vertical?0:750)
      if (!best || best.score>score) best={face,u,score}
    }
  }
  if (best) return {face:best.face,u:best.u,device:devices.tv,offset:17}
}

// The list names rooms, not device coordinates. Use exposed wall runs
// and avoid door openings, storage, glazing and the tiled TV wall.
function wallControls(plan,faces,tiles) {
  const controls=[]
  const cabinets=plan.fittings.filter(f=>f.item[0]==='storage').flatMap(f=>f.rings)
  for (const {room} of plan.rooms) {
    if (!/^(거실|현관|부현관|침실 \d+)$/.test(room)) continue
    const pad=room==='거실'
    const device=pad?devices.pad:room.endsWith('현관')?devices.entry:devices.bedroom
    const {width}=device
    const candidates=faces.filter(f=>f.room===room && !f.art && !f.threshold && !f.rail &&
      f.end-f.start>=width+100)
    // Prefer short jamb returns. On a long run, use the end near the entry.
    const corridor=plan.rooms.find(r=>r.room==='복도')
    const distance=f=>{
      const u=(f.start+f.end)/2
      return Math.hypot((f.vertical?f.axis:u)-corridor.x,(f.vertical?u:f.axis)-corridor.y)
    }
    candidates.sort((a,b)=>pad && corridor?distance(a)-distance(b):a.end-a.start-(b.end-b.start))
    let placed=false
    for (const face of candidates) {
      // In 84B the kitchen return continues onto the living-room wall.
      // Keep the entire housing beyond the backsplash and wall cabinets.
      const runs=tiles.filter(t=>t.vertical===face.vertical && t.axis===face.axis && t.side===face.side)
      const starts=[face.start+52,...runs.map(t=>t.end+100),face.end-width-52]
      for (const u of starts) {
        if (u<face.start+50 || u+width>face.end-50) continue
        if (runs.some(t=>u<t.end+100 && u+width>t.start-100)) continue
        const [x,z,w,d]=facing(face,u,width,32)
        if (cabinets.some(r=>insideRing(r,x+w/2,z+d/2))) continue
        const panel=wallPanel(plan,face)
        controls.push({face,u:u+width/2,device,offset:panel && !face.sofa?12:2})
        placed=true
        break
      }
      if (placed) break
    }
  }
  return controls
}

function dryingRack(roof,plan) {
  const room=plan.rooms.find(r=>plan.spec?.terraces?r.room==='다용도실':r.room.includes('발코니'))
  if (!room) return
  const {x,y:z,rings}=room
  // Find a clear strip alongside the ceiling light.
  for (const dz of [-345,345,-285,285]) {
    const fits=[-710,710].every(u=>[-232,232].every(v=>
      rings.some(r=>insideRing(r,x+u,z+dz+v))))
    if (!fits) continue
    const b=z+dz
    roof.box(x-440,b-117,2315,880,234,85,p.trim,20)
    roof.box(x-338,b-91,2313,676,182,6,p.frame)
    for (const sign of [-1,1]) {
      const a=x+sign*351
      roof.box(a-14,b-205,2115,28,410,23,p.steel,6)
      for (const side of [-1,1]) roof.rod(a,b+side*146,2131,a,b-side*82,2324,7,p.steel)
    }
    for (const offset of [-186,-62,62,186]) roof.rod(x-705,b+offset,2114,x+705,b+offset,2114,12,p.steel)
    return
  }
}

export function equipment({upper,roof},plan,faces,sockets) {
  const tiles=counterFaces(plan,faces)
  const controls=wallControls(plan,deviceFaces(plan,faces),tiles)
  const tv=kitchenTV(plan,tiles,sockets)
  if (tv) controls.push(tv)
  for (const control of controls) mountDevice(upper,plan,control)
  dryingRack(roof,plan)
  return controls
}
