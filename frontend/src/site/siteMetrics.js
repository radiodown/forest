import towers from './cad/towers.json' with {type:'json'}
import network from './cad/walks.json' with {type:'json'}
import { amenities, heights } from './amenities.js'
import { placesAt } from './site.js'
import { metres } from './coordinates.js'
export { metres }

const length = ([x,y],[u,v]) => Math.hypot(x-u, y-v)
const coords = p => [p.x,p.y]
const loop = (ring,fn) => ring.forEach((p,i)=>fn(p,ring[(i+1)%ring.length]))

// Decode one subpath from the compact CAD layers (M followed by relative segments).
export function vertices(path) {
  let x=0, y=0
  return Array.from(path.matchAll(/([Mlhv])(-?\d+)(?: (-?\d+))?/g), ([,op,a,b])=>{
    if (op!=='v') x+=Number(a)
    if (op==='v') y+=Number(a)
    else if (b) y+=Number(b)
    return [x/100,y/100]
  })
}
export const outlines = Object.fromEntries(Object.entries(towers).map(([id,t])=>[id,vertices(t.outline)]))

export function nearest(p,ring) {
  let best = {d:Infinity}
  loop(ring,([x,y],[u,v])=>{
    const dx=u-x, dy=v-y
    const t = Math.min(1,Math.max(0,((p[0]-x)*dx+(p[1]-y)*dy)/(dx*dx+dy*dy || 1)))
    const q = [x+t*dx,y+t*dy]
    const d = length(p,q)
    if (d < best.d) best = {d,q}
  })
  return best
}

export function gaps(id) {
  const ring = outlines[id]
  return Object.entries(outlines).filter(([other])=>other!==id).map(([other,target])=>{
    let best = {distance:Infinity}
    function measure(a,b,reverse) {
      for (const p of a) {
        const {d,q} = nearest(p,b)
        if (d*metres < best.distance) best = {id:other, distance:d*metres, path:reverse?[q,p]:[p,q]}
      }
    }
    measure(ring,target,false)
    measure(target,ring,true)
    return best
  }).sort((a,b)=>a.distance-b.distance)
}

const surroundings = [
  ['분리수거장',amenities.filter(p=>p.category==='bins')],
  ['급기구',amenities.filter(p=>p.floor==='G' && p.category==='inlet')],
  ['배기구',amenities.filter(p=>p.floor==='G' && p.category==='outlet')],
  ['차량 출입구',amenities.filter(p=>p.category==='vehicle')],
  ['놀이터',placesAt('G').filter(p=>p.name.includes('놀이터'))],
  ['주차 경사로',placesAt('B1').filter(p=>p.category==='ramp')],
]
export function nearby(id) {
  return surroundings.map(([name,places])=>{
    let best = {distance:Infinity}
    for (const place of places) {
      const p = coords(place)
      const {d,q} = nearest(p,outlines[id])
      if (d*metres < best.distance) best = {name, distance:d*metres, path:[q,p], place}
    }
    return best
  }).sort((a,b)=>a.distance-b.distance)
}

// Representative transverse coordinates of living-room glazing by line,
// in published site-plan order. Project to the outer wall along that line's
// existing facade direction. Penthouses use their published line number.
const axes = {
  201:[337,315], 202:[532,548,565,582,386,364], 203:[531,548,565,571,552,530],
  204:[539,554,570,587,654,631], 205:[539,554,570,587,770,748], 206:[536,554,571,588,890,867],
  207:[466,482,500,881,864,848], 208:[464,479,497,765,746,727], 209:[464,480,497,633,615,595],
  210:[464,480,497,514,489,467], 211:[463,480,391,373,356,339], 212:[476,493,510,526,245,225],
  213:[391,411,189,168], 214:[318,334,351,268,248,226], 215:[385,405,425,323,306],
  216:[385,405,425,543,525], 217:[386,404,423,676,658], 218:[403,419,436,785],
  219:[389,407,424,441,896], 220:[864,848,833,817], 221:[780,761,742,723],
  222:[337,639,621,604,585], 223:[321,522,505,488,471], 224:[303,320,399,382,363],
  225:[286,328,311],
}
export function facade(row) {
  const {buildingId:id,line,orientation} = row
  const right = orientation.siteRotation===-90
  const k = right ? 1:0
  const axis = axes[id][line-1]
  let front = -Infinity
  loop(outlines[id],(a,b)=>{
    if ((a[k] > axis) === (b[k] > axis)) return
    const t = (axis-a[k])/(b[k]-a[k])
    front = Math.max(front,a[1-k]+(b[1-k]-a[1-k])*t)
  })
  return {id, origin:right ? [front,axis] : [axis,front], direction:right ? [1,0]:[0,1],
    angle:orientation.azimuth, label:right ? '남동향' : '남서향'}
}

function rayDistance([x,y],[dx,dy],ring) {
  let distance=Infinity
  for (let i=0;i<ring.length;i++) {
    const [a,b]=ring[i], [c,e]=ring[(i+1)%ring.length]
    const u=c-a, v=e-b, det=dx*v-dy*u
    if (Math.abs(det)<1e-8) continue
    const t=((a-x)*v-(b-y)*u)/det, s=((a-x)*dy-(b-y)*dx)/det
    if (s>=0 && s<=1 && t>0 && t<distance) distance=t
  }
  return distance*metres
}

const towerGeometry=Object.entries(outlines).map(([id,ring])=>({id,ring,height:heights[id]}))

const eye = floor => floor===1 ? 1.5 : 3.55+(floor-2)*2.8+1.5
const rad=Math.PI/180

function firstHit(origin,direction,towers) {
  let hit
  for (const {id,ring} of towers) {
    const distance=rayDistance(origin,direction,ring)
    if (distance<(hit?.distance ?? Infinity)) hit={id,distance}
  }
  return hit
}

export function outlook(row,floor) {
  const face=facade(row)
  const {origin:[x,y],direction:[dx,dy]}=face
  const candidates=towerGeometry.filter(t=>t.id!==face.id && t.height>eye(floor))
  const hit=firstHit(face.origin,face.direction,candidates)
  // Keep the full centre line even when the first tower is far away.
  const range=Math.max(120,hit?.distance ?? 0)
  const nearby=candidates.filter(t=>nearest(face.origin,t.ring).d*metres<=range)
  const halfAngle=45
  const edge=[], sides=new Map()
  for (let angle=-halfAngle;angle<=halfAngle;angle+=.5) {
    const cos=Math.cos(angle*rad), sin=Math.sin(angle*rad)
    const u=dx*cos-dy*sin, v=dx*sin+dy*cos
    const target=angle===0 ? hit : firstHit(face.origin,[u,v],nearby)
    const span=Math.min(range,target?.distance ?? Infinity)/metres
    edge.push([x+u*span,y+v*span])
    // Each side tower gets its closest visible point. The front tower
    // keeps the distance along the centre line, even at a nearer corner.
    if (!target || target.distance>range || target.id===hit?.id) continue
    const previous=sides.get(target.id)
    if (!previous || target.distance<previous.distance) sides.set(target.id,{...target,angle})
  }
  const path=[face.origin,edge[(edge.length-1)/2]]
  return {...face,hit,path,edge,halfAngle,range,sides:[...sides.values()].sort((a,b)=>a.angle-b.angle)}
}

// NOAA General Solar Position Calculations. Local civil time is KST (UTC+9).
// https://gml.noaa.gov/grad/solcalc/solareqns.PDF
export const sunStep=10
export const dayMinutes=1440

function solarDay(date) {
  const [y,m,d]=date.split('-').map(Number)
  const start=Date.UTC(y,0,1)
  return {day:(Date.UTC(y,m-1,d)-start)/60000, year:(Date.UTC(y+1,0,1)-start)/60000}
}

function solarPosition({day,year},minutes) {
  const g=2*Math.PI*(day+minutes-720)/year
  const {sin,cos,atan2,asin}=Math
  const equation=229.18*(.000075+.001868*cos(g)-.032077*sin(g)-.014615*cos(2*g)-.040849*sin(2*g))
  const dec=.006918-.399912*cos(g)+.070257*sin(g)-.006758*cos(2*g)+.000907*sin(2*g)
    -.002697*cos(3*g)+.00148*sin(3*g)
  const lat=37.7*rad, lon=126.7
  const h=((minutes+equation+4*lon-9*60)/4-180)*rad
  const altitude=asin(sin(lat)*sin(dec)+cos(lat)*cos(dec)*cos(h))/rad
  const azimuth=(atan2(sin(h),cos(h)*Math.tan(lat)-Math.tan(dec)*cos(lat))/rad+180)%360
  const angle=(azimuth-32)*rad
  return {altitude,azimuth,direction:[sin(angle),-cos(angle)]}
}

export function sunAt(date,minutes) {
  return solarPosition(solarDay(date),minutes)
}

function solarBlockers(face,height) {
  return towerGeometry.filter(tower=>tower.id!==face.id && tower.height>height).map(tower=>{
    const minDistance=nearest(face.origin,tower.ring).d*metres
    return {...tower,maxSlope:(tower.height-height)/minDistance}
  })
}

function facesSun(face,sun) {
  return sun.direction[0]*face.direction[0]+sun.direction[1]*face.direction[1]>0
}

function sunBlocker(face,height,sun,towers,any=false) {
  const slope=Math.tan(sun.altitude*rad)
  let blocker
  for (const tower of towers) {
    if (slope>=tower.maxSlope) continue
    const distance=rayDistance(face.origin,sun.direction,tower.ring)
    if (tower.height>height+distance*slope && (!blocker || distance<blocker.distance)) {
      blocker={id:tower.id,distance}
      if (any) break
    }
  }
  return blocker
}

export function sunlight(row,floor,date,minutes) {
  const face=facade(row)
  const sun=sunAt(date,minutes)
  const height=eye(floor)
  const night=sun.altitude<=0
  const facing=facesSun(face,sun)
  const blocker=(!night && facing) && sunBlocker(face,height,sun,solarBlockers(face,height))
  const status=night?'태양이 지평선 아래에 있어요':!facing?'태양이 거실 창 뒤쪽에 있어요':blocker?blocker.id+'동 그림자 예상':'거실 직사광 예상'
  return {face, sun, status, night, blocker, facing}
}

// The sun as seen from a home whose living-room windows face +Z. `clear`
// tells whether no other tower stands between the sun and that facade.
export function homeSun(row,date,minutes) {
  const face=facade(row), sun=sunAt(date,minutes), height=eye(row.floor)
  const [nx,nz]=face.direction, [u,v]=sun.direction
  return {altitude:sun.altitude,direction:[u*nz-v*nx,u*nx+v*nz],
    clear:sun.altitude>0 && !sunBlocker(face,height,sun,solarBlockers(face,height),true)}
}

// The site latitude has a sunrise before noon and a sunset after noon year-round.
function horizonCrossing(day,start,end,rising) {
  while (end-start>1) {
    const minute=Math.floor((start+end)/2)
    if ((solarPosition(day,minute).altitude>0)===rising) end=minute
    else start=minute
  }
  return end
}

function sampleSunDay(face,height,towers,day,segments) {
  const sunrise=horizonCrossing(day,0,720,true)
  const sunset=horizonCrossing(day,720,dayMinutes,false)
  let directMinutes=0
  for (let start=sunrise;start<sunset;) {
    const end=Math.min(sunset,(Math.floor(start/sunStep)+1)*sunStep)
    const sun=solarPosition(day,(start+end)/2)
    const kind=!facesSun(face,sun)?'back':sunBlocker(face,height,sun,towers,true)?'shade':'direct'
    if (kind==='direct') directMinutes+=end-start
    if (segments) {
      const last=segments.at(-1)
      if (last?.kind===kind) last.end=end
      else segments.push({kind,start,end})
    }
    start=end
  }
  return {sunrise,sunset,directMinutes}
}

export function daylightProfile(row,floor,date) {
  const face=facade(row), height=eye(floor)
  const segments=[]
  const day=sampleSunDay(face,height,solarBlockers(face,height),solarDay(date),segments)
  const longestMinutes=Math.max(0,...segments.filter(part=>part.kind==='direct').map(part=>part.end-part.start))
  return {...day,segments,longestMinutes}
}

export function annualDirectMinutes(row,floor,year) {
  const face=facade(row), height=eye(floor), towers=solarBlockers(face,height)
  const {year:minutes}=solarDay(year+'-01-01')
  let total=0
  for (let day=0;day<minutes;day+=dayMinutes) {
    total+=sampleSunDay(face,height,towers,{day,year:minutes}).directMinutes
  }
  return Math.round(total/(minutes/dayMinutes))
}

export function shadowPath(sun) {
  if (sun.altitude<=0) return ''
  let path=''
  // Union of swept facade edges, using the same winding for each quad.
  for (const [id,ring] of Object.entries(outlines)) {
    const span=Math.min(1050,heights[id]/(metres*Math.tan(sun.altitude*rad)))
    const [x,y]=sun.direction.map(v=>+(-v*span).toFixed(2))
    loop(ring,([a,b],[c,d])=>{
      if ((c-a)*y-(d-b)*x>0)
        path+='M'+a+' '+b+'L'+c+' '+d+'l'+x+' '+y+'L'+(a+x).toFixed(2)+' '+(b+y).toFixed(2)+'Z'
    })
  }
  return path
}

export const destinations=Object.keys(network.stops)
const {points, edges}=network
const graph=points.map(()=>[])
for (const [i,j] of edges) {
  const w=length(points[i],points[j])
  graph[i].push([j,w])
  graph[j].push([i,w])
}
export const walksPath=edges.map(([i,j])=>'M'+points[i]+'L'+points[j]).join('')
export const entrances=(id,floor)=>amenities.filter(p=>p.category==='door' && p.floor===floor && p.tower===id)

export function walk(id,stop,door=0) {
  const [x,y,start]=network.stops[stop]
  const costs=points.map(()=>Infinity), next=[]
  const queue=new Set([start])
  costs[start]=length([x,y],points[start])
  while (queue.size) {
    let i
    for (const k of queue) if (i===undefined || costs[k]<costs[i]) i=k
    queue.delete(i)
    for (const [j,w] of graph[i]) {
      if (costs[j]<=costs[i]+w) continue
      next[j]=i
      costs[j]=costs[i]+w
      queue.add(j)
    }
  }
  const choices=network.doors[id].map(([a,b,i],k)=>({
    index:k+1,origin:[a,b],i,cost:costs[i]+length([a,b],points[i]),
  }))
  const chosen=choices[door-1] ?? choices.reduce((a,b)=>a.cost<=b.cost?a:b)
  const path=[chosen.origin]
  for (let i=chosen.i;i!==undefined;i=next[i]) path.push(points[i])
  path.push([x,y])
  return {path,stop,index:chosen.index,distance:chosen.cost*metres}
}

const parkingCache=new WeakMap()
function spaces(cad) {
  if (!parkingCache.has(cad)) {
    const bays=['normal','wide','family','parallel','accessible','charging','electric'].flatMap(kind=>
      (cad[kind]??'').split('Z').filter(Boolean).map(path=>{
        const [a,,b]=vertices(path)
        return {kind, path:path+'Z',point:[(a[0]+b[0])/2,(a[1]+b[1])/2]}
      }))
    parkingCache.set(cad,bays)
  }
  return parkingCache.get(cad)
}
export function parkingNear(id,floor,cad,radius,door=0) {
  const entries=entrances(id,floor)
  const origins=(door?[entries[door-1]]:entries).map(coords)
  let available=0, charging=0, electric=0, accessible=0, stalls='', closest=null
  for (const bay of spaces(cad)) {
    const d=Math.min(...origins.map(p=>length(p,bay.point)))*metres
    if (['charging','electric'].includes(bay.kind) && (!closest || d<closest.distance))
      closest={...bay,distance:d}
    if (d>radius) continue
    available++
    if (bay.kind==='charging') charging++
    if (bay.kind==='electric') electric++
    if (bay.kind==='accessible') accessible++
    stalls+=bay.path
  }
  return {origins,available,charging,electric,accessible,stalls,closest,radius}
}
