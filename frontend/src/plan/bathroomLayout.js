import { insideRing } from './pointInRoom.js'

// The finish schedule and the model use the same per-room specification.
export function bathroomProducts(plan,room) {
  const penthouse=!!plan.spec?.terraces
  const under=penthouse && ['욕실 2','욕실 3'].includes(room)
  const master=room===(['152','171'].includes(plan.key)?'욕실 3':'욕실 2')
  const integrated=!!plan.selection?.bidet
  const bidet=integrated || master || (['192','197'].includes(plan.key) && room==='욕실 4')
  return {under,master,cleaner:master && !penthouse,integrated,bidet,
    basin:under?'매립형 세면기 DL-631GN':'벽걸이형 세면기 DL-522GN',
    toilet:integrated?'일체형 비데 플랫내추럴 (유상)':bidet?'비데 일체형 TCB-7000':'투피스형 C-1055F',
    holder:master?'스피커폰 일체형 휴지걸이 SR934NT':'매립형 휴지걸이 SR933NTS'}
}

// Work along the finished wall, before the whole apartment is mirrored.
// The basin symbol is 220 mm from that wall. The WC is anchored on it.
function cabinet(plan,item) {
  const [,x,z,angle]=item
  const transposed=Math.abs(angle)===90
  const side=angle===180 || angle===-90 ? -1 : 1
  const wall=(transposed?z:x)-side*220
  const u=transposed?x:z
  const {room,rings}=plan.rooms.find(r=>r.room.startsWith('욕실') && r.rings.some(ring=>insideRing(ring,x,z)))
  const ring=rings.find(r=>insideRing(r,x,z))
  const {under}=bathroomProducts(plan,room)
  const along=transposed?0:1
  const wc=plan.fittings.find(({item:[kind,a,b,dir]})=>
    kind==='wc' && dir===angle && (transposed?b:a)===wall &&
    insideRing(ring,transposed?a:wall+side*100,transposed?wall+side*100:b))?.item
  const toilet=wc?.[along+1]
  // The model homes have a two-door cabinet extending over the WC.
  // A penthouse counter on its own wall gets an independent cabinet.
  let start=u-(under?700:430),end=u+(under?700:430)
  if (under && toilet!==undefined) {
    // In the smaller unexpanded 152-P bathroom the counter shares the
    // WC wall. Leave space beside the cistern and its socket.
    if (u>toilet) start=Math.max(start,toilet+385)
    else end=Math.min(end,toilet-385)
  } else if (toilet!==undefined) {
    start=Math.min(start,toilet-455)
    end=Math.max(end,toilet+455)
  }
  for (let i=0;i<ring.length;i++) {
    const a=ring[i],b=ring[(i+1)%ring.length]
    if (a[1-along]!==wall || b[1-along]!==wall) continue
    const l=Math.min(a[along],b[along]),r=Math.max(a[along],b[along])
    if (l<=u && u<=r) {
      start=Math.max(start,l+6)
      end=Math.min(end,r-6)
    }
  }
  for (const {item:[kind,a,b,w,d]} of plan.fittings) {
    if (kind!=='bath' && kind!=='shower' || !insideRing(ring,a+w/2,b+d/2)) continue
    const l=transposed?a:b, r=l+(transposed?w:d)
    if (r<=u) start=Math.max(start,r+16)
    if (l>=u) end=Math.min(end,l-16)
  }
  return {item,room,under,transposed,side,wall,toilet,start,width:end-start,
    front:wall+side*174,bottom:1320,height:1030}
}

export function vanities(plan) {
  const runs=plan.fittings.filter(f=>f.item[0]==='basin').map(f=>cabinet(plan,f.item))
  // Catalogue p. 57 marks one sensor strip per room, on the dressing
  // room side of the double bathrooms in 152-P and 171-P.
  for (const run of runs) {
    const double=runs.some(other=>other.room===run.room && other!==run)
    run.main=!double || run.item[3]===(plan.key==='152'?180:-90)
  }
  return runs
}

export function bathPanel({start,width,wall,side,transposed}) {
  const mid=start+width/2,n=wall+side*545,length=Math.min(1100,width-160)
  return {x:transposed?mid:n,z:transposed?n:mid,w:transposed?length:98,d:transposed?98:length}
}

export function vanityLight({room,start,width,front,side,transposed,bottom}) {
  const mid=start+width/2,n=front-side*50,length=width-84
  return {kind:'sensor',room,side,x:transposed?mid:n,z:transposed?n:mid,
    w:transposed?length:50,d:transposed?50:length,y:bottom-22}
}
