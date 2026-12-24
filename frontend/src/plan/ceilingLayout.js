import { insideRing } from './pointInRoom.js'

// Catalogue pp. 46–57. Use the room after partitions have changed. A
// rectangle may not straddle a shaft or a return in an L-shaped room.
function fits({rings},x,z,w,d) {
  const l=x-w/2,t=z-d/2,r=x+w/2,b=z+d/2
  return rings.some(ring=>insideRing(ring,x,z) && ring.every(([a,c],i)=>{
    const [u,v]=ring[(i+1)%ring.length]
    return Math.max(a,u)<=l || Math.min(a,u)>=r || Math.max(c,v)<=t || Math.min(c,v)>=b
  }))
}

function cove(room,kitchen) {
  const {x,y:z,width,height}=room
  const w=Math.min(width-470,kitchen?3620:4350)
  const d=Math.min(height-500,kitchen?2140:3450)
  for (const factor of [1,.92,.8,.7,.55,.4]) {
    for (const [a,b] of [[0,0],[0,-240],[0,240],[220,0],[-220,0],[0,-480],[0,480]]) {
      if (fits(room,x+a,z+b,w*factor+160,d*factor+160))
        return {kind:'cove',room:room.room,x:x+a,z:z+b,w:w*factor,d:d*factor}
    }
  }
}

export function ceilingLayout(plan,air) {
  const s=plan.selection
  const lamps=[]
  const obstacles=air.map(unit=>({...unit,w:unit.model.includes('K2')?760:1040,d:304}))
  const add=entry=>{ lamps.push(entry); obstacles.push(entry) }
  for (const r of plan.rooms) {
    const {room,x,y:z,width,height}=r
    const entry=room.endsWith('현관'), bath=room.startsWith('욕실')
    const dressing=room.startsWith('드레스룸') && plan.fittings.some(f=>
      (f.option==='dress'||f.option==='dress4') && f.item[5].startsWith('dress') &&
      r.rings.some(ring=>insideRing(ring,f.item[1]+f.item[3]/2,f.item[2]+f.item[4]/2)))
    const kitchen=room==='주방'
    const living=room==='거실'
    const bedroom=/^(침실 [1-4]|멀티룸|스터디룸|알파룸)$/.test(room)
    if (s.lightLiving && (living || (kitchen && s.lightLiving==='livingKitchen'))) {
      const rim=cove(r,kitchen)
      if (rim) lamps.push(rim)
    }
    const long=width>height
    function place(kind,w,d,dx=0,dz=0) {
      const offsets=[[0,0],[0,320],[0,-320],[345,0],[-345,0],[0,615],[0,-615],[610,0],[-610,0]]
      for (const [a,b] of offsets) {
        const cx=x+dx+a,cz=z+dz+b
        if (!fits(r,cx,cz,w+50,d+50)) continue
        if (obstacles.some(o=>Math.abs(o.x-cx)<(w+o.w)/2+65 && Math.abs(o.z-cz)<(d+o.d)/2+65)) continue
        add({kind,room,x:cx,z:cz,w,d})
        return
      }
    }
    if (s.lightBedroom && bedroom) {
      const size=room==='침실 1'?650:500
      place('amber',size,size)
    }
    if (bath && s.lightBath) place('sensor',long?660:125,long?125:660)
    if (bath && s.fan) place('fan',390,390,long?570:0,long?0:-570)
    if ((s.downlight && (entry || room==='복도' || kitchen || room.includes('조리대'))) || dressing) {
      const span=Math.max(width,height)
      const count=Math.max(1,Math.round(span/1180))
      for (let i=0;i<count;i++) {
        const u=(i-(count-1)/2)*span/count
        place('spot',100,100,long?u:0,long?0:u)
      }
    }
    if (s.ventilation && (living || bedroom || entry || /드레스룸|팬트리|창고/.test(room)))
      place('diffuser',155,155,width*.23,height*.18)
  }
  return lamps
}
