import { amenities } from '../amenities.js'
import cad from '../cad/amenities.json' with {type:'json'}
import fixtures from '../cad/fixtures.json' with {type:'json'}
import { workouts } from '../facilityData.js'
import { rectangle } from './geometry.js'
import { airShaft, bikeRack, exerciseCourt, lift, recyclingShelter } from './parts/index.js'

// Use the physical extents on A5-1019 rather than the off-centre text.
const {bins,inlet,outlet} = fixtures
const racks = cad.G.racks
export const reserves = [...bins,...[...inlet,...outlet,...racks].map(r=>rectangle(...r))]

// Numbered as on the drawing. The gates and plazas know the level below.
export function elevator(m,number,low,side) {
  const [x,z] = fixtures.lift[number-1]
  m.facility('외부 엘리베이터 '+number,()=>lift(m,[x,z],low,side))
}

export function siteFixtures(m) {
  for (const [category,items,draw] of [
    ['inlet',inlet,airShaft],['outlet',outlet,airShaft],['bins',bins,recyclingShelter],['racks',racks,bikeRack],
  ]) {
    const labels = amenities.filter(a=>a.floor==='G' && a.category===category)
    items.forEach((item,i)=>m.facility(labels[i].name,()=>draw(m,item)))
  }
  for (const {name,at} of workouts) m.facility(name,()=>exerciseCourt(m,at))
}
