import { bathroomProducts } from '../plan/bathroomLayout.js'
import { sample } from './finishes.js'
import { roomAt } from './movement.js'
import { paint as p } from './geometry.js'

const ceramic=['#fffefa','porcelain']
const ledge=['#e2d6c8','stone']
const {nickel}=p

// Local X points into the room. The length along the wall is unchanged
// when reflecting or transposing the batch, including the reversed 113 WC.
function mirrorCabinet({box},cabinet) {
  const {start,width,bottom,height,front,side}=cabinet
  const face=front*side,wall=cabinet.wall*side
  box(wall+2,start+4,bottom,face-wall-18,width-8,height,p.frame)
  for (const u of [start,start+width/2])
    box(face-16,u+1,bottom,16,width/2-2,height,p.mirror,2)
  box(face-2,start+width/2-2,bottom,6,4,height,p.steel)
  box(face-4,start,bottom-1,6,width,6,nickel)
  box(wall+2,start,1024,201,width,32,ledge,4)
}

function floorDrain({box},x,z,y=3) {
  box(x-27,z-79,y,54,158,3,nickel)
  box(x-23,z-75,y+3,46,150,2,'#302e2b')
  for (let i=-1;i<=1;i++) box(x+i*11,z-70,y+5,2,140,2,nickel)
}

function towelBar(upper,{axis,center,span}) {
  for (const sign of [-1,1]) {
    const u=center+sign*(span/2-13)
    upper.box(axis-75,u-10,1325,74,20,25,p.steel,2)
  }
  upper.box(axis-83,center-span/2,1324,19,span,28,p.steel,3)
}

function paperHolder(base,{axis,side,center},speaker) {
  const panel=(w,y,h,offset,d,paint)=>
    base.box(center-w/2,axis+side*offset-(side<0?d:0),y,w,d,h,paint,2)
  panel(192,608,speaker?330:249,2,9,p.black)
  panel(187,612,speaker?322:241,10,7,nickel)
  panel(132,638,109,16,5,p.black)
  panel(128,779,21,16,7,p.steel)
  panel(118,783,12,23,3,p.dark)
  if (speaker) {
    panel(132,852,43,17,4,p.seam)
    for (let i=-2;i<=2;i++)
      base.box(center+i*25-6,axis+side*23-3,867,12,6,10,p.black)
  }
  const z=axis+side*31
  base.rod(center-53,z,697,center+53,z,697,44,ceramic)
  panel(99,625,73,73,3,ceramic)
  base.box(center-63,axis+side*50-41,733,126,82,6,p.steel,2,[side*.31,0,0])
}

function basin(base,x,z,cabinet,tile) {
  const {box,bowl,round,block}=base
  const {start,width,under,toilet}=cabinet
  if (under) {
    // DL-631GN under a continuous counter with a rounded cutout.
    const hole=Array.from({length:32},(_,i)=>{
      const a=i*Math.PI/16
      return [x+143*Math.cos(a),z+238*Math.sin(a)]
    })
    base.polygon([[x-220,start],[x+220,start],[x+220,start+width],[x-220,start+width]],817,47,p.stone,hole)
    bowl(x,z,[[690,250,405,110],[819,320,538,119],[819,296,515,127],
      [711,203,392,94],[703,150,302,72]],ceramic)
    for (const u of [start+58,start+width-77]) box(x-220,u,717,355,19,100,p.steel)
    round(x,z,531,26,168,p.steel)
    base.rod(x-220,z,550,x,z,550,21,p.steel)
    round(x,z,703,26,5,p.steel)
    block(x-220,start,440,width)
  } else {
    // DL-522GN is a single tapered ceramic shell. Close off its underside
    // and carry the stepped tile backing right up to the stone shelf.
    const mid=toilet===undefined?start+width:(toilet+z)/2
    const l=toilet<z?mid:start, r=toilet<z?start+width:mid
    box(x-219,l,2,65,r-l,1022,tile)
    box(x-177,z-236,425,354,472,16,ceramic,8)
    bowl(x,z,[
      [431,354,473,27],[443,366,484,31],[816,439,599,27],[848,440,600,24],
      [855,432,592,21],[855,314,521,59],[844,308,514,60],[753,241,375,94],
      [715,162,231,76],[708,101,119,46],
    ],ceramic)
    base.occluders.push([[x-180,430,z-242],[x+194,837,z+242]])
    round(x,z,708,30,8,p.steel)
    box(x-154,z-268,798,67,536,58,ceramic,5)
    box(x-93,z-32,814,9,64,17,p.steel,4)
    box(x-86,z-25,818,5,50,9,p.black,2)
    block(x-220,z-300,440,600)
  }
  const y=under?864:856, axis=x-(under?184:121)
  round(axis,z,y,24,8,p.steel)
  round(axis,z,y+8,21,116,p.steel)
  box(axis-18,z-18,y+98,160,36,15,p.steel,4)
  round(axis+125,z,y+87,13,12,p.steel)
  box(axis-19,z-15,y+134,95,30,7,p.steel,3)
  round(axis,z,y+122,14,14,p.steel)
  round(axis,z+66,y,5,75,p.steel)
  round(axis,z+66,y+75,10,5,p.steel)
  floorDrain(base,x+180,z)
}

// The WC symbol lies on the wall, so sample just inside the room.
export function bathroomSpec(plan,item,faces=[]) {
  const [kind,x,z,angle,depth,back]=item
  if (kind==='bath' || kind==='shower') {
    const room=roomAt(plan,x+angle/2,z+depth/2)
    const rain=kind==='shower' || !!plan.spec?.terraces
    const reverseCorner=room==='욕실 2' && ['192','197'].includes(plan.key)
    return {rain,reverseCorner,reverseApron:back==='bottom' || reverseCorner}
  }
  if (kind!=='wc' && kind!=='basin') return {}
  const a=angle*Math.PI/180
  const room=roomAt(plan,x+100*Math.cos(a),z+100*Math.sin(a))
  const swap=Math.abs(angle)===90, side=angle===180 || angle===-90?-1:1
  const u=swap?x:z,n=swap?z:x
  const walls=faces.filter(f=>f.room===room)
  if (kind==='basin') {
    const cabinet=plan.installation.vanities.find(c=>c.item===item)
    // Fit the bar opposite the basin on a continuous piece of tiled wall,
    // clear of the door jamb and glass partition.
    let bar
    for (const f of walls) {
      if (f.vertical===swap || f.side===side || (f.axis-n)*side<600) continue
      const from=Math.max(f.start,cabinet.start-500)+40
      const to=Math.min(f.end,cabinet.start+cabinet.width+500)-40
      if (to-from<420) continue
      const span=Math.min(to-from,560)
      const center=Math.max(from+span/2,Math.min(to-span/2,u))
      if (!bar || Math.abs(center-u)<Math.abs(bar.center-u)) bar={span,axis:f.axis*side,center}
    }
    return {room,cabinet,bar,under:cabinet.under}
  }
  // In 152-P the adjoining window leaves only a short return for the holder.
  let paper
  for (const f of walls) {
    const gap=(u-f.axis)*f.side
    if (f.vertical!==swap || gap<=230 || gap>=780 || f.end-f.start<208) continue
    const center=Math.max(f.start+104,Math.min(f.end-104,n+side*490))
    const reach=(center-n)*side
    if (reach>=150 && reach<=710) {
      paper={...f,center:side*center}
      break
    }
  }
  return {room,paper,...bathroomProducts(plan,room)}
}

function showerSet(base,upper,x,z,d,spec,bath) {
  const mid=z+d/2
  const mixer=bath?736:905
  const rail=mid+(spec.rain?112:spec.reverseApron?130:-130)
  const chrome=p.steel
  for (const u of [mid-77,mid+77]) {
    base.rod(x,u,mixer,x+28,u,mixer,33,chrome)
    base.rod(x+28,u,mixer,x+72,u,mixer,18,chrome)
  }
  base.box(x+53,mid-130,mixer-23,80,260,46,chrome,9)
  base.rod(x+93,mid-130,mixer,x+93,mid-156,mixer,23,chrome)
  if (bath) {
    base.box(x+105,mid-25,mixer-14,126,50,22,chrome,5)
    base.round(x+209,mid,mixer-27,14,14,chrome)
    base.box(x+116,mid+75,mixer-61,17,27,78,chrome,5)
  }
  const bar=spec.rain?mid:rail
  for (const y of [1370,1970]) upper.rod(x,bar,y,x+70,bar,y,14,chrome)
  if (spec.rain) base.rod(x+70,bar,mixer,x+70,bar,1050,11,chrome)
  upper.rod(x+70,bar,spec.rain?1050:1300,x+70,bar,spec.rain?2180:2030,11,chrome)
  const grip=spec.rain?1530:1690
  upper.rod(x+70,bar,grip,x+94,rail,grip,17,chrome)
  upper.rod(x+84,rail,grip-60,x+119,rail,grip+138,13,chrome,18)
  upper.rod(x+108,rail,grip+152,x+142,rail,grip+142,51,chrome,55,28)
  upper.rod(x+142,rail,grip+142,x+145,rail,grip+141,47,'#a7a6a0',47,28)
  for (const count of [8,16]) for (let i=0;i<count;i++) {
    const angle=i*2*Math.PI/count
    const u=rail+count*2.3*Math.cos(angle),v=count*2.2*Math.sin(angle)
    upper.box(x+144+v/3,u-2,grip+139+v,4,4,4,'#44433f')
  }
  // The hose hangs from the diverter and returns to the handpiece.
  const low=bath?365:432
  upper.tube([[x+93,mid+55,mixer],[x+135,mid+46,low+120],
    [x+171,mid+85,low],[x+177,rail+51,low+78],[x+96,rail+26,965],[x+84,rail,grip-54]],7,chrome)
  if (!spec.rain) return
  upper.rod(x+70,mid,2180,x+404,mid,2180,12,chrome)
  upper.round(x+394,mid,2148,15,32,chrome)
  upper.box(x+269,mid-125,2133,250,250,17,chrome,7)
  upper.box(x+277,mid-117,2130,234,234,4,nickel)
  for (let i=-4;i<=4;i++) for (let j=-4;j<=4;j++)
    upper.box(x+391+i*24,mid-3+j*24,2128,6,6,3,'#4c4a45')
  // MD 415 curved corner shelf on the solid end of the wet area.
  const side=spec.reverseCorner?-1:1, edge=side>0?z:z+d
  const arc=Array.from({length:13},(_,i)=>{
    const t=i*Math.PI/24
    return [x+4+226*Math.cos(t),edge+side*(4+226*Math.sin(t))]
  })
  upper.polygon([[x+4,edge+side*4],...arc],1175,13,chrome)
  upper.tube(arc.map(([u,v])=>[u,v,1202]),5,chrome)
  for (const [u,v] of [arc[0],arc.at(-1)]) upper.round(u,v,1188,6,15,chrome)
}

// The ceramic apron has a recessed shelf facing the dry side of the room.
// In the second bath of 113 and the right-hand penthouse alcove it faces
// the opposite way. Keep the mixer at the same end of the tub.
function tub(base,x,z,w,d,reverse) {
  const {bowl,box,round,block}=base
  bowl(x+w/2,z+d/2,[
    [457,w-10,d-10,16],[466,w,d,18],[502,w,d,18],[510,w-12,d-12,20],
    [510,w-152,d-146,80],[494,w-178,d-174,82],[177,w-312,d-242,136],
    [137,w-349,d-272,146],[120,w-418,d-312,124],
  ],ceramic)
  round(x+260,z+d/2,120,40,6,p.steel)
  const panel=reverse?z+8:z+d-26
  const left=w*.55, right=w*.86
  box(x,panel,2,left,18,455,ceramic)
  box(x+right,panel,2,w-right,18,455,ceramic)
  box(x+left,panel,2,right-left,18,61,ceramic)
  box(x+left,panel,350,right-left,18,107,ceramic)
  const inset=reverse?panel+18:panel-103
  for (const u of [left-8,right]) box(x+u,inset,63,8,103,287,ceramic)
  for (const y of [55,350]) box(x+left,inset,y,right-left,103,8,ceramic)
  box(x+left,reverse?inset+103:inset-8,63,right-left,8,287,'#e1dfd9')
  box(x,panel,457,w,18,5,p.seam)
  block(x,z,w,d)
}

function showerScreen({base,glass,upper},x,z,w,d) {
  const edge=z+d-8, post=x+w*.53
  base.box(x,z,3,w,d,9,sample('IR SPO WHITE','bathTile'))
  floorDrain(base,x+318,z+d-222,13)
  base.box(x,edge-11,4,w*.53,22,17,p.steel)
  glass.box(x,edge-5,20,w*.53,10,2270,p.mirror)
  upper.box(x,edge-10,2285,w,20,22,p.steel)
  for (const u of [x+3,post-9]) upper.box(u,edge-11,16,18,22,2275,p.steel)
  base.block(x,edge-7,w*.53,15)
  // The other leaf is parked against the return, clear of the entrance.
  const length=Math.min(w*.47,d-60)
  glass.box(x+w-30,edge-length,20,10,length,2265,p.mirror)
  for (const u of [edge-length,edge-18]) upper.box(x+w-34,u,20,18,18,2270,p.steel)
  for (const u of [edge-length+61,edge-61])
    base.rod(x+w-25,u,960,x+w-95,u,960,11,p.steel)
  base.rod(x+w-95,edge-length+61,960,x+w-95,edge-61,960,10,p.steel)
}

// PLAT Natural has a flat lid with a straight rear joint. A thin
// champagne-coloured hinge strip crosses the width at the controller.
function flatNatural({bowl,box},x,z) {
  bowl(x+330,z,[[0,511,300,112,58],[12,525,310,115,58],[194,548,331,119,63],
    [332,625,362,142,56],[376,658,377,155,39],[388,651,373,155,40]],ceramic)
  bowl(x+329,z,[[388,648,365,156,41],[397,651,369,157,40]],p.frame)
  bowl(x+331,z,[[397,658,378,158,39],[415,658,378,158,39],[421,656,376,157,39]],ceramic)
  box(x+9,z-177,412,145,354,47,ceramic,16)
  box(x+150,z-166,419,11,332,37,['#bda680','satin'],3)
  box(x+154,z-161,450,3,322,8,p.steel,1)
  box(x+159,z-158,420,5,316,34,p.seam)
  // The front is round like the ceramic body. The hinge end is square.
  bowl(x+408,z,[[421,486,358,155,13],[450,486,358,155,13],[458,471,345,150,11]],ceramic)
  box(x+92,z-26,459,2,52,1,p.deviceEdge)
}

function toilet(base,x,z,spec) {
  const {box,bowl,round,block}=base
  const {bidet,integrated}=spec
  if (integrated) flatNatural(base,x,z)
  else {
    bowl(x+330,z,[[0,493,274,118],[154,538,299,117],[332,652,378,145],
      [390,658,384,150],[403,644,372,147]],ceramic)
    const back=bidet?199:180
    bowl(x+(back+651)/2,z,[[403,637-back,337,124],[418,643-back,342,126]],p.frame)
    bowl(x+(back+651)/2,z,[[418,651-back,351,126],[428,651-back,351,128],
      [463,638-back,340,126]],ceramic)
    if (bidet) {
      box(x+5,z-174,205,232,348,274,ceramic,24)
      box(x+28,z-80,478,24,160,4,p.steel,2)
      box(x+back,z-152,478,12,304,4,nickel)
    }
  }
  if (!bidet) {
    box(x+5,z-209,312,175,418,402,ceramic,26)
    box(x+4,z-213,709,178,426,6,p.frame)
    box(x,z-218,715,184,436,38,ceramic,15)
    round(x+82,z,752,28,5,p.steel)
  }
  block(x,z-222,180,444)
  block(x+60,z-193,600,386)
  base.occluders.push([[x+90,0,z-145],[x+583,404,z+145]])
  if (spec.paper) {
    paperHolder(base,spec.paper,spec.master)
    const sign=spec.paper.side
    if (spec.cleaner) {
      // Leave the outlet clear on the reversed 113 installation.
      const at=z+sign*(sign>0?213:283)
      base.rod(x,at,787,x+69,at,787,19,p.steel)
      base.rod(x+69,at,754,x+69,at,889,13,p.steel)
      base.rod(x+69,at,889,x+69,at-sign*68,889,16,p.steel)
      base.rod(x,at,472,x+44,at,472,20,p.steel)
      base.tube([[x+44,at,472],[x+69,at,130],[x+123,at+sign*38,112],
        [x+146,at+sign*55,315],[x+69,at,754]],6,p.steel)
    }
  }
}

export function bathroom(layer,item,spec,tile) {
  const [kind,x,z,w,d,side]=item
  const wet=kind==='bath' || kind==='shower'
  const swap=wet?d>w:Math.abs(w)===90
  // The long 197-P stall opens at the top of the plan, opposite the mixer.
  const flip=wet?side==='right' || (kind==='shower' && swap):w===180 || w===-90
  // Author the fittings once against the left wall. Transform their
  // entire layer, including collision and shadow bounds, in model.orient.
  const parts=id=>layer(id,flip,swap)
  const {base,upper}=parts('bath')
  const length=swap?d:w,depth=swap?w:d
  const u=swap?z:x,v=swap?x:z
  const left=flip?-u-(wet?length:0):u
  if (kind==='basin') {
    basin(base,left,v,spec.cabinet,tile)
    mirrorCabinet(parts('vanity').upper,spec.cabinet)
    if (spec.bar) towelBar(upper,spec.bar)
  } else if (kind==='wc') {
    toilet(base,left,v,spec)
  } else if (wet) {
    if (kind==='bath') tub(base,left,v,length,depth,spec.reverseApron)
    else showerScreen(parts('bath'),left,v,length,depth)
    showerSet(base,upper,left,v,depth,spec,kind==='bath')
  }
}
