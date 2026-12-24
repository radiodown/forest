import { vertices } from '../siteMetrics.js'

export const bayKinds = ['normal','wide','parallel','family','accessible','charging','electric']

// Keep every M command independent. Some outlines finish with a Z, others
// explicitly draw the fourth side. Eight B2 bays are not axis-aligned.
export function* paths(strokes) {
  for (const item of strokes.matchAll(/M[^M]+/g)) yield vertices(item[0])
}

export function parking(m,cad,y) {
  for (const kind of bayKinds) {
    if (!cad[kind]) continue
    const finish = 'bay-'+(['wide','parallel'].includes(kind)?'normal':kind)
    for (const path of paths(cad[kind])) {
      const ring = path.slice(0,4)
      const [a,b,c] = ring
      if (Math.hypot(a[0]-b[0],a[1]-b[1])>Math.hypot(b[0]-c[0],b[1]-c[1]))
        ring.push(ring.shift())
      // Map symbols consistently even when the CAD winding is reversed.
      const [[x,z],[u,v],[r,t]] = ring
      if ((u-x)*(t-z)<(r-x)*(v-z)) ring.reverse()
      m.face(ring,Array(4).fill(y),'#ffffff',finish,[[0,1],[1,1],[1,0],[0,0]])
    }
  }
}
