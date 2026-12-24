import { sample } from './finishes.js'
import { roomAt } from './movement.js'
import { paint as p } from './geometry.js'

// Mirror coordinates also define the live reflection plane. The open cubbies
// at the toilet end and the trim should never be covered by that plane.
export function mirrorBounds([,x,z,angle],flat=false) {
  const side=angle===180 || angle===-90?-1:1
  const transposed=Math.abs(angle)===90
  const axis=transposed?z:x, u=transposed?x:z
  const plane={front:axis-side*62,side,transposed}
  if (flat) return {...plane,start:u-350,width:700,bottom:1160,height:960}
  return {...plane,start:u-405,width:1132,bottom:1192,height:938}
}

function mirrorCabinet({box},decor,item) {
  const [,x,z]=item
  const wall=x-220, left=z-420, length=1470
  const {front,start,width,bottom,height}=mirrorBounds(item)
  const end=start+width
  const finish=['#bca38b','walnut']
  box(wall+2,left,1176,16,length,970,p.frame)
  box(wall+12,left,1176,124,width+24,970,'#797771')
  for (const y of [1176,2130]) box(wall+10,left,y,145,length,16,p.frame)
  for (const t of [left,end+6,left+length-17]) box(wall+10,t,1192,141,16,height,p.frame)
  box(front-12,start,bottom,12,width,height,p.mirror,4)
  box(front,start+width/2-2,bottom,4,4,height,p.steel)
  for (const t of [start+width/2-60,start+width/2+51])
    box(front,t,bottom+19,10,9,122,p.steel,3)
  // Open niches, a stone ledge clear of the mixer and a recessed light rail.
  for (const y of [1500,1810]) box(wall+14,end+20,y,138,285,17,finish)
  decor.box(wall+65,left+24,1168,50,length-48,9,p.glow)
  box(wall+1,left,1090,176,length,28,p.stone,6)
  box(wall+6,left+10,1078,129,length-20,12,p.steel)
  decor.round(x-129,z+476,1118,33,118,p.wood)
  decor.round(x-129,z+476,1236,14,29,p.black)
  for (const y of [1192,1517]) for (let i=0;i<2;i++) {
    const t=end+94+i*111
    decor.round(wall+88,t,y,39,146+i*43,i?p.trim:p.dark)
    decor.round(wall+88,t,y+146+i*43,28,18,p.steel)
  }
}

function bathShelves({box,rod},decor,x,z,w) {
  const left=x+w*.54, width=w*.41
  for (const y of [1060,1470]) {
    box(left,z+4,y,width,142,23,p.stone,6)
    for (const u of [left+31,left+width-31]) {
      box(u-9,z+3,y-38,18,95,38,p.steel,4)
      rod(u,z+124,y+18,u,z+124,y+80,5,p.steel)
    }
    rod(left+31,z+124,y+80,left+width-31,z+124,y+80,5,p.steel)
  }
  for (let i=0;i<3;i++) {
    const u=left+91+i*92
    decor.round(u,z+64,1083,32,143+i*20,[p.wood,p.trim,p.seam][i])
    decor.round(u,z+64,1226+i*20,19,21,p.steel)
  }
}

function basin({box,bowl,round,rod,block},x,z,furnished) {
  if (furnished) {
    box(x-219,z-283,417,418,566,289,p.trim,29)
    box(x+194,z-264,619,7,528,6,p.frame)
  } else {
    round(x,z,526,32,215,p.steel)
    rod(x-220,z,552,x,z,552,27,p.steel)
  }
  bowl(x,z,[
    [678,405,563,42],[831,440,600,48],[853,440,600,48],[864,421,582,44],
    [864,297,451,108],[856,282,436,106],[761,238,383,98],[733,192,328,89],[728,155,290,75],
  ],p.trim)
  round(x,z,728,27,6,p.steel)
  round(x-176,z,864,21,162,p.steel)
  rod(x-176,z,1012,x+27,z,1012,13,p.steel)
  round(x+20,z,989,14,24,p.steel)
  box(x-191,z-13,1033,88,26,10,p.steel,4)
  round(x-176,z,1022,12,13,p.steel)
  block(x-220,z-300,440,600)
}

// The WC symbol lies at the wall, so sample just inside the room.
export function bathroomSpec(plan,[kind,x,z,angle,depth]) {
  // The regular shared bathroom has a tub mixer with a hand shower.
  // The penthouse tub rooms additionally list a rain set and corner shelf.
  if (kind==='bath' || kind==='shower') {
    const room=roomAt(plan,x+angle/2,z+depth/2)
    const rain=kind==='shower' || !!plan.spec?.terraces
    const reverseCorner=room==='욕실 2' && ['192','197'].includes(plan.key)
    return {rain,reverseCorner}
  }
  if (kind!=='wc' && kind!=='basin') return {}
  const a=angle*Math.PI/180
  const name=roomAt(plan,x+100*Math.cos(a),z+100*Math.sin(a))
  const number=Number(name?.split(' ')[1])
  const bidet=['152','171'].includes(plan.key) ? number===3 :
    number===2 || (['192','197'].includes(plan.key) && number===4)
  return {bidet:!!plan.selection?.bidet || bidet,integrated:!!plan.selection?.bidet,under:!!plan.spec?.terraces && [2,3].includes(number)}
}

function showerSet(base,upper,x,z,d,spec,bath) {
  const mid=z+d/2
  const mixer=bath?736:905
  const rail=mid+(spec.rain?112:145)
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
  for (const y of [989,1820]) (y<1050?base:upper).rod(x,bar,y,x+70,bar,y,14,chrome)
  base.rod(x+70,bar,spec.rain?mixer:953,x+70,bar,1050,11,chrome)
  upper.rod(x+70,bar,1050,x+70,bar,spec.rain?2070:1850,11,chrome)
  upper.rod(x+70,bar,1390,x+94,rail,1390,17,chrome)
  upper.rod(x+84,rail,1330,x+119,rail,1528,13,chrome,18)
  upper.rod(x+108,rail,1542,x+142,rail,1532,55,chrome)
  upper.rod(x+142,rail,1532,x+145,rail,1531,47,'#777976')
  // The hose hangs from the diverter and returns to the handpiece.
  const low=bath?365:432
  upper.tube([[x+93,mid+55,mixer],[x+135,mid+46,low+120],
    [x+171,mid+98,low],[x+147,rail+71,low+48],[x+96,rail+51,965],[x+84,rail,1336]],7,chrome)
  if (!spec.rain) return
  upper.rod(x+70,mid,2070,x+404,mid,2070,13,chrome)
  upper.round(x+394,mid,2040,15,30,chrome)
  upper.round(x+394,mid,2020,118,22,chrome)
  upper.round(x+394,mid,2017,109,4,'#929693')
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

export function bathroom(layer,item,furnished,spec) {
  const [kind,x,z,w,d,side]=item
  if ((kind==='basin' || kind==='wc') && Math.abs(w)===90) {
    const flip=w<0
    return bathroom(id=>layer(id,0,0,flip,true),[kind,flip?-z:z,x,0],furnished,spec)
  }
  if ((kind==='bath' || kind==='shower') && d>w) {
    return bathroom(id=>layer(id,0,0,false,true),[kind,z,x,d,w],furnished,spec)
  }
  if (side==='right' || w===180) {
    const flipped=kind==='shower' ? [kind,-x-w,z,w,d] : [kind,-x,z,0]
    // Build a right-wall fixture in reflected coordinates, then reflect its batch once.
    return bathroom(id=>layer(id,0,0,true),flipped,furnished,spec)
  }
  const {base,upper,glass}=layer('bath')
  const vanity=layer('vanity').upper, decor=furnished?layer('bathDecor').upper:null
  const {box,bowl,round,block} = base
  if (kind==='basin') {
    basin(base,x,z,furnished)
    if (spec.under) {
      // The inset rim surrounds the bowl, leaving the mixer and drain clear.
      for (const dz of [-355,300]) box(x-220,z+dz,817,440,55,47,p.stone,4)
      for (const dx of [-220,149]) box(x+dx,z-300,855,71,600,10,p.stone,3)
    }
    if (furnished) mirrorCabinet(vanity,decor,item)
    else {
      const {front,start,width,bottom,height}=mirrorBounds(item,true)
      vanity.box(x-220,start-6,bottom-6,154,width+12,height+12,p.frame,4)
      vanity.box(front-4,start,bottom,4,width,height,p.mirror)
      vanity.box(front,start+width/2-2,bottom,3,4,height,p.steel)
      vanity.box(x-220,start-12,1070,190,width+24,26,p.stone,4)
    }
    return
  }
  if (kind==='wc') {
    if (spec.integrated) {
      // Flat Natural one-piece bowl, low lid and a narrow hinge trim.
      bowl(x+330,z,[[0,475,264,86],[160,536,289,89],[330,652,378,148],
        [399,658,384,150],[411,642,372,145]],p.trim)
      box(x+3,z-165,390,240,330,66,p.trim,24)
      box(x+177,z-174,420,474,348,41,'#fffefa',20)
      box(x+159,z-159,454,16,318,4,p.steel)
      box(x+43,z-80,455,24,160,3,p.frame)
      block(x,z-192,660,384)
      return
    }
    box(x+67,z-162,0,440,324,341,p.trim,96)
    box(x+60,z-193,247,595,386,182,p.trim,90)
    box(x+60,z-193,432,595,386,58,'#f7fafa',28)
    if (spec.bidet) {
      box(x+10,z-190,72,226,380,348,p.trim,42)
      box(x+14,z-191,425,221,382,87,p.trim,23)
      box(x+28,z-74,510,44,148,4,'#b4bdbe',2)
    } else {
      box(x,z-222,330,180,444,382,p.trim,28)
      round(x+82,z,711,31,5,p.steel)
    }
    block(x,z-222,180,444)
    block(x+60,z-193,595,386)
    return
  }
  const bath = kind==='bath'
  if (bath) {
    bowl(x+w/2,z+d/2,[
      [0,w-10,d-10,23],[476,w-10,d-10,23],[482,w,d,25],[504,w,d,25],[510,w-12,d-12,28],
      [510,w-152,d-146,125],[494,w-178,d-174,125],[177,w-312,d-242,184],
      [137,w-349,d-272,183],[120,w-418,d-312,170],
    ],p.trim)
    round(x+260,z+d/2,120,40,6,p.steel)
    base.occluders.push([[x,0,z+d-75],[x+w,510,z+d]])
    block(x,z,w,d)
  } else {
    box(x,z,4,w,d,20,sample('IR SPO WHITE','bathTile'))
    box(x+126,z+157,26,113,113,4,p.steel)
    box(x,z+d-15,0,w*.53,28,24,p.steel)
    glass.box(x,z+d-10,16,w*.53,14,2090,p.mirror)
    upper.box(x+w*.53,z+d-18,0,24,30,2120,p.steel)
    block(x,z+d-13,w*.53,18)
  }
  showerSet(base,upper,x,z,d,spec,bath)
  if (furnished) bathShelves(vanity,decor,x,z,w)
}
