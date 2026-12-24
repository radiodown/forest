import { paint as p } from './geometry.js'
import { sample } from './finishes.js'
import { counterFaces, cover, facing } from './roomSurfaces.js'
import { insideRing } from './movement.js'

function display(upper,face,u,y,w,h,code,offset=0) {
  const {axis,side,vertical}=face
  const thickness=18
  cover(upper,{...face,start:u-w/2,end:u+w/2},y-h/2,h,thickness,'#232326',offset)
  const n=axis+side*(offset+thickness+1)
  const angle=vertical?side*Math.PI/2:side===1?0:Math.PI
  upper.screen(vertical?n:u,vertical?u:n,y,w-4,h-4,angle,sample(code,'screen'))
}

// The TV sits on a solid backsplash near the sink. Prefer the rear wall
// over a counter end, with clearance from the faucet and burners.
function kitchenTV(upper,plan,faces) {
  const [,x,z,vertical]=plan.fittings.find(f=>f.item[0]==='sink').item
  const [,hx,hz]=plan.fittings.find(f=>f.item[0]==='hob').item
  let best
  for (const face of counterFaces(plan,faces)) {
    for (let u=face.start+175;u<=face.end-175;u+=60) {
      const a=face.vertical?face.axis:u, b=face.vertical?u:face.axis
      const distance=Math.hypot(x-a,z-b)
      if (Math.hypot(hx-a,hz-b)<730 || Math.abs((face.vertical?z:x)-u)<300) continue
      const score=distance+(face.vertical===!!vertical?0:750)
      if (!best || best.score>score) best={face,u,score}
    }
  }
  if (best) display(upper,best.face,best.u,1230,244,155,'muPAD 10H',18)
}

// The list names rooms, not device coordinates. Use exposed wall runs
// and avoid door openings, storage, glazing and the tiled TV wall.
function wallControls(upper,plan,faces) {
  const cabinets=plan.fittings.filter(f=>f.item[0]==='storage').flatMap(f=>f.rings)
  for (const {room} of plan.rooms) {
    if (!/^(거실|현관|부현관|침실 \d+)$/.test(room)) continue
    const pad=room==='거실'
    const width=pad?190:108, h=pad?350:108
    const code=pad?'IHN-1300D':room.endsWith('현관')?'ISS-501':'IEM-501D'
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
      for (const u of [face.start+52,face.end-width-52]) {
        const [x,z,w,d]=facing(face,u,width,32)
        if (cabinets.some(r=>insideRing(r,x+w/2,z+d/2))) continue
        display(upper,face,u+width/2,pad?1410:1190,width,h,code)
        placed=true
        break
      }
      if (placed) break
    }
  }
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

export function equipment({upper,roof},plan,faces) {
  wallControls(upper,plan,faces)
  kitchenTV(upper,plan,faces)
  dryingRack(roof,plan)
}
