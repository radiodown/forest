import { outdoor, outdoorNamed, plays, shift, workouts } from '../facilityData.js'
import { daycare, daycarePlots } from './daycare.js'
import { metal, trim } from './details.js'
import { arc, curve } from './geometry.js'
import {
  bench, cafeTable, flowerBed, leafSculpture, pavilion, pergola, playground, ringSculpture, stream, walkway,
} from './parts/index.js'

function signature(m) {
  // Follow the landscape rendering from 223 toward 202. The stone walk
  // runs uninterrupted across the lawn and bridges the narrow rill.
  stream(m,[[399,393],[391,389],[382,389],[376,394],[375,402]],2.28)
  stream(m,[[416,439],[434,436],[450,430],[459,426],[465,428],[466,436],
    [472,439],[481,435],[484,429],[483,422]],2.42)
  const spine = [[450,373],[446.5,398],[440.5,420],[435.5,437],[431,453]]
  walkway(m,spine,8.1,.27,'#fff4dc','paver')
  for (const d of [-3.9,3.9]) walkway(m,spine.map(([x,z])=>[x+d,z]),.23,.28,trim)
  // Stay off the bridge over the stream and the sunken court.
  for (const [x,z,side] of [[449,381,-1],[447,391,1],[445,404,-1],[442,414,1],[440,422,-1],[435,439,1]])
    m.lights?.post([x+4.55*side,z],[x+2.7*side,z])
  const deck = curve([[461,446],[474,448],[485,444],[491,436],[494,424],[490,415]],22)
  walkway(m,deck,6,.064,trim,'paver')
  pergola(m,deck.slice(4,18))
  flowerBed(m,curve([[462,451],[482,450],[495,441],[500,427],[496,415]],20),1.36,true)
  flowerBed(m,curve([[368,406],[370,389],[381,381],[398,383],[412,389]],18),1.27)
  flowerBed(m,curve([[379,421],[395,437],[411,443],[425,444]],16),1.12,true)
  flowerBed(m,curve([[454,392],[458,401],[464,405],[470,406]],12),.92,true)
  flowerBed(m,curve([[489,404],[492,396],[489,383],[481,376],[474,374]],22),1.15,true)
  flowerBed(m,curve([[460,386],[464,378],[469,375]],8),.97)
  flowerBed(m,curve([[400,380],[412,384],[427,386],[438,383]],13),.93,true)
  flowerBed(m,curve([[463,359],[466,365],[476,369],[488,365]],13),1.25)
  for (const [x,z,r,s] of [[467,370,3.8,4],[457,375,4.4,1],[484,370,3.4,0],[494,378,3,3],
    [413,379,3.3,4],[432,382,3.8,1],[391,381,4,0],[412,445,3,3],[459,403,2.75,0],
    [377,421,3.8,1],[494,410,3.8,4],[485,449,3.5,1],[503,433,4.4,0]]) m.tree([x,z],r,s)
  for (const [x,z,r,i] of [[389,406,4,0],[411,424,4.6,1],[425,402,3.3,3],[484,414,3.1,0],
    [451,423,3.3,3],[473,442,2.5,0],[454,389,2.86,0]]) m.tree([x,z],r,i)
  for (const [x,z] of [[381,397],[386,394],[393,394]]) cafeTable(m,[x,z],.045)
  walkway(m,curve([[454,412],[463,411],[473,417],[476,426],[473,431],[470,430],[469,427]],36),.46,.09,metal)
  leafSculpture(m,[469,427])
  m.lights?.pool([469,427],1,4.8,4.2,.94)
  for (const [x,z] of [[384,383],[404,389],[446,444],[488,414]]) bench(m,[x,z],[x+3.35,z])
}

function art(m,{at:[x,z],areas:[[,,w,d]]}) {
  for (const [a,b] of [[5,65],[98,166],[190,252],[290,348]]) {
    flowerBed(m,arc(x,z,w+2,d+2,a,b,10),1.36,true)
    const path = arc(x,z,w-2.2,d-2.3,a,b,26)
    for (const i of [4,12,21]) m.lights?.pool(path[i],.65,6.7,3.7,.88)
    for (const [u,v] of path) m.box(u-.085,v-.085,u+.085,v+.085,0,1.47+.67*Math.cos(u*.43),'#cfc5b0')
    const [u,v] = path[11]
    bench(m,[u-1.7,v],[u+1.7,v])
  }
  ringSculpture(m,[x-1,z-1])
  m.lights?.pool([x-1,z-1],1.1,7,5,1.24)
}

const lawns = outdoor.filter(f=>f.category==='green' && f.areas)
const withShelters = outdoor.filter(f=>f.shelters)
export const shelters = withShelters.flatMap(f=>f.shelters.map(p=>shift(f.at,p)))

function nature(m) {
  stream(m,[[714,483],[705,477],[706,471],[717,466],[730,462],[735,456],[730,450],[722,451]],2.2)
  stream(m,[[707,483],[711,491],[721,493],[735,486],[746,485],[751,477]],2.4)
  walkway(m,curve([[707,453],[726,455],[749,453]],8),6.4,.26,trim,'paver')
  for (const points of [
    [[699,463],[707,462],[718,462]],[[722,475],[730,474],[742,466]],[[726,483],[732,479],[741,478]],
    [[694,488],[704,499],[719,501],[733,497]],[[751,489],[755,481],[755,468]],
    [[823,429],[826,437],[845,442],[868,439]],[[839,416],[849,414],[863,408]],
    [[554,492],[565,499],[579,502],[594,498]],
  ]) flowerBed(m,curve(points,14),1.04,true)
  for (const [x,z,r,s] of [[718,462,3.4,1],[738,464,2.9,0],[745,494,3.5,3],[751,471,2.4,1],
    [730,475,2.65,0],[702,492,2.5,0],[724,503,3.1,4],[832,433,3.3,4],[861,409,3.1,1]])
    m.tree([x,z],r,s)
}

function neighborhood(m) {
  m.facility('네이처필드',()=>nature(m))
  // Planting draws on one random sequence. Another order changes every shrub.
  const fields = ['네이처필드','포레스트필드','커뮤니티필드'].map(outdoorNamed)
  for (const {name,at,loops} of fields) for (const [dx,dz,rx,rz] of loops) m.facility(name,()=>{
    const [x,z] = shift(at,[dx,dz])
    const path = arc(x,z,rx,rz,0,360,32)
    walkway(m,path,2.5,.049,trim,'paver')
    for (const i of [3,11,19,27]) m.lights?.pool(path[i],.51,6,3,.65)
    for (const a of [16,190]) {
      flowerBed(m,arc(x,z,rx-2.2,rz-2.2,a,a+66,10),.86,true)
      const p = arc(x,z,rx+2,rz+2,a,a+10,1)
      bench(m,p[0],p[1])
    }
    for (const d of [-1,1]) {
      const u=x+d*rx*.51, v=z+d*rz*.3
      if (shelters.every(([a,b])=>Math.hypot(a-u,b-v)>7)) m.tree([u,v],3.4,d<0?0:3)
    }
  })
  for (const {name,at,shelters} of withShelters) for (const p of shelters)
    m.facility(name,()=>pavilion(m,shift(at,p)))
}

// Painted areas and lawns share the hover target of the raised geometry on
// them. The field boundaries are approximate.
export function gardenArea(x,z) {
  return [...plays,...workouts,...lawns].find(({at,areas})=>
    areas.some(([dx,dz,rx,rz])=>((x-at[0]-dx)/rx)**2+((z-at[1]-dz)/rz)**2<=1))?.name
}

export function parks(m) {
  const artField = outdoorNamed('아트필드')
  m.facility('시그니처필드',()=>signature(m))
  m.facility(artField.name,()=>art(m,artField))
  neighborhood(m)
  daycarePlots.forEach((plot,i)=>m.facility('어린이집 '+(i+1),()=>daycare(m,plot,i)))
  for (const {name,at,...look} of plays) m.facility(name,()=>playground(m,at,look))
}
