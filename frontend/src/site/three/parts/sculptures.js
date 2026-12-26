import { arc } from '../geometry.js'
import { trim } from '../details.js'

// Two curved white leaves that open upwards.
export function leafSculpture(m,[x,z]) {
  for (const side of [-1,1]) {
    const leaf = (a,t)=>{
      const w = Math.sin(Math.PI*t)
      return [[x+side*(.28+1.72*t+.24*w*Math.cos(a)),z+w*1.46*Math.sin(a)],.2+t*2.85+.32*w*Math.cos(a)]
    }
    for (let j=0;j<12;j++) for (let i=0;i<14;i++) {
      const a = Math.PI*i/7, b = Math.PI*(i+1)/7
      const ring = [leaf(a,j/12),leaf(b,j/12),leaf(b,(j+1)/12),leaf(a,(j+1)/12)]
      m.face(ring.map(p=>p[0]),ring.map(p=>p[1]),i<7?trim:'#e9e6d9')
    }
  }
}

// Two interlocking upright rings.
export function ringSculpture(m,[x,z]) {
  for (const k of [-1,1]) {
    const line = arc(0,0,4.7,3.3,0,360,48)
    const point = ([u,v])=>[x+k*1.46+u*.82,z+u*.5+k*v*.4]
    for (let i=1;i<line.length;i++) {
      const a = line[i-1], b = line[i], h = 3.42+a[1]
      m.beam(point(a),point(b),h-.23,h+.23,.84,k>0?trim:'#bdbcb7',b[1]-a[1])
    }
  }
}
