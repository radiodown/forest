import { CatmullRomCurve3, Vector3 } from 'three'
import { edge, rectangle } from './geometry.js'
import { arc, between } from './places.js'
import { metal, stone, trim, wood } from './details.js'
import { cafe } from './plazas.js'
import { exercise, playAreas, playName, workoutName } from './fixtures.js'

function curve(nodes,n) {
  return new CatmullRomCurve3(nodes.map(([x,z])=>new Vector3(x,0,z)))
    .getSpacedPoints(n).map(v=>[v.x,v.z])
}

function bench(m,p,q) {
  const {at,length} = edge([p,q],0)
  m.contact(between(p,q,.5),.02,2.4,1.07)
  for (let i=-2;i<=2;i++) m.beam(at(0,i*.15),at(length,i*.15),.4,.48,.125,wood)
  for (const i of [.24,length-.24]) m.beam(at(i,-.27),at(i,.27),0,.41,.15,metal)
}

function shade(m,path) {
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
    if (i%3===2) cafe(m,...p,.065)
  })
}

// Wrap a single continuous water surface with independent granite edges.
// Offsets are averaged at each bend so the coping meets without gaps.
function water(m,nodes,radius) {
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
      for (const [r,h] of [[.12,.48],[.068,.94]]) m.box(x-r,z-r,x+r,z+r,.12,h,'#e1ffff')
      for (const r of [.51,.69]) {
        const ring = arc(x,z,r,r,0,360,14)
        for (let j=1;j<ring.length;j++) m.beam(ring[j-1],ring[j],.125,.14,.05,'#ace5e5')
      }
    }
  }
  m.floor([...left,...right.reverse()],.13,'#defaff','water',6)
}

function ribbon(m,points,width,y,tint,finish) {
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

function bed(m,path,size=.87,flowers=false) {
  for (let i=1;i<path.length;i++) m.hedge(path[i-1],path[i],.01,size,flowers)
}

function petal(m,cx,cz) {
  for (const side of [-1,1]) {
    const leaf = (a,t)=>{
      const w = Math.sin(Math.PI*t)
      return [[cx+side*(.28+1.72*t+.24*w*Math.cos(a)),cz+w*1.46*Math.sin(a)],.2+t*2.85+.32*w*Math.cos(a)]
    }
    for (let j=0;j<12;j++) for (let i=0;i<14;i++) {
      const a = Math.PI*i/7, b = Math.PI*(i+1)/7
      const ring = [leaf(a,j/12),leaf(b,j/12),leaf(b,(j+1)/12),leaf(a,(j+1)/12)]
      m.face(ring.map(p=>p[0]),ring.map(p=>p[1]),i<7?trim:'#e9e6d9')
    }
  }
}

function signature(m) {
  // Follow the landscape rendering from 223 toward 202. The stone walk
  // runs uninterrupted across the lawn and bridges the narrow rill.
  water(m,[[399,393],[391,389],[382,389],[376,394],[375,402]],2.28)
  water(m,[[416,439],[434,436],[450,430],[459,426],[465,428],[466,436],
    [472,439],[481,435],[484,429],[483,422]],2.42)
  const spine = [[450,373],[446.5,398],[440.5,420],[435.5,437],[431,453]]
  ribbon(m,spine,8.1,.27,'#fff4dc','paver')
  for (const d of [-3.9,3.9]) ribbon(m,spine.map(([x,z])=>[x+d,z]),.23,.28,trim)
  const deck = curve([[461,446],[474,448],[485,444],[491,436],[494,424],[490,415]],22)
  ribbon(m,deck,6,.064,trim,'paver')
  shade(m,deck.slice(4,18))
  bed(m,curve([[462,451],[482,450],[495,441],[500,427],[496,415]],20),1.36,true)
  bed(m,curve([[368,406],[370,389],[381,381],[398,383],[412,389]],18),1.27)
  bed(m,curve([[379,421],[395,437],[411,443],[425,444]],16),1.12,true)
  bed(m,curve([[454,392],[458,401],[464,405],[470,406]],12),.92,true)
  bed(m,curve([[489,404],[492,396],[489,383],[481,376],[474,374]],22),1.15,true)
  bed(m,curve([[460,386],[464,378],[469,375]],8),.97)
  bed(m,curve([[400,380],[412,384],[427,386],[438,383]],13),.93,true)
  bed(m,curve([[463,359],[466,365],[476,369],[488,365]],13),1.25)
  for (const [x,z,r,s] of [[467,370,3.8,4],[457,375,4.4,1],[484,370,3.4,0],[494,378,3,3],
    [413,379,3.3,4],[432,382,3.8,1],[391,381,4,0],[412,445,3,3],[459,403,2.75,0],
    [377,421,3.8,1],[494,410,3.8,4],[485,449,3.5,1],[503,433,4.4,0]]) m.tree([x,z],r,s)
  for (const [x,z,r,i] of [[389,406,4,0],[411,424,4.6,1],[425,402,3.3,3],[484,414,3.1,0],
    [451,423,3.3,3],[473,442,2.5,0],[454,389,2.86,0]]) m.tree([x,z],r,i)
  for (const [x,z] of [[381,397],[386,394],[393,394]]) cafe(m,x,z,.045)
  ribbon(m,curve([[454,412],[463,411],[473,417],[476,426],[473,431],[470,430],[469,427]],36),.46,.09,metal)
  petal(m,469,427)
  for (const [x,z] of [[384,383],[404,389],[446,444],[488,414]]) bench(m,[x,z],[x+3.35,z])
}

function art(m) {
  for (const [a,b] of [[5,65],[98,166],[190,252],[290,348]]) {
    bed(m,arc(250,421,32,23,a,b,10),1.36,true)
    const path = arc(250,421,27.8,18.7,a,b,26)
    for (const [x,z] of path) m.box(x-.085,z-.085,x+.085,z+.085,0,1.47+.67*Math.cos(x*.43),'#cfc5b0')
    const [x,z] = path[11]
    bench(m,[x-1.7,z],[x+1.7,z])
  }
  for (const k of [-1,1]) {
    const line = arc(0,0,4.7,3.3,0,360,48)
    const point = ([u,v])=>[249+k*1.46+u*.82,420+u*.5+k*v*.4]
    for (let i=1;i<line.length;i++) {
      const a = line[i-1], b = line[i], h = 3.42+a[1]
      m.beam(point(a),point(b),h-.23,h+.23,.84,k>0?trim:'#bdbcb7',b[1]-a[1])
    }
  }
}

export const shelters = [[567,480],[582,488],[853,420]]

function nature(m) {
  water(m,[[714,483],[705,477],[706,471],[717,466],[730,462],[735,456],[730,450],[722,451]],2.2)
  water(m,[[707,483],[711,491],[721,493],[735,486],[746,485],[751,477]],2.4)
  ribbon(m,curve([[707,453],[726,455],[749,453]],8),6.4,.26,trim,'paver')
  for (const points of [
    [[699,463],[707,462],[718,462]],[[722,475],[730,474],[742,466]],[[726,483],[732,479],[741,478]],
    [[694,488],[704,499],[719,501],[733,497]],[[751,489],[755,481],[755,468]],
    [[823,429],[826,437],[845,442],[868,439]],[[839,416],[849,414],[863,408]],
    [[554,492],[565,499],[579,502],[594,498]],
  ]) bed(m,curve(points,14),1.04,true)
  for (const [x,z,r,s] of [[718,462,3.4,1],[738,464,2.9,0],[745,494,3.5,3],[751,471,2.4,1],
    [730,475,2.65,0],[702,492,2.5,0],[724,503,3.1,4],[832,433,3.3,4],[861,409,3.1,1]])
    m.tree([x,z],r,s)
}

function neighborhood(m) {
  m.facility('네이처필드',()=>nature(m))
  const field = x=>x<650 ? '커뮤니티필드' : x<800 ? '네이처필드' : '포레스트필드'
  for (const [x,z,rx,rz] of [[715,483,20,15],[728,434,19,15],[850,421,23,14],
    [835,412,10,8],[860,430,11,7],[563,477,9,10],[580,488,10,9],[592,473,9,8]]) m.facility(field(x),()=>{
    const path = arc(x,z,rx,rz,0,360,32)
    ribbon(m,path,2.5,.049,trim,'paver')
    for (const a of [16,190]) {
      bed(m,arc(x,z,rx-2.2,rz-2.2,a,a+66,10),.86,true)
      const p = arc(x,z,rx+2,rz+2,a,a+10,1)
      bench(m,p[0],p[1])
    }
    for (const d of [-1,1]) {
      const u=x+d*rx*.51, v=z+d*rz*.3
      if (shelters.every(([a,b])=>Math.hypot(a-u,b-v)>7)) m.tree([u,v],3.4,d<0?0:3)
    }
  })
  for (const [cx,cz] of shelters) m.facility(field(cx),()=>{
    const roof = arc(cx,cz,4,4,0,360,14)
    m.solid(roof.slice(0,-1),.02,.12,stone,wood)
    m.solid(roof.slice(0,-1),2.91,3.17,trim,stone)
    for (let i=-8;i<=8;i++) {
      const w = Math.sqrt(15.4-(i*.46)**2)
      m.beam([cx+i*.46,cz-w],[cx+i*.46,cz+w],3.17,3.28,.21,trim)
    }
    for (const [x,z] of arc(cx,cz,3.51,3.51,0,300,5)) m.box(x-.09,z-.09,x+.09,z+.09,0,2.92,wood)
    cafe(m,cx,cz,.12)
  })
}

// A5-1019: the first nursery has a recessed central entrance. The
// second continues under 207. Only its exposed part has a separate roof.
export const daycarePlots = [
  [[572,423.3],[572,441.9],[591.7,441.9],[591.7,439.55],[605.25,439.55],
    [605.25,445.1],[618.4,445.1],[618.4,421.95],[598.9,421.95],[598.9,423.3]],
  [[809,498.5],[809,522.2],[831.3,522.2],[831.3,520],[836.56,520],
    [836.56,510.12],[846.55,510.12],[846.55,500.6],[819.6,500.6],[819.6,498.5]],
]

function daycare(m,plot,index) {
  const y = .1, h = index ? 4.13 : 4.79
  m.solid(plot,0,h-.21,'#ae9982','#bcb9ac')
  m.solid(plot,h-.21,h,stone,'#98ad79')
  plot.forEach((a,i)=>{
    const {at,length} = edge(plot,i)
    if (index && (i===4 || i===5)) return
    const main = i===1, door = i===3
    const accent = main || i===0 || (i===5 && !index)
    const n = door ? 1 : Math.max(1,Math.round(length/6.1))
    const step = length/n
    m.beam(at(-.16),at(length+.16),h-(accent?.91:.45),h+.07,.62,accent?trim:stone,0,'tile')
    if (length<3.2) return
    if (door) {
      m.beam(at(0,1.26),at(length,1.26),3.04,3.42,2.86,metal)
      m.beam(at(.15,2.67),at(length-.15,2.67),3.055,3.11,.074,'#ffe6b4')
      m.beam(at(0,2.42),at(length,2.42),.018,y,4.85,stone)
    }
    for (let j=0;j<n;j++) {
      const p = j*step, r = p+step
      const from = p+(accent?.69:.61), to = r-.69, low = door?y:.78
      const high = h-1.72
      m.wall(at(from,.065),at(to,.065),low,high,'#ffedcf','glass',door?1.8:1)
      for (const v of [low,high]) m.beam(at(from,.1),at(to,.1),v,v+.092,.16,metal)
      for (let k=0;k<=4;k++) {
        const u = from+(to-from)*k/4
        m.beam(at(u,.036),at(u,.18),low,high,.07,metal)
      }
      if (!door && accent) {
        for (let k=0;k<5;k++) {
          const u = p+.07+k*.122
          m.beam(at(u,.12),at(u,.42),y,h-.9,.078,k%2?wood:'#665343')
        }
        if (j===0 || j===n-1 || !main) m.beam(at(p,.01),at(p,.62),0,h+.07,.57,trim)
        m.hedge(at(p+.5,1.02),at(r-.45,1.02),.02,.78,true)
      }
    }
    if (accent) m.beam(at(length,.01),at(length,.62),0,h+.07,.57,trim)
    if (main) m.sign(at(.85,.324),at(12,.324),h-.8,h-.12,'어린이집  DAYCARE CENTER','#473e34')
  })
  if (index) {
    m.floor(rectangle(808,522.26,847,527.45),.017,trim,'paver')
    m.wall([836.62,522.68],[846.55,522.68],.76,3.02,trim,'glass',2)
    m.beam([836.59,522.82],[846.55,522.82],3.2,4.07,.91,stone)
    for (const x of [836.68,841.52,846.48]) m.box(x-.23,522.46,x+.23,523.22,0,3.78,trim)
    m.hedge([837.2,523.8],[846,523.8],.02,.74,true)
  } else {
    m.floor([[571,442],[591.5,442],[591.5,439.6],[605.2,439.6],[605.2,445.2],
      [619,445.2],[619,450],[571,450]],.017,trim,'paver')
  }
}

function play(m,x,z,k,index) {
  const colors = [['#d7863b','#539794'],['#89a74b','#da6953'],['#628aaa','#e0a344'],['#db796b','#81adac']][index]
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
  const u = x+(index%2 ? 10:-11)*k
  const v = z+(index%2 ? -3:1)*k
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

// Painted areas between play equipment and paths share the same hover
// target as their raised geometry. The field boundaries are approximate.
export const playPads = [[-6,3,13,'#e7bd87'],[6,-2,11,'#d98962'],[-2,-7,8,'#f3ac6f']]
export function gardenArea(x,z) {
  const inside = (u,v,a,b)=>((x-u)/a)**2+((z-v)/b)**2<=1
  for (const [i,[u,v,k]] of playAreas.entries())
    if (playPads.some(([dx,dz,r])=>inside(u+dx*k,v+dz*k,r*k,r*k))) return playName(i)
  for (const [i,[u,v]] of exercise.entries()) if (inside(u,v,10,7)) return workoutName(i)
  if (inside(250,421,30,21)) return '아트필드'
  if (inside(435,412,65,39)) return '시그니처필드'
  if (inside(576,483,26,19)) return '커뮤니티필드'
  if (inside(724,474,32,26) || inside(728,434,19,15)) return '네이처필드'
  if (inside(850,421,26,17)) return '포레스트필드'
}

export function parks(m) {
  m.facility('시그니처필드',()=>signature(m))
  m.facility('아트필드',()=>art(m))
  neighborhood(m)
  daycarePlots.forEach((plot,i)=>m.facility('어린이집 '+(i+1),()=>daycare(m,plot,i)))
  playAreas.forEach(([x,z,k],i)=>m.facility(playName(i),()=>play(m,x,z,k,i)))
}
