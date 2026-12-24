import { insideRing } from '../plan/pointInRoom.js'
export { insideRing, roomAt } from '../plan/pointInRoom.js'
import { usesPlanProfile } from './types.js'

// x,z are local plan coordinates even for a mirrored home. Eye height,
// viewing angles and the walking clearance are viewer settings in mm.
export const radius = 155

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
    '74':[8875,4390],'84A':[6640,4650],'84C':[9000,5850],'113':[9510,4720],
    '152':[2850,4410],'171':[2900,5000],
  })[plan.key] ?? [33850,4240]
  return {name:'주방 장식장',pose:[x,z,vertical?front:mid,vertical?mid:front,1380]}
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
    '욕실 1':[3390,4210,2310,3450,1400],
    '욕실 2':[2220,9380,3500,8970,1400],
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
    '욕실 1':[1490,5800,365,5140,1420],
    '욕실 2':[11910,4620,10775,3990,1420],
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

// Look along the longest clear line through the room label, with the
// living room facing the front glazing and the kitchen facing the rear.
export function roomViews(plan,boxes) {
  const views={}
  for (const {room,x,y:z,rings} of plan.rooms) {
    const fits=(a,b)=>rings.some(r=>insideRing(r,a,b)) && clearAt(a,b,boxes)
    let best=-1
    for (const [dx,dz] of [[0,1],[1,0],[.707,.707],[-.707,.707]]) {
      for (const shift of [0,250,-250,500,-500]) {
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

export function nearbyDoor(doors,eye,room) {
  let nearest=null, distance=1460
  for (const door of doors) {
    const dx=door.at[0]-eye.x, dz=door.at[1]-eye.z, d=Math.hypot(dx,dz)
    // From the entry view the pantry can be closer than the glass door
    // straight ahead. Prefer a visible slider in this room while facing it.
    if (door.closedGlass && door.rooms.includes(room) && d<2300 &&
        dx*Math.sin(eye.yaw)-dz*Math.cos(eye.yaw)>d*.9) return door
    if (d<distance) { nearest=door; distance=d }
  }
  return nearest
}

export function clearAt(x,z,boxes) {
  return boxes.every(([l,t,w,d])=>{
    const dx=Math.max(l-x,0,x-l-w), dz=Math.max(t-z,0,z-t-d)
    return dx*dx+dz*dz>=radius*radius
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
