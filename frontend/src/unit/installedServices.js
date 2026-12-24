import { paint as p } from './geometry.js'
import { wallPanel } from '../plan/optionLayout.js'
import { cover } from './roomSurfaces.js'

const warm=['#ffebc5','light']
const white=['#fff5ea','light']

// Ceiling fixtures share their footprint with the plan symbols. The rim
// of the lowered ceiling conceals the strip at the bottom of the recess.
export function recessed({x,z,w,d}) {
  return [[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]]
}

export function installedServices({roof,upper,slice},plan,faces,f) {
  const {ceiling,glazing,entries}=plan.installation
  const {box,round}=roof
  for (const {kind,x,z,w,d,room} of ceiling) {
    const l=x-w/2,t=z-d/2
    if (kind==='cove') {
      box(l-4,t-4,2500,w+8,d+8,24,f.ceiling)
      for (const u of [l,l+w-64]) {
        box(u,t,2395,64,d,24,p.trim)
        box(u+17,t,2419,30,d,12,warm)
      }
      for (const v of [t,t+d-64]) {
        box(l+64,v,2395,w-128,64,24,p.trim)
        box(l+64,v+17,2419,w-128,30,12,warm)
      }
      if (room==='거실') {
        for (const face of faces.filter(a=>a.art||a.sofa)) {
          cover(roof,face,2389,11,76,p.trim,38)
          cover(roof,face,2386,7,24,warm,69)
        }
        for (const o of plan.geometry.openings) {
          if (o.kind!=='glass') continue
          const along=o.vertical?z:x,side=Math.sign((o.vertical?x:z)-o.axis)
          if (along<o.start || along>o.end || Math.abs((o.vertical?x:z)-o.axis)>Math.max(w,d)/2+1120) continue
          cover(roof,{...o,side},2382,15,30,warm,o.depth/2+210)
        }
      }
    } else if (kind==='spot') {
      round(x,z,2391,50,10,p.trim)
      round(x,z,2389,39,4,'#544e47')
      round(x,z,2387,26,3,white)
    } else if (kind==='amber') {
      box(l,t,2360,w,d,42,p.frame,15)
      box(l+5,t+5,2355,w-10,d-10,22,warm,12)
      box(l+31,t+31,2349,w-62,d-62,16,white,10)
    } else if (kind==='sensor') {
      box(l,t,2376,w,d,25,p.trim,13)
      box(l+8,t+8,2370,w-16,d-16,10,white,7)
      round(x+w*.32,z+d*.32,2366,19,8,'#a5afad')
    } else if (kind==='fan') {
      box(l,t,2375,w,d,26,p.trim,14)
      box(l+16,t+16,2371,w-32,d-32,6,'#646565',6)
      box(l+40,t+40,2363,w-80,d-80,14,p.trim,8)
      for (let i=0;i<13;i++) box(l+68,t+69+i*17,2360,w-136,7,5,p.frame)
      round(l+52,t+52,2361,5,4,white)
    } else if (kind==='diffuser') {
      round(x,z,2389,77,12,p.frame)
      round(x,z,2386,65,5,'#595853')
      round(x,z,2373,56,16,p.trim,52)
      round(x,z,2371,9,4,p.steel)
    }
  }
  for (const {opening,side,track} of glazing) {
    if (!track) continue
    const face={...opening,side}
    const offset=opening.depth/2+87
    cover(roof,face,2372,28,40,p.frame,offset)
    cover(roof,face,2371,3,11,p.seam,offset+15)
    const motor={...face,end:opening.start+78}
    cover(upper,motor,2120,252,66,p.trim,offset-13)
    cover(upper,motor,2150,5,68,p.steel,offset-14)
    for (let a=opening.start+120;a<opening.end-20;a+=154)
      cover(roof,{...face,start:a,end:a+12},2356,16,16,p.trim,offset+12)
  }
  if (plan.selection.closer) {
    for (const o of entries) {
      const side=-o.side
      const end=o.hingeEnd?o.end-60:o.start+634
      const edge={...o,side,start:end-574,end}
      cover(upper,edge,2100,104,92,p.steel,35)
      cover(upper,edge,2107,14,96,'#505250',34)
      cover(upper,{...edge,start:end-225,end:end-46},2071,29,39,p.black,70)
    }
  }
  if (plan.selection.entryFinish || plan.selection.hall) {
    for (const face of faces) {
      const material=wallPanel(plan,face)
      if (!material || material==='living' || face.sofa) continue
      const finish=material==='entrySheet'?f.trim:f.cabinet
      const count=Math.ceil((face.end-face.start)/820)
      const width=(face.end-face.start)/count
      for (let i=0;i<count;i++) {
        if (width<=12) continue
        const start=face.start+width*i+2
        const panel={...face,start,end:start+width-4}
        cover(upper,panel,66,2293,10,finish,2)
        cover(slice,panel,66,984,10,finish,2)
      }
    }
  }
}
