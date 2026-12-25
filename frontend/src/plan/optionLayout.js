import { roomAt, insideRing } from './pointInRoom.js'
import { ceilingLayout, ceilingTrays } from './ceilingLayout.js'
import { vanities } from './bathroomLayout.js'
import { indoorUnits } from './airPositions.js'
import { optionData } from './optionData.js'

// LG catalogue pp. 19 and 21. Width and depth in mm, 1,860 mm tall.
// The three 1-door appliances have the same outside dimensions.
const sizes={M62BAAA332:[914,698],Z334AAA151:[666,685],BC1L4AA:[598,670],
  BC1F4AA:[598,670],BC1K4AA:[598,670]}

function fridgeSet(key,choice) {
  const [one,two]=optionData[key].fridgeSides
  const names={
    object:['M62BAAA332',one],
    objectPair:['M62BAAA332','Z334AAA151'],
    collection:['BC1L4AA','BC1F4AA',two],
    collectionTrio:['BC1L4AA','BC1F4AA','BC1K4AA'],
  }[choice].filter(Boolean)
  const requested=names.reduce((total,name)=>total+(sizes[name]?.[0]??0),0)
  return {names,requested}
}

// Repartition the existing tall unit instead of stretching one appliance
// over a bay for three. Keep a jamb where the wall steps at either end.
export function fridgeOpening(plan,start,end,from,to) {
  if (!plan?.selection?.fridge) return [from,to]
  const {names,requested}=fridgeSet(plan.key,plan.selection.fridge)
  const side=names.at(-1)
  const filler=side==='키큰장'?430:side==='판넬'?75:0
  const width=requested+filler
  // The 63 and 152-P base drawings also bound this bay by a partition.
  // No alternate partition dimensions are given for the wide sets.
  const stop=plan.key==='63'?3910:plan.key==='152'?4750:end-18
  const left=plan.key==='63'||plan.key==='152'?from:Math.max(start+18,Math.min(from,stop-width))
  return [left,Math.min(stop,left+width)]
}

function fridgeModules(key,choice,{vertical,reverse,opening:[x,z,w,d]}) {
  const length=vertical?d:w
  const {names,requested}=fridgeSet(key,choice)
  const scale=Math.min(1,length/requested)
  let cursor=0
  return names.map(name=>{
    const size=sizes[name]
    const width=size?size[0]*scale:length-cursor
    const depth=Math.min(vertical?w:d,size?.[1]??Infinity)
    const rect=vertical?[reverse?x+w-depth:x,z+cursor,depth,width]:
      [x+cursor,reverse?z:z+d-depth,width,depth]
    cursor+=width
    return {name,rect,storage:!size,scaled:!!size && (scale<1 || depth<size[1])}
  })
}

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
    const v=face-side*285
    return {counter,run,offset:u-start-width/2,width,
      rect:vertical?[v-285,u-width/2,570,width]:[u-width/2,v-285,width,570]}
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
    fridge:s.fridge?fridgeModules(plan.key,s.fridge,fridge.bay):[],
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
