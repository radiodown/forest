import { insideRing } from './pointInRoom.js'
import { bathPanel, vanityLight } from './bathroomLayout.js'
import { bathFan } from './applianceSpecs.js'

// Estimated finishes. PH structural window heads rise from SL+2480
// to SL+2780. Retain the same 40 mm return above the finished window.
export const ceilingHeightFor=plan=>plan?.spec?.terraces?2700:2400
export const trayHeightFor=plan=>ceilingHeightFor(plan)+100
export const isTray=fixture=>fixture.kind==='tray' || fixture.kind==='cove'

// Catalogue pp. 46–57. Use the room after partitions have changed. A
// rectangle may not straddle a shaft or a return in an L-shaped room.
function fits({rings},x,z,w,d) {
  const l=x-w/2,t=z-d/2,r=x+w/2,b=z+d/2
  return rings.some(ring=>insideRing(ring,x,z) && ring.every(([a,c],i)=>{
    const [u,v]=ring[(i+1)%ring.length]
    return Math.max(a,u)<=l || Math.min(a,u)>=r || Math.max(c,v)<=t || Math.min(c,v)>=b
  }))
}

// The box lights in the catalogue (printed pp. 48–49) bracket the main
// living bay. Read the inner rectangle as a fraction of that clear width.
// Avoid including the hall in 171-P or the return by the 84B kitchen.
const livingRatios={
  '63':[.61,.71], '74':[.69,.64], '84A':[.69,.64], '84B':[.66,.61],
  '84C':[.69,.64], '99':[.70,.59], '113':[.71,.56],
  '152':[.74,.49], '171':[.70,.48], '192':[.69,.48], '197':[.69,.48],
}

// Centre, size and number of surface lights over the dining area, p. 50.
// Positions are estimates in the original drawing, before mirroring.
const dining={
  '113':[9360,4140,2400,2560,3],
  '152':[5400,4080,2220,2100,3],
  '171':[3420,4210,4100,1440,5],
  '192':[33500,3815,1680,2300,3],
  '197':[33500,3815,1680,2300,3],
}

export function ceilingTrays(plan) {
  const living=plan.rooms.find(r=>r.room==='거실')
  const ring=living.rings.find(points=>insideRing(points,living.x,living.y))
  const front=Math.max(...ring.map(p=>p[1]))
  const section=front-1000
  const sides=ring.filter(([,z],i)=>(z>section)!==(ring[(i+1)%ring.length][1]>section)).map(p=>p[0])
  const left=Math.max(...sides.filter(u=>u<living.x))
  const right=Math.min(...sides.filter(u=>u>living.x))
  const x=(left+right)/2
  const [width,depth]=livingRatios[plan.key]
  // Keep the window-side soffit for the cassette and curtain rail, as
  // seen in all three VR tours. Shorten the tray at the balcony partition.
  const near=front-(plan.expanded?850:550)
  const w=Math.round((right-left)*width/50)*50
  let d=Math.round(Math.min((right-left)*depth,living.height*(plan.expanded ? .76 : .54))/50)*50
  while (d>0 && !fits(living,x,near-d/2,w+120,d+120)) d-=50
  const trays=[{kind:plan.selection.lightLiving?'cove':'tray',room:'거실',x,z:near-d/2,w,d}]
  if (plan.selection.lightLiving==='livingKitchen') {
    const [x,z,w,d]=dining[plan.key]
    trays.push({kind:'cove',room:'주방',x,z,w,d})
  }
  return trays
}

// A room can extend to the centre of a doorway, even though the lintel
// occupies the full wall depth. Check the whole fixture, including its trim.
export function ceilingSpace(plan,air,fixtures) {
  const obstacles=[...air,...fixtures.filter(o=>o.kind!=='sensor')]
  for (const {kind,vertical,axis,start,end,depth} of plan.geometry.openings) {
    if (kind==='gap') continue
    const mid=(start+end)/2
    obstacles.push(vertical?{x:axis,z:mid,w:depth,d:end-start}:{x:mid,z:axis,w:end-start,d:depth})
  }
  for (const {item:[kind,x,z,w,d,id]} of plan.fittings) {
    if (kind==='fridge' || id==='tall' || (kind==='counter' && id==='wall'))
      obstacles.push({x:x+w/2,z:z+d/2,w,d})
  }
  function place(room,x,z,w,d,reserve=true) {
    for (let radius=0;radius<=1000;radius+=50) {
      const candidates=radius?[[x,z+radius],[x,z-radius],[x+radius,z],[x-radius,z]]:[[x,z]]
      for (const [a,b] of candidates) {
        if (!fits(room,a,b,w+50,d+50)) continue
        if (obstacles.some(o=>Math.abs(o.x-a)<(w+o.w)/2+65 && Math.abs(o.z-b)<(d+o.d)/2+65)) continue
        const at={x:a,z:b,w,d}
        if (reserve) obstacles.push(at)
        return at
      }
    }
  }
  return {place,obstacles}
}

export function ceilingLayout(plan,air,cabinets,trays=ceilingTrays(plan)) {
  const s=plan.selection
  const lamps=[...trays]
  const space=ceilingSpace(plan,air,trays)
  const table=trays.find(t=>t.room==='주방')
  if (table) {
    const count=dining[plan.key][4]
    const vertical=['192','197'].includes(plan.key)
    for (let i=0;i<count;i++) {
      const offset=(i-(count-1)/2)*(vertical?table.d:table.w)/(count+1)
      lamps.push({kind:'surface',room:table.room,w:100,d:100,
        x:table.x+(vertical?0:offset),z:table.z+(vertical?offset:0)})
    }
  }
  for (const r of plan.rooms) {
    const {room,x,y:z,width,height}=r
    const entry=room.endsWith('현관'), bath=room.startsWith('욕실')
    const dressing=room.startsWith('드레스룸') && plan.fittings.some(f=>
      (f.option==='dress'||f.option==='dress4') && f.item[5].startsWith('dress') &&
      r.rings.some(ring=>insideRing(ring,f.item[1]+f.item[3]/2,f.item[2]+f.item[4]/2)))
    const kitchen=room==='주방'
    const living=room==='거실'
    const bedroom=/^(침실 [1-4]|멀티룸|스터디룸|알파룸)$/.test(room)
    const long=width>height
    function place(kind,w,d,dx=0,dz=0) {
      const at=space.place(r,x+dx,z+dz,w,d)
      if (at) lamps.push({kind,room,...at})
    }
    if (s.lightBedroom && bedroom) {
      const size=room==='침실 1'?650:500
      place('amber',size,size)
    }
    // The lighting overlay includes the sensor strip below the mirror.
    // It occupies no ceiling space and leaves the regular panel in place.
    if (bath) {
      const cabinet=cabinets.find(c=>c.room===room && c.main)
      if (s.lightBath) lamps.push(vanityLight(cabinet))
      if (s.fan) {
        const panel=bathPanel(cabinet)
        space.obstacles.push(panel)
        const shift=cabinet.side*560
        const {width,depth}=bathFan
        place('fan',cabinet.transposed?width:depth,cabinet.transposed?depth:width,
          panel.x-x+(cabinet.transposed?0:shift),panel.z-z+(cabinet.transposed?shift:0))
      }
    }
    if ((s.downlight && (entry || room==='복도' || kitchen || room.includes('조리대'))) || dressing) {
      const span=Math.max(width,height)
      const count=Math.max(1,Math.round(span/1180))
      let pitch=span/count, start=-(count-1)*pitch/2
      // Redistribute a straight row when a tall cabinet cuts off one end.
      if (kitchen && !table && count>2) {
        const endAt=u=>space.place(r,long?x+u:x,long?z:z+u,100,100,false)
        const a=endAt(start), b=endAt(-start)
        if (a && b && (long?a.z===z && b.z===z:a.x===x && b.x===x)) {
          const step=(long?b.x-a.x:b.z-a.z)/(count-1)
          if (step>=500) {
            start=long?a.x-x:a.z-z
            pitch=step
          }
        }
      }
      for (let i=0;i<count;i++) {
        const u=start+i*pitch
        place('spot',100,100,long?u:0,long?0:u)
      }
    }
    if (s.ventilation && living) {
      const tray=trays[0]
      place('diffuser',155,155,tray.x+tray.w/2-x,tray.z+tray.d/2+280-z)
    } else if (s.ventilation && (bedroom || entry || /드레스룸|팬트리|창고/.test(room)))
      place('diffuser',155,155,width*.23,height*.18)
  }
  return lamps
}
