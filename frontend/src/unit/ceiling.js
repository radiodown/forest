import { ceilingHeightFor, isTray, trayHeightFor } from '../plan/ceilingLayout.js'
import { roomAt } from '../plan/pointInRoom.js'
import { paint as p, roundedBox } from './geometry.js'
import { cover, facing } from './roomSurfaces.js'

const {cove:strip}=p

function outline({x,z,w,d},inset=0) {
  const a=w/2-inset,b=d/2-inset
  return [[x-a,z-b],[x+a,z-b],[x+a,z+b],[x-a,z+b]]
}

// Leave the same openings in the shadow volume as in the visible soffit.
// The dining tray, if present, is always behind the living-room tray.
function soffit(roof,plan,trays,finish) {
  const ceiling=ceilingHeightFor(plan), trayHeight=trayHeightFor(plan)
  const top=trayHeight+40
  roof.polygon(plan.frame.points,ceiling,top-ceiling,finish,null,trays.map(t=>outline(t)))
  const right=plan.width+200
  const fill=(l,t,r,b)=>roof.occluders.push([[l,ceiling,t],[r,top,b]])
  let start=-200
  for (const tray of trays.toSorted((a,b)=>a.z-b.z)) {
    const [[l,t],,[r,b]]=outline(tray)
    fill(-300,start,right,t)
    fill(-300,t,l,b)
    fill(r,t,right,b)
    roof.box(l,t,trayHeight,tray.w,tray.d,top-trayHeight,finish)
    start=b
  }
  fill(-300,start,right,plan.height+200)
}

// ICD-L-1118, 74 and 84A/B/C finish schedules, p. 13. The picture shows
// parallel panels offset along their long edges. Dimensions are estimates.
function staggeredPair(roof,tray,top) {
  const w=440,d=700,gap=100,stagger=300
  const rim=8,radius=30
  for (const side of [-1,1]) {
    const x=tray.x+side*(w+gap)/2, z=tray.z-side*stagger/2
    // Keep the broad corner radius in plan, with a 2 mm bevel in profile.
    function panel(inset,drop,h,paint) {
      const r=radius-inset, scale=2/r
      const geo=roundedBox(w-2*inset,h/scale,d-2*inset,3,r)
      roof.add(geo.scale(1,scale,1).translate(x,top-drop+h/2,z),paint)
    }
    panel(0,40,42,'#e1e2e4')
    panel(rim,42,6,p.glow)
  }
}

function standardLight(roof,plan,tray,finish) {
  const ceiling=ceilingHeightFor(plan), trayHeight=trayHeightFor(plan)
  // Thin wrapped return and the standard flush panels from the finish list.
  roof.polygon(outline(tray,-14),ceiling-3,12,finish,outline(tray,18))
  if (['74','84A','84B','84C'].includes(plan.key)) return staggeredPair(roof,tray,trayHeight)
  for (const dx of plan.key==='63'?[0]:[-640,0,640]) {
    const w=dx?480:600,d=dx?675:600
    const x=tray.x+dx-w/2,z=tray.z-d/2
    roof.box(x,z,trayHeight-40,w,d,42,'#d6d6d4',12)
    roof.box(x+14,z+14,trayHeight-42,w-28,d-28,6,p.glow)
  }
}

function indirectLight(roof,tray,ceiling) {
  // A continuous lip hides the LED tape when viewed from below.
  roof.polygon(outline(tray,-4),ceiling-3,24,p.trim,outline(tray,58))
  roof.polygon(outline(tray,50),ceiling+21,13,p.trim,outline(tray,58))
  roof.polygon(outline(tray,14),ceiling+21,7,strip,outline(tray,40))
}

// Derive light spill and the narrow housings from the same wall runs.
// Include both windows of the 84B corner living room.
function boxLights(roof,plan,faces) {
  const ceiling=ceilingHeightFor(plan)
  const runs=[]
  function install(face,offset) {
    // The wall-side channel runs back to the finish. Keep the curtain
    // pocket open along the windows.
    if (face.art || face.sofa) {
      const finish=face.art?9:2
      cover(roof,face,ceiling-10,10,offset-finish,p.trim,finish)
    }
    cover(roof,face,ceiling-24,24,18,p.trim,offset+20)
    cover(roof,face,ceiling-13,13,22,strip,offset)
    const [x,z,w,d]=facing(face,face.start,face.end-face.start,0,offset+11)
    runs.push([x,z,x+w,z+d])
  }
  for (const face of faces) if (face.art || face.sofa) install(face,48)
  for (const o of plan.geometry.openings) {
    if (o.kind!=='glass') continue
    const mid=(o.start+o.end)/2
    for (const side of [-1,1]) {
      const n=o.axis+side*(o.depth/2+30)
      if ((o.vertical?roomAt(plan,n,mid):roomAt(plan,mid,n))==='거실')
        install({...o,side},o.depth/2+190)
    }
  }
  return runs
}

export function trayCeiling(roof,plan,faces,f) {
  const trays=plan.installation.ceiling.filter(isTray)
  soffit(roof,plan,trays,f.ceiling)
  const living=trays.find(t=>t.room==='거실')
  if (living.kind==='tray') {
    standardLight(roof,plan,living,f.ceiling)
    return []
  }
  for (const tray of trays) indirectLight(roof,tray,ceilingHeightFor(plan))
  return boxLights(roof,plan,faces)
}
