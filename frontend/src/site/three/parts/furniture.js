import { arc, between, edge } from '../geometry.js'
import { metal, trim, wood } from '../details.js'

// A slatted bench from a to b.
export function bench(m,a,b,y=0) {
  const {at,length} = edge([a,b],0)
  m.contact(between(a,b,.5),y+.02,2.4,1.07)
  for (let i=-2;i<=2;i++) m.beam(at(0,i*.15),at(length,i*.15),y+.4,y+.48,.125,wood)
  for (const i of [.24,length-.24]) m.beam(at(i,-.27),at(i,.27),y,y+.41,.15,metal)
}

// A round table with a chair on either side.
export function cafeTable(m,[x,z],y=0) {
  m.contact([x,z],y,1.97,1.04)
  for (const [size,h,thick] of [[.32,.045,.045],[.058,.71,.7],[.65,.77,.065]])
    m.solid(arc(x,z,size,size,0,330,11),y+h-thick,y+h,h>.72?trim:metal)
  for (const side of [-1,1]) {
    const u = x+side*1.06
    m.box(u-.27,z-.29,u+.27,z+.29,y+.39,y+.45,wood)
    for (const d of [-.24,.24]) {
      for (const v of [-.23,.23]) m.box(u+d-.027,z+v-.027,u+d+.027,z+v+.027,y,y+.41,metal)
    }
    m.beam([u+side*.25,z-.28],[u+side*.25,z+.28],y+.45,y+.82,.06,metal)
  }
}
