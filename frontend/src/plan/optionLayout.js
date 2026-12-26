import { roomAt, insideRing } from './pointInRoom.js'
import { ceilingLayout, ceilingTrays } from './ceilingLayout.js'
import { vanities } from './bathroomLayout.js'
import { indoorUnits } from './airPositions.js'
import { fridgeModules } from './fridgeLayout.js'
import { dishwashers, kitchenEquipment } from './applianceSpecs.js'

export function bounds(ring) {
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
  const x=Math.min(...xs),z=Math.min(...zs)
  return [x,z,Math.max(...xs)-x,Math.max(...zs)-z]
}

// Return the open face of a run, using the same default as the 3D drawers.
export function cabinetRun(points,direction) {
  const [x,z,w,d]=bounds(points)
  const front=direction ?? (d>w?'right':'down')
  const vertical=front==='left'||front==='right'
  const side=front==='left'||front==='up'?-1:1
  const depth=vertical?w:d
  const back=({left:x+w,right:x,up:z+d,down:z})[front]
  return {front,vertical,length:vertical?d:w,depth,start:vertical?z:x,back,side,face:back+side*depth}
}

function cooking(plan) {
  const [,x,z]=plan.fittings.find(f=>f.item[0]==='hob').item
  const counter=plan.fittings.find(f=>f.item[0]==='counter' && insideRing(f.rings[0],x,z))
  return {counter,...kitchenEquipment(plan,cabinetRun(counter.rings[0],counter.item[6]),x,z)}
}

function dishwasher(plan) {
  const [,x,z]=plan.fittings.find(f=>f.item[0]==='sink').item
  const [,hx,hz]=plan.fittings.find(f=>f.item[0]==='hob').item
  // In 84C the dishwasher sits in the return between the hob and sink.
  const corner=plan.key==='84C'
  const counter=plan.fittings.find(f=>f.item[0]==='counter' &&
    insideRing(f.rings[0],corner?hx:x,corner?hz:z))
  const run=cabinetRun(counter.rings[0],counter.item[6])
  const {vertical,start,length,face,side}=run
  const mid=corner?hx:vertical?z:x
  const clearance=corner?338:440
  const hob=insideRing(counter.rings[0],hx,hz)?vertical?hz:hx:Infinity
  const prefer=['63','84B','171'].includes(plan.key) || (plan.key==='99' && plan.paid.kitchen)?-1:1
  // Place the front under the drainboard, outside the bowl and oven.
  for (const sign of [prefer,-prefer]) {
    const edge=sign>0?Math.min(start+length,hob>mid?hob-337:Infinity):
      Math.max(start,hob<mid?hob+337:-Infinity)
    const width=Math.min(600,sign*(edge-mid)-clearance)
    if (width<480) continue
    const u=mid+sign*(clearance+width/2)
    const back=face-(side>0?573:0)
    return {counter,run,offset:u-start-width/2,width,...dishwashers[plan.selection.dishwasher],
      rect:vertical?[back,u-width/2,573,width]:[u-width/2,back,width,573]}
  }
}

// The catalogue locates curtain drives on the room side of the sash,
// including the internal balcony partition of the main bedroom. KPS88
// applies to the outer window at that balcony, not both sets of glass.
function glazing(plan) {
  const {curtains,windows}=plan.selection
  const runs=[]
  for (const o of plan.geometry.openings) {
    if (o.kind!=='glass'||o.end-o.start<1400) continue
    const {vertical,axis,start,end,depth}=o
    const mid=(start+end)/2
    for (const side of [-1,1]) {
      const n=axis+side*(depth/2+30)
      const room=vertical?roomAt(plan,n,mid):roomAt(plan,mid,n)
      if (!room) continue
      const living=room==='거실'
      const main=room==='침실 1'
      const bedroom=/^침실 [234]$|^알파룸$|^멀티룸$|^스터디룸$/.test(room)
      const balcony=room.endsWith('발코니')
      // Penthouses also have a living-room return along the terrace.
      const terrace=(plan.key==='152' && axis===6990 && start===9410) ||
        (['192','197'].includes(plan.key) && axis===6860 && start===24510)
      const track=!!curtains && (living || main || terrace || (curtains==='full' && bedroom))
      const frontLiving=living && (!plan.spec?.terraces || end-start>=3000)
      const converted=plan.key==='113' && axis===970 || plan.key==='99' && start===5300
      const upgrade=!!windows && o.exterior && (frontLiving || (windows==='full' &&
        (living || terrace || bedroom || main || balcony || converted)))
      if (track || upgrade) runs.push({opening:o,room:terrace?'거실':room,side,track,upgrade})
    }
  }
  return runs
}

// Wall panel schedule shared by the plan overlay and the fitted wall faces.
export function wallPanel(plan,face) {
  const {entryFinish,hall,living}=plan.selection
  if (face.threshold || face.rail) return
  if (face.room.endsWith('현관') && entryFinish) {
    if (plan.installation.entries.some(o=>face.vertical!==o.vertical &&
      Math.min(Math.abs(face.start-o.axis),Math.abs(face.end-o.axis))<=260))
      return 'entrySheet'
    if (plan.spec?.terraces) return 'entryPet'
  }
  if (hall && face.room==='복도') return 'hall'
  const small=plan.key==='63'||plan.key==='74'
  if (hall && small && face.sofa) return 'hall'
  if (living && (face.art || (face.sofa && !small))) return 'living'
}

export function optionLayout(plan) {
  const s=plan.selection
  const trays=ceilingTrays(plan)
  const air=s.air?indoorUnits(plan,trays):[]
  const cabinets=vanities(plan)
  const fridge=plan.fittings.find(f=>f.bay)
  return {
    fridge:s.fridge?fridgeModules(plan,fridge.bay):[],
    cooking:s.cooktop||s.kitchen||s.hood?cooking(plan):null,
    dishwasher:s.dishwasher?dishwasher(plan):undefined,
    glazing:s.curtains||s.windows?glazing(plan):[],
    air,vanities:cabinets,ceiling:ceilingLayout(plan,air,cabinets,trays),
    entries:s.entryFinish||s.closer ? plan.geometry.openings.filter(o=>o.kind==='door' && o.exterior &&
      [-1,1].some(sign=>{
        const mid=(o.start+o.end)/2,n=o.axis+sign*(o.depth/2+25)
        return (o.vertical?roomAt(plan,n,mid):roomAt(plan,mid,n))?.endsWith('현관')
      })) : [],
  }
}
