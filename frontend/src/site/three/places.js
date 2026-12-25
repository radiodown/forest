import { Path, Shape } from 'three'
import { perimeter } from '../landscape.js'
import { facilities } from '../site.js'
import { toWorld } from './geometry.js'

// A5-1019 / A5-1010. Plan coordinates in sheet points, finish levels
// relative to FH +16.30 m. Each entrance meets a different street grade.
export const level = {
  plaza:-5.3, west:-5.4, south:-4.6, east:-3.3, north:-5.4,
  cafe:-5.4, library:-4.3, stair5:-3.31, stair6:-2.6,
}

export function arc(x,z,rx,rz,start=0,end=360,steps=32) {
  return Array.from({length:steps+1},(_,i)=>{
    const a = (start+(end-start)*i/steps)*Math.PI/180
    return [x+rx*Math.cos(a),z+rz*Math.sin(a)]
  })
}
export const between = ([x,z],[r,b],k)=>[x+(r-x)*k,z+(b-z)*k]

// Clip the tilted ellipse at the top landing of stair 11.
export function plazaEdge(z,sign) {
  return 475.3+.21*(z-393.2)+sign*11.45*Math.sqrt(Math.max(0,1-((z-393.2)/16.1)**2))
}
export const plaza = arc(475.3,393.2,11.45,16.1,119,421,62)
  .map(([x,z])=>[x+.21*(z-393.2),z])
export const lightwell = [...arc(419,357.5,4.9,4.9,180,360,16),[423.9,376],[414.1,376]]

const northEdge = x=>[x,263.5+(x-303)*107.5/633]
const eastEdge = z=>[936-(z-489)*10/58,z]
const westEdge = z=>[117.5+(z-402.5)*109.5/171.5,z]

// The three vehicle courts and the pedestrian forecourt are open on the
// street side. Keep those edges out of the podium instead of capping them.
export const courts = {
  cafe:[northEdge(441),[446.5,317.8],[446.5,328.1],[456.3,328.1],[456.3,330.4],
    [459.8,330.4],[459.8,315.7],[485,312.9],[512,312.9],northEdge(512)],
  north:[northEdge(555),[552,312],[539.1,312],[539.1,350.1],[550.9,350.1],[550.9,340.4],
    [556.5,340.4],[572.5,340.4],[592.5,340.4],[592.5,319.5],[581,319.5],northEdge(580)],
  east:[[936,468],[927.5,468],[919,455],[907,449.8],[885.6,449.8],[885.6,457.4],[894.5,457.4],
    [894.5,465.4],[894.5,482.2],
    [894.5,499.4],[900,501],[900,525],[925.5,525],eastEdge(522),[936,489]],
  south:[[505.4,606],[505.4,597.5],[457.8,597.5],[457.8,534.5],[457.8,527.3],
    ...arc(442.8,530.6,15,15,-17,-73,10),[447.2,515],[434.4,515],
    ...arc(442.8,530.6,15,15,-124,-180,8),[427.8,520.6],[415.2,520.6],
    [415.2,596],[395,596],[395,606]],
  west:[westEdge(489),[218,489],[218,456.3],
    ...arc(171.8,441.6,14.7,14.7,90,156,13),westEdge(447.6)],
  stair6:[[820,598.8],[820,589.6],[809.3,589.6],[809.3,598.8]],
  stair5:[[700,598.8],[700,587.4],[688,587.4],[688,598.8]],
  library:[[297.6,606],[297.6,589],[295.8,582.1],[286,582.1],[286,597.1],
    [280,597],[272,595.1],[263.8,592.2],[256,587.9],[248,581.4],[244.5,577.3],
    [216,534],westEdge(534)],
}
export const corner = Array.from({length:12},(_,i)=>{
  const t = (i+1)/12
  return between(between([285,606],[246,606],t),between([246,606],[227,574],t),t)
})
export const podium = [
  perimeter[0],perimeter[1],...courts.cafe,...courts.north,perimeter[2],...courts.east,
  perimeter[4],[926,598.8],...courts.stair6,...courts.stair5,[505.4,598.8],
  ...courts.south.slice(1),...courts.library,...courts.west,
]

export function planShape(outline,holes=[]) {
  function trace(path,points) {
    points.forEach((p,i)=>{
      const [x,z] = toWorld(p)
      if (i) path.lineTo(x,-z)
      else path.moveTo(x,-z)
    })
    path.closePath()
    return path
  }
  const shape = trace(new Shape(),outline)
  for (const ring of holes) shape.holes.push(trace(new Path(),ring))
  return shape
}

export function gardenShape() {
  return planShape(podium,[plaza,lightwell])
}

// Width and height are the minimum visible span in metres, so a portrait
// viewport still includes the stair landings and the sides of each gate.
export const places = [
  {id:'sunken',name:'선큰 광장',point:[475.6,393.7],y:-2.2,yaw:149,polar:49,w:29,h:23},
  {id:'signature',name:'시그니처필드',point:[435,406],yaw:157,polar:48,w:117,h:74},
  {id:'art',name:'아트필드',point:[250,420],yaw:-24,polar:51,w:65,h:44},
  {id:'community',name:'커뮤니티필드',point:[576,483],yaw:18,polar:42,w:56,h:41},
  {id:'nature',name:'네이처필드',point:[720,475],yaw:24,polar:44,w:65,h:47},
  {id:'forest',name:'포레스트필드',point:[849,425],yaw:-24,polar:51,w:72,h:45},
  {id:'west',name:'보행 진입광장',point:[189,468],y:-2.6,yaw:-47,polar:61,w:55,h:34},
  {id:'gate1',name:'주출입구 1',point:[451,586],y:6,yaw:6,polar:77,w:102,h:43},
  {id:'parking1',name:'주차장 입구 1',point:[441,528],y:-2,yaw:-20,polar:60,w:34,h:23},
  {id:'gate2',name:'주출입구 2',point:[910,486],y:-1,yaw:94,polar:53,w:60,h:35},
  {id:'parking2',name:'주차장 입구 2',point:[899,491],y:-1.4,yaw:80,polar:69,w:29,h:16},
  {id:'gate3',name:'주출입구 3',point:[564,335],y:-.3,yaw:165,polar:67,w:55,h:28},
  {id:'parking3',name:'주차장 입구 3',point:[565,337],y:-2.6,yaw:163,polar:73,w:30,h:16},
  {id:'daycare',name:'어린이집 1',point:[595,443],y:1.7,yaw:-18,polar:69,w:47,h:23},
  {id:'lobby',name:'224동 현관',point:[399.4,329],y:2.25,yaw:19,polar:78,w:18,h:10},
  {id:'library',name:'도서관·돌봄센터',point:[252,576],y:-.8,yaw:-39,polar:69,w:77,h:36},
  {id:'cafe',name:'카페테리아',point:[474,313],y:-.8,yaw:170,polar:62,w:60,h:30},
  {id:'arcade',name:'상가·경로당',point:[570,595],y:4,yaw:9,polar:73,w:107,h:45},
  {id:'bikes',name:'자전거 보관소',point:[388,333],y:1,yaw:19,polar:72,w:17,h:10},
  {id:'recycle',name:'분리수거장',point:[352,320],y:1.3,yaw:-98,polar:67,w:17,h:10},
  {id:'fitness',name:'주민운동시설',point:[343,350],y:1,yaw:-21,polar:60,w:30,h:18},
  {id:'play',name:'어린이놀이터',point:[315,533],y:.7,yaw:27,polar:56,w:39,h:24},
  {id:'daycare2',name:'어린이집 2',point:[827,519],y:2,yaw:-16,polar:66,w:42,h:21},
  {id:'b1',level:'B1',name:'지하 1층 전체',point:[544,437],y:-5.4,yaw:0,polar:22,w:704,h:302},
  {id:'ramp',level:'B1',name:'주차장 경사로',point:[321,476],y:-5.6,yaw:151,polar:51,w:42,h:31},
  {id:'pool',level:'B1',name:'수영장',point:[424.8,396],y:-6.5,yaw:12,polar:41,w:51,h:27},
  {id:'health',level:'B1',name:'피트니스',point:[443.5,337.4],y:-5.3,yaw:13,polar:45,w:32,h:20},
  {id:'b2',level:'B2',name:'지하 2층 전체',point:[544,437],y:-8.65,yaw:0,polar:22,w:704,h:302},
  {id:'storage',level:'B2',name:'세대창고',point:[264,367],y:-8,yaw:-22,polar:44,w:29,h:20},
  {id:'court',level:'B2',name:'체육관·탁구장',point:[497,395],y:-9.2,yaw:14,polar:42,w:58,h:30},
  {id:'golf',level:'B2',name:'골프연습장',point:[500,363],y:-9.1,yaw:-14,polar:46,w:56,h:32},
]

// Some camera positions have shorter names or look into B1 from outside.
const planIds = {
  sunken:'G-선큰', west:'G-소광장', lobby:'G-224동 동 출입구 2',
  parking1:'B1-지하주차장 차량 출입구 1', parking2:'B1-지하주차장 차량 출입구 2', parking3:'B1-지하주차장 차량 출입구 3',
  library:['B1-작은도서관','B1-다함께돌봄센터'], cafe:'B1-카페테리아', arcade:['B1-근린생활시설 2','B1-경로당'],
  bikes:'G-224동 인근 자전거 보관소 (추정)', recycle:'G-224동 인근 분리수거장 (추정)',
  fitness:'G-주민운동시설 1', play:'G-어린이놀이터 1', ramp:'B1-경사로 1', court:['B2-실내체육관','B2-탁구장'],
}

export function planFacility(place) {
  if (!place || place.id===place.level?.toLowerCase()) return null
  if (place.id==='storage') return {
    id:place.id, name:place.name, floor:place.level, category:'life',
    note:'도면상 3,241칸 · 호수별 배정 미표기',
  }
  const ids = planIds[place.id] ?? (place.level ?? 'G')+'-'+place.name
  const matches = [ids].flat().map(id=>facilities.find(p=>p.id===id)).filter(Boolean)
  if (!matches.length) return null
  const note = matches.length===1 ? matches[0].note : matches.map(p=>p.name+' · '+p.note).join(' / ')
  return {...matches[0],name:place.name,note}
}
