import { Path, Shape } from 'three'
import { perimeter } from '../landscape.js'
import { outdoorNamed, shift, views } from '../facilityData.js'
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

export const places = views.map(({of:name,shift:by = [0,0],...view})=>
  name ? {...view,point:shift(outdoorNamed(name).at,by)} : view)

export function planFacility(place) {
  if (!place || place.id===place.level?.toLowerCase()) return null
  if (place.id==='storage') return {
    id:place.id, name:place.name, floor:place.level, category:'life',
    note:'도면상 3,241칸 · 호수별 배정 미표기',
  }
  const ids = place.info ?? (place.level ?? 'G')+'-'+place.name
  const matches = [ids].flat().map(id=>facilities.find(p=>p.id===id)).filter(Boolean)
  if (!matches.length) return null
  const note = matches.length===1 ? matches[0].note : matches.map(p=>p.name+' · '+p.note).join(' / ')
  return {...matches[0],name:place.name,note}
}
