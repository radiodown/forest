import { edge, rectangle } from './geometry.js'
import { arc, between, courts, level, lightwell, plaza, plazaEdge } from './places.js'
import { metal, stone, trim, wood } from './details.js'
import fixtures from '../cad/fixtures.json' with {type:'json'}

export function cafe(m,x,z,y) {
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

export function elevator(m,number,low,side=1) {
  m.facility('외부 엘리베이터 '+number,()=>lift(m,...fixtures.lift[number-1],low,side))
}

function lift(m,x,z,low,side) {
  m.box(x-1.85,z-1.82,x+1.85,z+1.82,low,3.93,trim,'#a4a49d','tile')
  m.box(x-1.94,z-1.94,x+1.94,z+1.94,3.93,4.1,stone,trim)
  m.box(x-1.59,z-1.59,x+1.59,z+1.59,4.1,4.14,'#999c99')
  const b = z+side*1.84
  m.beam([x-1,b],[x+1,b],low,3.91,.16,metal)
  for (const y of [0,low]) {
    m.wall([x-.88,b+side*.085],[x+.88,b+side*.085],y,y+2.58,trim,'glass',.5)
    m.beam([x-1.13,b+side*.25],[x+1.13,b+side*.25],y+2.51,y+2.62,.63,metal)
  }
  m.beam([x+1.86,z-.65],[x+1.86,z+.65],low,3.93,.045,'#465760')
  for (const d of [-.5,.5]) m.box(x+1.87,z+d-.07,x+1.97,z+d+.07,low,3.93,metal)
}

function sunken(m) {
  const y = level.plaza
  m.floor(plaza,y,trim,'paver',7.2)
  // The B1 lounge faces the stairs. Follow the actual opening with a
  // cantilevered white fascia and a shorter, timber-lined soffit.
  const inside = p=>between(p,[475.3,393.2],.19)
  for (let i=1;i<plaza.length;i++) {
    const a = plaza[i-1], b = plaza[i]
    const glazing = a[1]<390.7 && b[1]<390.7
    m.wall(a,b,y,.15,trim,'tile',.25)
    if (glazing) {
      const c = inside(b), d = inside(a)
      m.wall(between(a,d,.04),between(b,c,.04),y,-1.54,trim,'glass',.25)
      m.solid([a,b,c,d],-1.55,-.99,trim,'#e3e1d9')
      m.beam(d,c,-1.58,-1.48,.09,trim)
      for (const t of [.08,.34,.6,.86])
        m.beam(between(a,b,t),between(d,c,t),-1.63,-1.55,.17,wood)
    }
    m.beam(a,b,-.18,.15,.39,trim)
    m.rail(a,b,.15,0,1)
  }
  // Three flights reach grade. The side terraces narrow with the ellipse.
  const end = plaza[0][1], start = 391.8, left = 474.6, right = 480.35
  m.facility('외부 계단 11',()=>m.stairs([(left+right)/2,start],[(left+right)/2,end],right-left,y,0,33,3))
  for (const side of [-1,1]) {
    const inside = side<0?left:right
    const count = side>0?10:6
    for (let i=0;i<count;i++) {
      const a = start+(end-start)*i/count, b = start+(end-start)*(i+1)/count
      const outer = z=>plazaEdge(z,side)-side*.04
      const ring = [[inside,a],[outer(a),a],[outer((a+b)/2),(a+b)/2],[outer(b),b],[inside,b]]
      const h = y*(1-(i+1)/count)
      m.solid(ring,y-.04,h,trim,stone,'tile')
      const seat = side>0 && i<5
      if (seat) m.beam([inside,a],[outer(a),a],h,h+.085,.64,wood)
      else {
        const z = (a+b)/2
        const stop = outer(b)-side*.64
        const begin = inside+side*.69
        if (side*(stop-begin)>.4) {
          m.hedge([begin,z],[stop,z],h,.62,true)
          m.hedge([begin,a+.36],[stop,a+.36],h,.41)
        }
      }
    }
  }
  elevator(m,6,y,-1)
  for (const [x,z] of [[466.2,391.1],[470.9,381.4],[483.2,391.2]]) {
    m.solid(arc(x,z,.84,.84,0,330,11),y,y+.69,stone,'#46382d')
    m.shrub([x,z],y+.69,.97,'#639045',1.57)
  }
  for (const [x,z] of [[468.4,387.5],[470.8,384.8],[479.7,385.8],[481.8,389.3]])
    cafe(m,x,z,y)
  m.floor(rectangle(472.8,end,484.2,411.6),.032,trim,'paver')
}

function secondCourt(m) {
  const y = -6.3
  m.floor(lightwell,y,stone,'paver')
  lightwell.forEach((a,i)=>{
    const b = lightwell[(i+1)%lightwell.length]
    m.wall(a,b,y,.24,trim,'tile')
    m.rail(a,b,.24)
  })
  m.wall([419,353],[419,372],y,2.55,trim,'glass',4)
  m.facility('외부 계단 4',()=>m.stairs([421.3,357],[421.3,375.94],4.45,y,0,39,3,true))
  m.box(418.8,352.6,419.2,375.8,2.52,2.88,trim)
  m.box(423.7,356.8,424.1,375.8,2.52,2.88,trim)
  m.box(418.8,375.4,424.1,375.86,2.52,2.88,trim)
  for (let z=357;z<376;z+=.44) m.box(419,z,423.95,z+.24,2.56,2.75,'#dad9ce')
  m.box(418.9,372.1,423.98,375.7,0,2.63,trim,trim,'tile')
  for (const z of [357,365,372]) m.box(423.6,z-.12,424,z+.12,0,2.57,metal)
}

function westRetail(m) {
  const y = level.west, points = courts.west
  // Retail 4 wraps around the corner beneath 213.
  for (let i=3;i<points.length-1;i++) {
    const a = points[i], b = points[i+1]
    const {at,length} = edge([a,b],0)
    m.wall(a,b,y,.14,trim,'tile')
    m.wall(at(0,-.06),at(length,-.06),y+.22,-2.18,trim,'glass',length/6)
    m.beam(a,b,-2.35,-2.14,.63,metal)
    m.beam(a,b,-.25,.15,.54,trim)
    m.rail(a,b,.15)
  }
  m.wall([171.8,456.3],[218,456.3],y,.2,trim,'tile')
  m.wall([172,456.39],[189,456.39],y+.1,-2.02,trim,'glass',3)
  m.box(181,456.4,189,456.65,y,.06,metal)
  m.wall([181.6,456.68],[188.4,456.68],y,-2.05,'#ffffff','glass',1.4)
  m.sign([182.4,456.74],[187.6,456.74],-1.9,-1.23,'PARK STORE')
  for (const x of [180.5,189.05]) m.box(x-.32,456,x+.32,457,y,.38,trim,trim,'tile')
  m.rail([171.8,456.3],[218,456.3],.21)
}

function pedestrian(m) {
  const y = level.west
  m.facility('근린생활시설 4',()=>westRetail(m))
  elevator(m,5,y)
  m.wall([218,456.3],[218,489],y,0,trim,'tile')
  m.rail([218,456.3],[218,489])
  m.wall([171,489],[218,489],y,0,stone,'tile')
  m.hedge([198,458],[216,458],y,.84,true)
  m.hedge([216,459],[216,462],y,.91)
  m.tree([205,458.7],2.58,0,y)
  m.tree([214,458.7],2.82,3,y)
  // The broad stair is interleaved with tapered beds in the plan.
  for (let i=0;i<3;i++) {
    const x = 182+i*12
    m.facility('외부 계단 12',()=>m.stairs([x+5.9,463],[x+5.9,489],12,y,0,33,3))
    for (let j=0;j<3;j++) {
      const a = 463+j*8.66, h = y+1.8*(j+1)
      const d = j%2===0 ? 1:-1, v = d===1?x+2:x+10
      m.solid([[v-2,a+8.64],[v+2,a+8.64],[v+d*1.6,a+.75]],h-1.93,h+.07,stone,'#719253')
      m.hedge([v,a+7.9],[v+d*1.3,a+3],h+.08,.67,j!==1)
    }
  }
  m.rail([182.2,463],[182.2,489],y,5.4)
  for (const z of [480,485]) m.tree([178.6,z],2.7,0,y)
  m.hedge([165,462],[176,462],y,.89,true)
  cafe(m,176,465,y)
  cafe(m,171,465,y)
}

export function plazas(m) {
  m.facility('선큰 광장',()=>sunken(m))
  m.facility('선큰 2',()=>secondCourt(m))
  m.facility('보행 진입광장',()=>pedestrian(m))
}
