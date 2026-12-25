import { amenities } from '../amenities.js'
import cad from '../cad/amenities.json' with {type:'json'}
import fixtures from '../cad/fixtures.json' with {type:'json'}
import { edge, rectangle } from './geometry.js'
import { metal, stone, trim, wood } from './details.js'
import { arc } from './places.js'

// Use the physical extents on A5-1019 rather than the off-centre text.
const {bins,inlet,outlet} = fixtures
const racks = cad.G.racks
export const reserves = [...bins,...[...inlet,...outlet,...racks].map(r=>rectangle(...r))]
export const exercise = [[344,350],[525.5,549.5],[732.5,550]]
export const playAreas = [[315,533,1],[635,406,1],[847,551,1],[581,405,.64]]

function along([x,z,r,b]) {
  const ring = rectangle(x,z,r,b), i = b-z>r-x ? 0 : 1
  const {at,length} = edge(ring,i)
  const depth = Math.min(b-z,r-x)
  return {point:(u,v=0)=>at(u,v-depth/2),length,depth}
}

function louvre(m,rect) {
  const {point,length,depth} = along(rect)
  const h = depth>3 ? 1.18 : .92
  m.solid(rectangle(...rect),0,h,'#424c4e','#788280')
  for (const u of [0,length/2,length])
    m.beam(point(u,-depth/2-.07),point(u,depth/2+.07),0,h+.1,.19,stone)
  for (const d of [-1,1]) {
    const v = d*(depth/2+.028)
    for (let y=.14;y<h;y+=.19) m.beam(point(0,v),point(length,v),y,y+.055,.086,'#89948e')
  }
  m.beam(point(-.07),point(length+.07),h,h+.14,depth+.2,stone)
}

function shelter(m,ring) {
  // The three drawn sides leave the fourth edge open to the path.
  const {at,length} = edge(ring,3)
  const {length:depth} = edge(ring,0)
  const sign = (ring[1][0]-ring[3][0])*(at(0,1)[0]-ring[3][0])+
    (ring[1][1]-ring[3][1])*(at(0,1)[1]-ring[3][1])>0?1:-1
  const p = (u,v)=>at(u,v*sign)
  m.solid(ring,0,.11,stone)
  for (const [x,z] of ring) m.box(x-.09,z-.09,x+.09,z+.09,.1,2.58,metal)
  for (let i=0;i<3;i++) {
    const a = ring[i], b = ring[i+1]
    m.wall(a,b,.1,1.76,'#8e826b')
    for (let k=0;k<16;k++) {
      const {at,length} = edge([a,b],0)
      m.beam(at(length*k/16),at(length*(k+.65)/16),.18,2.23,.125,wood)
    }
  }
  for (let i=0;i<4;i++) {
    const u = (.5+i)*length/4
    m.beam(p(u,.72),p(u,1.92),.11,1.06,.94,'#576467')
    m.beam(p(u,.68),p(u,1.96),1.06,1.16,1.02,['#508494','#c9a754','#7ca486','#a27762'][i])
  }
  m.solid(ring,2.54,2.76,metal,'#aeb8b3')
  for (let u=.24;u<length;u+=.71) m.beam(p(u,0),p(u,depth),2.76,2.81,.05,metal)
  m.beam(p(0,0),p(length,0),2.09,2.55,.2,metal)
  const [a,b] = [p(.38,-.12),p(length-.38,-.12)]
  m.sign(...(sign<0?[a,b]:[b,a]),2.13,2.51,'분리수거장')
}

function bicycles(m,rect) {
  const {point,length} = along(rect)
  m.solid(rectangle(...rect),0,.055,stone)
  for (let i=0;i<10;i++) {
    const u = .56+length*i/10
    m.beam(point(u,-.65),point(u,.36),.055,.11,.13,metal)
    m.beam(point(u,-.55),point(u,-.44),.1,.53,.08,metal)
    if (i%3!==0) continue
    const loop = arc(0,.41,.39,.33,0,360,12)
    for (const v of [-.45,.8]) for (let j=1;j<loop.length;j++) {
      const [a,h] = loop[j-1], [b,k] = loop[j]
      m.beam(point(u,v+a),point(u,v+b),h-.024,h+.024,.062,metal,k-h)
    }
    const tint = i%2?'#b46844':'#537483'
    m.beam(point(u,-.46),point(u,.8),.42,.47,.065,tint)
    m.beam(point(u,-.47),point(u,.12),.42,.49,.062,tint,.47)
    m.beam(point(u,.1),point(u,.83),.89,.96,.061,tint,-.47)
    m.beam(point(u-.23,-.56),point(u+.23,-.56),1.02,1.09,.065,metal)
    m.beam(point(u,-.56),point(u,-.45),.39,.46,.065,metal,.64)
    m.beam(point(u,.38),point(u,.73),.92,.99,.21,metal)
    m.beam(point(u,.34),point(u,.56),.41,.48,.06,tint,.5)
  }
}

function workout(m,[x,z]) {
  const ring = arc(x,z,8.8,6.05,0,350,35)
  m.solid(ring,0,.09,stone,'#c7ad82')
  for (let j=0;j<3;j++) {
    const u = x-5+j*5
    m.solid(arc(u,z,2.24,2.24,0,340,17),.09,.13,trim,'#89a699')
    for (const d of [-1,1]) {
      const a = u+d*.86
      m.box(a-.1,z-.1,a+.1,z+.1,.13,2.1,metal)
      m.box(a-.12,z-.12,a+.12,z+.12,2.1,2.24,'#edbc68')
      if (j!==2) {
        m.beam([a,z-.77],[a,z+.78],1.16,1.27,.14,metal)
        m.beam([a,z-.77],[a-d*.23,z-.79],1.21,1.28,.08,wood,-.93)
        m.beam([a-d*.23,z-1.12],[a-d*.23,z-.39],.28,.4,.35,'#edbc68')
      }
    }
    m.beam([u-.94,z],[u+.94,z],1.96,2.05,.14,wood)
  }
  m.hedge([x-6,z+5.9],[x+6,z+5.9],0,.71,true)
}

export const playName = i=>i===3 ? '유아놀이터' : '어린이놀이터 '+(i+1)
export const workoutName = i=>'주민운동시설 '+(i+1)

export function siteFixtures(m) {
  for (const [category,items,draw] of [
    ['inlet',inlet,louvre],['outlet',outlet,louvre],['bins',bins,shelter],['racks',racks,bicycles],
  ]) {
    const labels = amenities.filter(a=>a.floor==='G' && a.category===category)
    items.forEach((item,i)=>m.facility(labels[i].name,()=>draw(m,item)))
  }
  exercise.forEach((point,i)=>m.facility(workoutName(i),()=>workout(m,point)))
}
