import { insideRing, roomAt } from '../plan/pointInRoom.js'
import { ceilingHeightFor, trayHeightFor } from '../plan/ceilingLayout.js'
export { insideRing, roomAt } from '../plan/pointInRoom.js'
import { screenLeaves, screenTrack, startsClosed } from '../plan/doors.js'
import { usesPlanProfile, windowSeat } from './types.js'

// x,z are local plan coordinates even for a mirrored home. Eye height,
// viewing angles and the walking clearance are viewer settings in mm.
export const radius = 155
// Stay below the door frames and the cupboard over the refrigerator, so a
// raised eye still fits wherever the visitor can walk.
export const eyeLevels = [300,1850]

export function raise(eye,dy) {
  eye.y=Math.min(eyeLevels[1],Math.max(eyeLevels[0],eye.y+dy))
}

function windowPoint({opening,side},u,depth) {
  const n=opening.axis+side*depth
  return opening.vertical?[n,u]:[u,n]
}

function screenName({screen,rooms}) {
  if (screen.style==='entry') return rooms.includes('부현관')?'부현관 중문':'현관중문'
  if (screen.style==='divider') return (rooms.includes('스터디룸')?'스터디룸':'멀티룸')+' 유리문'
  return rooms.find(r=>r.startsWith('침실 '))+' 세로살 유리문'
}

// Frame both ends of a slide from the exposed side of the track. For a
// multi-room, look out into the passage rather than standing in the hall.
export function screenViews(plan,doors,boxes) {
  const views={}
  const y=ceilingHeightFor(plan)/2
  for (const door of doors) {
    const {screen:o,rooms}=door
    if (!o) continue
    const entry=o.style==='entry'
    const room=entry?'복도':rooms.includes('스터디룸')?'침실 2':rooms.includes('멀티룸')?'멀티룸':
      rooms.find(r=>r.startsWith('침실 '))
    const side=rooms.indexOf(room)===0?-1:1
    const leaves=screenLeaves(o)
    const track=screenTrack(leaves)
    const u=track.start+track.length/2
    const point=(s,n)=>o.vertical?[n,s]:[s,n]
    const target=point(u,o.panels===1?leaves[0].axis:o.axis)
    const distances=entry?[1100,985,875,740]:[1940,1730,1450,1200]
    for (const depth of distances) {
      const shift=entry?0:o.direction*420
      const eye=point(u+shift,o.axis+side*depth)
      if (roomAt(plan,...eye)!==room || !clearAt(...eye,boxes)) continue
      views[screenName(door)]=[...eye,...target,entry?y:y+100,y,track.length]
      break
    }
  }
  return views
}

// Keep both the closed and retracted grips in the same view. Try the
// opposite jamb when an installed wardrobe occupies the first viewpoint.
export function handleViews(plan,windows,boxes) {
  const views={}
  // Some dressing-room options absorb bedroom 2.
  const bedroom=windows.some(w=>w.room==='침실 2' && w.opening.exterior)?'침실 2':'침실 3'
  for (const room of ['거실',bedroom,'침실 1']) {
    const bay=windows.filter(w=>w.room===room && (room==='침실 1'?!w.opening.exterior:w.opening.exterior))
      .sort((a,b)=>(b.opening.end-b.opening.start)-(a.opening.end-a.opening.start))[0]
    if (!bay) continue
    const name=room==='침실 1'?'발코니 분합창 손잡이':room+' 창 손잡이'
    for (const u of bay.positions) {
      const dir=u<(bay.opening.start+bay.opening.end)/2?1:-1
      const offset=bay.outer?150:0
      const target=windowPoint(bay,u+dir*offset,bay.outer?120:65)
      const eye=windowPoint(bay,u+dir*(offset+180),bay.outer?600:510)
      if (roomAt(plan,...eye)!==room || !clearAt(...eye,boxes)) continue
      views[name]=[...eye,...target,bay.y+85,bay.y]
      break
    }
  }
  return views
}

// Stand close to the widest living-room window, in the middle of its widest
// pane, with the eyes just below the horizon. Without the balcony
// extension, step out to the parapet in front of that window.
export function outlookView(plan,windows,boxes) {
  const front = ({opening})=>opening.vertical?0:1
  const bays=windows.filter(w=>w.room==='거실')
    .sort((a,b)=>front(b)-front(a) ||
      (b.opening.end-b.opening.start)-(a.opening.end-a.opening.start))
  for (const bay of bays) {
    const {start,end,exterior}=bay.opening, width=end-start
    const edges=[0,...bay.dividers,width]
    const spots=exterior ? edges.slice(1).map((edge,i)=>[(edges[i]+edge)/2,edge-edges[i]])
      .sort((a,b)=>b[1]-a[1]).map(([middle])=>middle) : [.5,.27,.73].map(share=>share*width)
    for (const spot of spots) for (const depth of exterior?[850,1050,1300,700]:[-1200,-1000,-800,-600]) {
      const u=start+spot
      const eye=windowPoint(bay,u,depth)
      if (!roomAt(plan,...eye)?.startsWith(exterior?'거실':'발코니') || !clearAt(...eye,boxes)) continue
      return [...eye,...windowPoint(bay,u,-4000),1490,1130]
    }
  }
}

export function nearbySash(sashes,eye,room) {
  let nearest, distance=1100
  for (const sash of sashes) {
    if (sash.room!==room) continue
    const [x,z]=windowPoint(sash,sash.u+(sash.isOpen?sash.shift:0),sash.face)
    const dx=x-eye.x,dz=z-eye.z,d=Math.hypot(dx,dz)
    if (d<distance && dx*Math.sin(eye.yaw)-dz*Math.cos(eye.yaw)>d*.8) {
      distance=d
      nearest=sash
    }
  }
  return nearest
}

// Step back into the open passage for a view of all four edges, including
// wide penthouse living rooms. Stay clear of the island and dining table.
export function trayView(plan,tray,boxes,living) {
  const trayHeight=trayHeightFor(plan)
  const {x,z,w,d,room}=tray
  const direction=room==='거실'?-1:1
  // In the kitchen, keep the eye on the dining side of the doorway.
  const distance=room==='주방'?Math.min(w*.46,1500):w*.46
  for (let gap=Math.max(1080,distance);gap>0;gap-=100) {
    const at=z+direction*(d/2+gap)
    if (plan.key==='84A' && plan.expanded && at<living[1]) continue
    if (['거실','주방','복도'].includes(roomAt(plan,x,at)) && clearAt(x,at,boxes))
      return [x,at,x,z,1200,trayHeight]
  }
  return [living[0],living[1],x,z,1200,trayHeight]
}

// A display replaces a pantry in some layouts. Give it a camera target
// without introducing a fictitious room into the floor area calculation.
export function kitchenView(plan) {
  if (plan.key==='99' && plan.paid.kitchen)
    return {name:'팬트리 2',pose:[6560,4160,4910,3690,1310]}
  const display=plan.fittings.find(f=>f.display)?.display
  if (!display) return
  const {vertical,start,length,front,left,right}=display
  const mid=start+(length+left-right)/2
  const [x,z]=({
    '74':[8875,4390],'84A':[7470,5440],'84C':[9000,5850],'113':[9510,4720],
    '152':[2850,4410],'171':[2900,5000],
  })[plan.key] ?? [33850,4240]
  return {name:'주방 장식장',pose:[x,z,vertical?front:mid,vertical?mid:front,1380]}
}

// Frame the complete run so the view stays put when the appliance set
// changes. Step beside the peninsula in the 84B and 84C kitchens.
export function fridgeView(plan,boxes) {
  const bay=plan.fittings.find(f=>f.bay)?.bay
  if (!bay) return
  const {vertical,reverse,opening,sides:[a,b]}=bay
  const axis=vertical?1:0
  const mid=(a[axis]+b[axis]+b[axis+2])/2
  // Look past the end of the island to keep the bottom drawers in view.
  const shift=({'63':700,'74':700,'84A':900,'192':550,'197':550})[plan.key]??0
  const target=opening[axis]+opening[axis+2]/2
  const positive=vertical===reverse
  const face=opening[1-axis]+(positive?opening[3-axis]:0)
  const point=(u,v)=>vertical?[v,u]:[u,v]
  const height=ceilingHeightFor(plan)/2
  for (const distance of [height*1.85,1850,1450,1050]) {
    const n=face+(positive?distance:-distance)
    for (const offset of [shift,-850,850,0]) {
      const [x,z]=point(mid+offset,n)
      if (!clearAt(x,z,boxes) || !['주방','거실'].includes(roomAt(plan,x,z))) continue
      return [x,z,...point(target,face),height+85,height-40]
    }
  }
}

// Face the sink wall from the aisle, above the worktop. In 171-P the run is in the prep kitchen.
export function upperCabinetView(plan) {
  if (!plan.selection.kitchen) return
  const pose={
    '63':[7850,1950,7980,205],
    '74':[7950,1950,7920,205],
    '84A':[9020,3380,7460,710],
    '84B':[8170,8720,10425,9220],
    '84C':[10020,2480,12360,2920],
    '99':[9100,3460,8260,205],
    '113':[9510,3360,9960,205],
    '152':[6610,2960,6160,200],
    '171':[7510,1850,5900,285],
    '192':[34240,3540,34310,1060],
    '197':[34240,3540,34310,1060],
  }[plan.key]
  return [...pose,1460,plan.spec?.terraces?1840:1720]
}

function towerViewpoints(expanded) {
  const rooms={
    '거실':expanded?[5530,10770,6560,14900,1370]:[5350,10700,5920,13750,1360],
    '주방':expanded?[5670,10130,10040,9130,1460]:[5530,10330,7630,8400,1420],
    '현관':[2210,5830,4750,5820],
    '복도':[4480,5210,4470,9710],
    '침실 1':[3260,11880,1810,13450],
    '침실 2':expanded?[5610,4200,8140,4530]:[5490,3850,7180,4230],
    '침실 3':[4470,2550,expanded?7990:6100,1320],
    '욕실 1':[3560,4200,2310,3700,1210],
    '욕실 2':[2400,9060,3515,9240,1210],
    '팬트리 1':[2550,5520,2850,7220,1280],
    '실외기실':[1260,14450,630,15300],
  }
  const dressing=[1010,8750,920,6860]
  const powder=[1160,10030,490,9450]
  return expanded ? {...rooms,
    '팬트리 2':[4250,6990,5900,6990,1280],
    '드레스룸 1':dressing,'드레스룸 2':[6970,6490,7050,7530],
    '파우더룸':powder,'다용도실':[9840,7250,8990,5890],
    '침실 1 발코니':[3080,14650,1750,14570],
  } : {...rooms,
    '파우더룸':dressing,'드레스룸':powder,
    '알파룸':[5620,6150,7510,6980],
    '발코니 1':[2940,14670,7490,14670],
    '발코니 2':[9720,10140,9570,5820],
    '발코니 3':[7020,2160,7860,820],
  }
}

export function viewpoints(expanded,type='84A') {
  if (type==='84B') return towerViewpoints(expanded)
  return {
    '거실':[8220,5390,8220,9900,1250],
    '주방':expanded ? [8270,5710,8000,650,1490] : [8570,5930,7670,2450,1470],
    '현관':[2820,3500,2840,5860],
    '복도':[3210,5835,8420,5920],
    '침실 1':[11000,6110,13650,7075],
    '침실 2':[5470,7010,4070,expanded?9180:8270],
    '침실 3':[2580,6990,1120,expanded?9190:8270],
    '욕실 1':[1580,5800,365,5280,1210],
    '욕실 2':[12010,4630,10775,4140,1210],
    '드레스룸':[13215,3530,13215,1180],
    '파우더룸':[12790,4760,14050,4500],
    // The two shallow pantries are best seen through their doorways.
    '팬트리 1':[2430,3870,4150,3900,1250],
    '팬트리 2':[expanded?6590:6390,4270,4370,4270,1260],
    '실외기실':[12920,9410,14000,9680],
    ...(expanded ? {
      '발코니':[10970,9460,12220,9380],
      '다용도실':[10140,1180,11690,1230],
      '팬트리 3':[5640,2810,5190,1520],
    } : {
      '발코니 1':[10825,9390,5210,9300],
      '발코니 2':[7460,770,10300,750],
      '수납공간':[6180,4520,4990,3290],
    }),
  }
}

// In long aisles the shelf posts mask the vanity from the back wall.
// The three 113 powder rooms face the vanity from the bedroom entrance.
const dressingViews={
  '74':['드레스룸',[12990,2640,13300,4230,1340]],
  '84A':['드레스룸',[12960,2960,13500,4620,1370]],
  '84B':['드레스룸 1',[1040,7980,650,9800,1370]],
  '84C':['드레스룸',[13100,4410,13550,5830,1370]],
  '99':['드레스룸',[14060,2650,14700,4460,1370]],
  '197':['드레스룸 2',[43510,3735,45530,3330,1370]],
  multi:['파우더룸',[15090,3940,16100,4770,1370,1170]],
  wrap:['파우더룸',[15080,5210,16100,3570,1300,1110]],
  split:['파우더룸',[15920,5160,17630,4650,1300,1160]],
}

// Look along the longest clear line through the room label, with the
// living room facing the front glazing and the kitchen facing the rear.
export function roomViews(plan,boxes) {
  const views={}
  const dress=plan.paid?.dress
  const target=dress && dressingViews[plan.key==='113'?dress:plan.key]
  for (const {room,x,y:z,rings} of plan.rooms) {
    const fits=(a,b,clearance)=>rings.some(r=>insideRing(r,a,b)) && clearAt(a,b,boxes,clearance)
    if (room===target?.[0] && fits(target[1][0],target[1][1])) {
      views[room]=target[1]
      continue
    }
    // A long sight line often starts inside the shower facing the open
    // door. Look back towards the basin from the dry side of the room.
    const vanity=room.startsWith('욕실') && plan.installation.vanities.find(c=>c.main && c.room===room)
    if (vanity) {
      const {item,transposed,side,wall,toilet}=vanity
      const u=item[transposed?1:2],offset=vanity.under?0:(toilet??u)-u
      const at=(depth,t)=>transposed?[t,wall+side*depth]:[wall+side*depth,t]
      for (const shift of offset>0?[.8,.42,0]:[.15,0]) {
        for (let d=1420;d>=970;d-=50) {
          const eye=at(d,u+offset*shift)
          if (!fits(...eye,radius+55)) continue
          views[room]=[...eye,...at(220,u+offset*.17),1210]
          break
        }
        if (views[room]) break
      }
      if (views[room]) continue
    }
    let best=-1
    // With its door shut, the aisle of a walk-through pantry is too narrow
    // for the coarse offsets. Only then search in finer steps.
    for (const shifts of [[0,250,-250,500,-500],[50,-50,100,-100,150,-150,200,-200]]) {
      for (const [dx,dz] of [[0,1],[1,0],[.707,.707],[-.707,.707]]) {
        for (const shift of shifts) {
          const a=x+dz*shift,b=z-dx*shift
          if (!fits(a,b)) continue
          function extent(step) {
            let t=0
            while (fits(a+dx*(t+step),b+dz*(t+step))) t+=step
            return t
          }
          const lo=extent(-120),hi=extent(120)
          const score=(hi-lo)*(dx===0 && ['거실','주방'].includes(room)?2.5:1)-Math.abs(shift)
          if (score<=best) continue
          const reverse=room==='주방'
          const start=(reverse?hi:lo)*.75, end=reverse?lo-100:hi+100
          if (!fits(a+dx*start,b+dz*start)) continue
          best=score
          views[room]=[a+dx*start,b+dz*start,a+dx*end,b+dz*end]
        }
      }
      if (views[room]) break
    }
    if (!views[room]) views[room]=[x,z,x,z+500]
  }
  return views
}

// Face into the shelves from just inside the opening. In particular,
// looking along the long axis in 84C would face the back of the hall unit.
const pantryViews={
  '74':['팬트리 2',[5435,4640,5250,3520,1300]],
  '84C':['팬트리 1',[5040,5460,6010,5140,1290]],
  '113':['주방팬트리',[6930,1580,5380,1430,1310]],
  '171':['팬트리 2',[1150,3030,1480,1620,1300]],
  '192':['팬트리 2',[27700,5070,27700,2230,1300]],
  '197':['팬트리 2',[27700,5070,27700,2230,1300]],
}

// Retain the authored views of unaffected spaces, including pantry
// entrances. A converted room needs a camera inside its new footprint.
export function planViews(plan,boxes) {
  if (usesPlanProfile(plan.key)) {
    const views=roomViews(plan,boxes)
    if (plan.paid.kitchen) {
      const kitchen={
        '84C':[7960,2220,11530,2880,1470],
        '74':[8360,4050,7550,970,1460],
        '99':[8390,4660,8110,930,1490],
      }[plan.key]
      if (kitchen && clearAt(kitchen[0],kitchen[1],boxes)) views['주방']=kitchen
    }
    const target=plan.selection?.kitchen && pantryViews[plan.key]
    if (target) {
      const [name,pose]=target
      if (views[name] && clearAt(pose[0],pose[1],boxes)) views[name]=pose
    }
    return views
  }
  const fixed=viewpoints(plan.expanded,plan.key)
  if (!Object.keys(plan.paid).length) return fixed
  const views=roomViews(plan,boxes)
  for (const name of Object.keys(views)) {
    if (!fixed[name]) continue
    if (plan.paid.bedroom==='storage' && name==='침실 2') continue
    if (plan.paid.dress && /드레스룸|파우더룸/.test(name)) continue
    const [x,z]=fixed[name]
    if (clearAt(x,z,boxes)) views[name]=fixed[name]
  }
  return views
}

// Doors that start closed are usually opened after a viewpoint is chosen.
// Keep the viewpoints clear of both positions of those leaves.
export function viewObstacles(model) {
  return [...model.obstacles,...model.doors.filter(d=>startsClosed(d.rooms))
    .flatMap(d=>(d.isOpen?d.closed:d.open).userData.obstacles)]
}

export function nearbyDoor(doors,eye,room) {
  if (room.endsWith('문')) return doors.find(d=>d.screen && screenName(d)===room)
  let nearest=null, distance=1460
  for (const door of doors) {
    const dx=door.at[0]-eye.x, dz=door.at[1]-eye.z, d=Math.hypot(dx,dz)
    // From the entry view the pantry can be closer than the glass door
    // straight ahead. Prefer a visible slider in this room while facing it,
    // or the door of a pantry that is viewed from outside.
    if ((door.closedGlass || room.startsWith('팬트리')) && door.rooms.includes(room) && d<2300 &&
        dx*Math.sin(eye.yaw)-dz*Math.cos(eye.yaw)>d*.9) return door
    if (d<distance) { nearest=door; distance=d }
  }
  return nearest
}

export function clearAt(x,z,boxes,clearance=radius) {
  return boxes.every(([l,t,w,d])=>{
    const dx=Math.max(l-x,0,x-l-w), dz=Math.max(t-z,0,z-t-d)
    return dx*dx+dz*dz>=clearance*clearance
  })
}

// Split long camera moves, then slide along the free axis at a corner.
export function move(eye,dx,dz,boxes,outline) {
  const steps=Math.ceil(Math.hypot(dx,dz)/(radius/2))
  function clear(x,z) { return insideRing(outline,x,z) && clearAt(x,z,boxes) }
  for (let i=0;i<steps;i++) {
    if (clear(eye.x+dx/steps,eye.z)) eye.x+=dx/steps
    if (clear(eye.x,eye.z+dz/steps)) eye.z+=dz/steps
  }
}
