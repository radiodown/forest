import { arc, edge } from '../geometry.js'
import { stone, trim, wood } from '../details.js'
import { cafeTable } from './furniture.js'

// A slatted roof along a line of points, with a table under every third one.
export function pergola(m,path) {
  path.forEach((p,i)=>{
    if (!i) return
    const a = path[i-1]
    const {at,length} = edge([a,p],0)
    m.beam(at(-.24),at(length+.24),3.13,3.32,4.75,trim)
    for (const d of [-1.98,1.98]) {
      m.beam(at(-.1,d),at(length+.1,d),2.93,3.13,.17,trim)
      if (i%3===1 || i===path.length-1) {
        const [x,z] = at(i===1 ? 0 : length,d)
        m.box(x-.09,z-.09,x+.09,z+.09,0,3.15,trim)
      }
    }
    for (let k=0;k<length;k+=.32)
      m.beam(at(k,-1.9),at(k,1.9),3.32,3.38,.18,'#c2bab0')
    if (i%3===2) {
      cafeTable(m,p,.065)
      m.lights?.pool(p,1.23,5.2,2.9,.9)
    }
  })
}

// A round pavilion on six posts with a table inside.
export function pavilion(m,[x,z]) {
  m.lights?.pool([x,z],1.36,6.7,3.2,1.2)
  const roof = arc(x,z,4,4,0,360,14).slice(0,-1)
  m.solid(roof,.02,.12,stone,wood)
  m.solid(roof,2.91,3.17,trim,stone)
  for (let i=-8;i<=8;i++) {
    const w = Math.sqrt(15.4-(i*.46)**2)
    m.beam([x+i*.46,z-w],[x+i*.46,z+w],3.17,3.28,.21,trim)
  }
  for (const [u,v] of arc(x,z,3.51,3.51,0,300,5)) m.box(u-.09,v-.09,u+.09,v+.09,0,2.92,wood)
  cafeTable(m,[x,z],.12)
}
