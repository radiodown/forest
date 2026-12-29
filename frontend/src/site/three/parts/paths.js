import { arc, curve, edge } from '../geometry.js'

// A raised strip of paving or metal along a line of points. A line that ends
// where it starts closes without a seam.
export function walkway(m,points,width,y,tint,finish) {
  const last = points.length-1
  const closed = Math.hypot(points[0][0]-points[last][0],points[0][1]-points[last][1])<.01
  const sides = points.map(([x,z],i)=>{
    const a = points[i-1] ?? points[closed?last-1:0]
    const b = points[i+1] ?? points[closed?1:last]
    const {normal} = edge([a,b],0)
    return [-.5,.5].map(k=>[x+normal[0]*width*k,z+normal[1]*width*k])
  })
  let v = 0
  for (let i=1;i<points.length;i++) {
    const [a,b] = sides[i-1], [d,c] = sides[i]
    const t = v+edge([points[i-1],points[i]],0).length/6
    m.face([a,b,c,d],[y,y,y,y],tint,finish,[[0,v],[width/6,v],[width/6,t],[0,t]])
    m.wall(a,d,0,y,tint)
    m.wall(c,b,0,y,tint)
    v = t
  }
  if (!closed) {
    m.wall(...sides[0],0,y,tint)
    m.wall(...sides[last],0,y,tint)
  }
}

// A winding pond with fountains and granite edges, through the given points.
// Offsets are averaged at each bend so the coping meets without gaps.
export function stream(m,nodes,radius) {
  const path = curve(nodes,60), left = [], right = []
  for (let i=0;i<path.length;i++) {
    const before = path[Math.max(i-1,0)], after = path[Math.min(i+1,path.length-1)]
    const {normal} = edge([before,after],0)
    const w = radius*(.16+.84*Math.sqrt(Math.sin(Math.PI*i/60)))*(.9+.33*Math.cos(i*.25))
    const side = d=>[path[i][0]+normal[0]*d,path[i][1]+normal[1]*d]
    left.push(side(w))
    right.push(side(-w))
    if (i) {
      for (const bank of [left,right]) m.beam(bank[i-1],bank[i],.02,.208,.27,'#e7dfcd')
    }
    if (i%12===5) {
      const [x,z] = path[i]
      m.lights?.pool(path[i],.27,4.25,1.7,1.55,true)
      for (const [r,h] of [[.12,.48],[.068,.94]]) m.box(x-r,z-r,x+r,z+r,.12,h,'#e1ffff')
      for (const r of [.51,.69]) {
        const ring = arc(x,z,r,r,0,360,14)
        for (let j=1;j<ring.length;j++) m.beam(ring[j-1],ring[j],.125,.14,.05,'#ace5e5')
      }
    }
  }
  m.floor([...left,...right.reverse()],.13,'#defaff','water',6)
}
