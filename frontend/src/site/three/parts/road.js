import { edge } from '../geometry.js'
import { metal, stone, trim, yellow } from '../details.js'

// A glazed guard booth, long along the page or, turned, across it.
export function guardBooth(m,[x,z],y=0,turned=false) {
  const w = turned?3.46:2.15, d = turned?2.14:3.46
  m.box(x-w,z-d,x+w,z+d,y,y+.92,'#656366')
  m.box(x-w,z-d,x+w,z+d,y+.92,y+2.91,trim,metal,'glass')
  for (const u of [x-w,x+w]) for (const v of [z-d,z+d])
    m.box(u-.1,v-.1,u+.1,v+.1,y+.92,y+3,metal)
  m.box(x-w-.48,z-d-.48,x+w+.48,z+d+.48,y+2.91,y+3.23,metal,stone)
}

// White stripes for people walking from a to b.
export function crosswalk(m,a,b,y=0,width=4) {
  const {at,length} = edge([a,b],0)
  for (let i=.48;i<length-.23;i+=1.05)
    m.beam(at(i,-width/2),at(i,width/2),y+.032,y+.041,.55,trim)
}

// The double yellow line between two lanes.
export function centreLine(m,a,b,y=0) {
  const {at,length} = edge([a,b],0)
  for (const d of [-.15,.15]) m.beam(at(0,d),at(length,d),y+.03,y+.04,.11,yellow)
}

// A marked bay for the school bus.
export function busBay(m,a,b,y=0) {
  const {at,length} = edge([a,b],0)
  m.beam(a,b,y+.025,y+.054,3.57,'#747a74')
  for (const d of [-1.73,1.73]) m.beam(at(0,d),at(length,d),y+.054,y+.068,.106,trim)
  for (const u of [0,length]) m.beam(at(u,-1.78),at(u,1.78),y+.054,y+.068,.09,trim)
  m.marking(at(1.84,-.75),at(length-.27,-.75),y+.081,1.32,'승  하  차','#ffe39b')
  m.marking(at(1.84,.71),at(length-.27,.71),y+.081,1.38,'어린이버스')
  m.beam(at(.88,-1.37),at(.88,1.37),y+.054,y+.072,1.17,trim)
  for (let k=0;k<5;k++) m.beam(at(.71,k*.49-1.12),at(.71,k*.49-.81),y+.072,y+.08,.43,metal)
}
