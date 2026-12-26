import { bathDryer, diffuser } from './installedClimate.js'
import { paint as p } from './geometry.js'
import { wallPanel } from '../plan/optionLayout.js'
import { entryDrive } from '../plan/applianceSpecs.js'
import { roomAt } from '../plan/pointInRoom.js'
import { ceilingHeightFor, trayHeightFor } from '../plan/ceilingLayout.js'
import { cover } from './roomSurfaces.js'

const {led,downlight}=p

// Catalogue pp. 36–40. The blue runs already have the corridor PVC
// finish. Overlay PET only on the green runs facing built-in storage.
export function panelFinish(plan,face,f) {
  const material=wallPanel(plan,face)
  if (material==='entrySheet') return f.trim
  if (material==='entryPet') return f.cabinet
  if (!plan.selection.hall || face.sofa || face.threshold || face.rail) return
  const {vertical,start,end,axis,side,room}=face
  const mid=(start+end)/2, behind=axis-side*260
  const other=vertical?roomAt(plan,behind,mid):roomAt(plan,mid,behind)
  if (room==='주방' && !plan.selection.kitchen && vertical &&
      ['84A','99'].includes(plan.key) && other==='팬트리 2') return f.pantry
  if (material!=='hall') return
  if (other?.includes('팬트리')) return f.pantry
  if (other?.endsWith('현관')) return f.cabinet
  if (!vertical && side>0 && plan.key!=='84B' && !other?.startsWith('침실')) return f.cabinet
}

export function entryCloser(upper,opening,head) {
  const {edge,motor}=entryDrive(opening)
  const {start,end}=edge
  const y=head-104
  cover(upper,motor,y+3,44,15,p.graphite,20)
  cover(upper,motor,y,50,55,p.steel,35)
  cover(upper,motor,y+4,3,2,p.graphite,90)
  cover(upper,edge,y-42,21,53,p.deviceEdge,21)
  cover(upper,edge,y-37,9,3,p.graphite,74)
  cover(upper,{...edge,start:start+135,end:end-135},y-18,8,19,p.nickel,51)
  for (const u of [start+139,end-139])
    cover(upper,{...edge,start:u-12,end:u+12},y-23,24,24,p.device,48)
}

export function installedServices({roof,upper,slice},plan,faces,f,vanity) {
  const {ceiling,glazing}=plan.installation
  const top=ceilingHeightFor(plan), trayHeight=trayHeightFor(plan)
  const {box,round}=roof
  for (const {kind,x,z,w,d,y} of ceiling) {
    const l=x-w/2,t=z-d/2
    if (kind==='surface') {
      round(x,z,trayHeight-10,56,11,p.frame)
      round(x,z,trayHeight-103,47,94,p.trim)
      round(x,z,trayHeight-104,38,3,downlight)
    } else if (kind==='spot') {
      round(x,z,top-9,50,10,p.trim)
      round(x,z,top-11,39,4,'#544e47')
      round(x,z,top-13,26,3,downlight)
    } else if (kind==='amber') {
      box(l,t,top-40,w,d,42,p.frame,15)
      box(l+5,t+5,top-45,w-10,d-10,22,led,12)
      box(l+31,t+31,top-51,w-62,d-62,16,downlight,10)
    } else if (kind==='sensor') {
      vanity.box(l,t,y,w,d,22,p.steel,4)
      vanity.box(l+5,t+5,y-2,w-10,d-10,4,led)
      vanity.round(x,z,y-6,13,5,'#66635d')
    } else if (kind==='fan') {
      bathDryer(roof,{x,z,w,d},top,plan.mirrored)
    } else if (kind==='diffuser') {
      diffuser(roof,{x,z,w,d},top)
    }
  }
  for (const {opening,side,track} of glazing) {
    if (!track) continue
    const face={...opening,side}
    const offset=opening.depth/2+87
    cover(roof,face,top-28,28,40,p.frame,offset)
    cover(roof,face,top-29,3,11,p.seam,offset+15)
    const motor={...face,end:opening.start+78}
    cover(upper,motor,top-280,252,66,p.trim,offset-13)
    cover(upper,motor,top-250,5,68,p.steel,offset-14)
    cover(upper,motor,top-46,18,70,p.frame,offset-15)
    cover(upper,{...motor,start:motor.start+34,end:motor.start+44},top-268,7,3,p.deviceEdge,offset+52)
    for (let a=opening.start+120;a<opening.end-20;a+=154) {
      cover(roof,{...face,start:a,end:a+12},top-38,10,16,p.trim,offset+12)
      cover(roof,{...face,start:a-4,end:a+16},top-47,10,5,p.frame,offset+17)
    }
  }
  if (plan.selection.entryFinish || plan.selection.hall) {
    for (const face of faces) {
      const finish=panelFinish(plan,face,f)
      if (!finish) continue
      const count=Math.ceil((face.end-face.start)/820)
      const width=(face.end-face.start)/count
      for (let i=0;i<count;i++) {
        if (width<=12) continue
        const start=face.start+width*i+2
        const panel={...face,start,end:start+width-4}
        cover(upper,panel,66,top-107,10,finish,2)
        cover(slice,panel,66,984,10,finish,2)
      }
    }
  }
}
