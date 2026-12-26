import { arc } from '../geometry.js'
import { metal, stone, trim, wood } from '../details.js'

// Two roofed towers with slides, a bridge, a seesaw and stepping stones.
// colors: the roofs. k scales everything. seesaw: which end it stands at.
export function playground(m,[x,z],{scale:k=1,colors,seesaw='left'}) {
  for (const d of [-1,1]) {
    const a = x+4*k*d
    m.box(a-1.7*k,z-1.7*k,a+1.7*k,z+1.7*k,1.62*k,1.88*k,wood)
    for (const u of [-1.42,1.42]) for (const v of [-1.42,1.42]) {
      const r = a+u*k, b = z+v*k
      m.box(r-.12,b-.12,r+.12,b+.12,0,k*4.3,trim)
    }
    const tint = colors[d===1?1:0]
    const roof = arc(a,z,2.65*k,2.65*k,0,315,7)
    m.solid(roof,4.23*k,4.49*k,trim,tint)
    roof.forEach((p,i)=>{
      const q = roof[(i+1)%8]
      m.face([p,q,[a,z],[a,z]],[4.49*k,4.49*k,5.28*k,5.28*k],tint)
    })
    const bottom = a+1.4*k*d
    m.beam([a,z+1.7*k],[bottom,z+6.9*k],1.71*k,1.87*k,1.53*k,'#ecbc37',-1.72*k)
    for (const side of [-1,1]) {
      const offset = k*side*.76
      m.beam([a+offset,z+1.69*k],[bottom+offset,z+6.9*k],1.73*k,2.18*k,.11*k,tint,-1.72*k)
      m.beam([a+offset,z-1.62*k],[a+offset,z-4.98*k],1.8*k,1.91*k,.16*k,wood,-1.77*k)
      m.beam([a+offset,z-1.62*k],[a+offset,z-4.98*k],2.59*k,2.69*k,.12*k,tint,-1.77*k)
      m.box(a+offset-.05,z-5*k,a+offset+.05,z-4.89*k,.02,.88*k,tint)
    }
    m.stairs([a,z-4.95*k],[a,z-1.64*k],1.42*k,.02,1.88*k,10)
    const post = a+1.43*d*k
    m.beam([post,z-1.4*k],[post,z+1.4*k],2.87*k,2.99*k,.15*k,tint)
    for (let i=-4;i<=4;i++)
      m.box(post-.035,z+i*.29*k-.035,post+.035,z+i*.29*k+.035,1.88*k,2.94*k,wood)
  }
  m.beam([x-2.5*k,z],[x+2.5*k,z],1.65*k,1.8*k,1.86*k,wood)
  for (const d of [-1,1]) m.rail([x-2.54*k,z+d*.89*k],[x+2.54*k,z+d*.89*k],1.79*k,0,.76*k)
  const right = seesaw==='right'
  const u = x+(right ? 10:-11)*k
  const v = z+(right ? -3:1)*k
  m.solid(arc(u,v,4.2*k,3.65*k,0,350,35),0,.043,stone,'#daa577')
  m.beam([u-2.8*k,v],[u+2.8*k,v],2.78*k,2.97*k,.22*k,colors[1])
  for (const d of [-1,1]) {
    const r = u+2.53*k*d, s = u+1.19*k*d
    for (const side of [-1,1]) {
      m.beam([r,v+side*1.75*k],[r,v],0,.22*k,.19*k,wood,2.76*k)
      const a = s+side*.49*k
      m.box(a-.029,v-.029,a+.029,v+.029,.61*k,2.81*k,metal)
    }
    m.box(s-.57*k,v-.28*k,s+.57*k,v+.28*k,.55*k,.66*k,colors[0])
  }
  for (const p of arc(x-2*k,z-8.3*k,7.6*k,3.12*k,170,337,7))
    m.solid(arc(...p,.63*k,.63*k,0,330,11),0,.37*k,wood,trim)
}

// An oval pad with three pieces of outdoor gym equipment.
export function exerciseCourt(m,[x,z]) {
  m.solid(arc(x,z,8.8,6.05,0,350,35),0,.09,stone,'#c7ad82')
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
