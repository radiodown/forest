import { metal, stone, trim, wood } from './details.js'
import { arc, rectangle } from './geometry.js'
import { cafeTable } from './parts/index.js'

// Local FL callouts on A5-1010 / A5-1001. The double-height gym is
// visible through the opening in B1. The two pools have different depths.
const court = rectangle(489.2,382.4,527.2,406.9)
const pool = rectangle(397.4,385.5,452.7,406.85)
const club = [[462.9,347.2],[531.3,347.2],[531.3,382.4],
  [527.2,382.4],[527.2,406.9],[466,406.9],[466,391.6],[462.9,391.6]]
export function zones(level) {
  return level==='B1' ? [
    {ring:pool,y:-6.6,name:'수영장'},{ring:court,y:-9.8,name:'실내체육관'},
    {ring:rectangle(427.9,328.3,459.6,349.1),y:-5.8,name:'피트니스'},
  ] : [{ring:club,y:-9.8,name:'파크라운지'},
    {ring:rectangle(433.4,328.3,459.8,349.1),y:-9.8,name:'미디어실'}]
}

function swimming(m,y) {
  const water = y-.1
  for (const tile of [[397.4,385.5,452.7,390.5],[397.4,402,452.7,406.85],
    [397.4,390.5,403.4,402],[434,390.5,438.6,402],[446.2,390.5,452.7,402]])
    m.floor(rectangle(...tile),y,trim,'tile')
  for (const [x,r,depth] of [[403.4,434,1.2],[438.6,446.2,.65]]) {
    const rim = rectangle(x,390.5,r,402)
    const inside = rectangle(x+.35,390.85,r-.35,401.65)
    inside.forEach((a,i)=>{
      const j = (i+1)%4
      m.solid([a,inside[j],rim[j],rim[i]],y-depth,y+.086,'#7cb9d0',trim)
    })
    m.floor(inside,y-depth,'#7cb9d0','tile')
    m.floor(inside,water,'#e2fbff','water',5.7)
    for (const z of [390.84,401.66]) {
      m.beam([x+.35,z],[r-.35,z],y+.07,y+.09,.092,'#497c8e')
      for (const u of [x+.64,r-.64]) {
        const d = z<395?1:-1
        m.beam([u,z],[u,z+d*.73],water+.58,water+.63,.07,metal)
        for (const b of [z,z+d*.73]) m.box(u-.037,b-.037,u+.037,b+.037,water,water+.59,metal)
      }
    }
  }
  // Thin lip, separate inner surface and narrow lane floats.
  for (const z of [393.4,396.3,399.2]) {
    for (let i=0;i<50;i++) {
      const x = 403.76+i*.598
      m.beam([x,z],[x+.586,z],water+.008,water+.11,.15,i%2 ? trim : i<8 || i>41 ? '#e26640':'#2b65a1')
    }
  }
  for (const z of [392.1,394.85,397.75,400.52]) {
    m.beam([405.05,z],[432.4,z],water+.003,water+.009,.17,'#196e91')
    for (const x of [405.05,432.4])
      m.beam([x,z-.61],[x,z+.61],water+.003,water+.01,.17,'#196e91')
    m.box(402.4,z-.42,403.3,z+.42,y+.01,y+.34,stone)
    m.box(402.33,z-.5,403.34,z+.5,y+.34,y+.42,'#247bad')
  }
  for (const x of [408,418,428,441]) {
    m.box(x-2,404.3,x+2,405.05,y+.34,y+.43,wood)
    for (const d of [-1.52,1.52]) m.box(x+d-.1,404.33,x+d+.1,405.02,y,y+.34,metal)
  }
  m.stairs([452.9,396.1],[455.5,396.1],3.21,y,-5.3,8)
}

function courtLines(m,y) {
  const floor = y+.057
  function line(points,color=trim,width=.105) {
    for (let i=1;i<points.length;i++) m.beam(points[i-1],points[i],floor,floor+.012,width,color)
  }
  m.floor(court,y+.044,'#dbad75')
  for (let i=0;i<29;i++) {
    const z = 382.7+i*.84
    m.beam([489.25,z],[527.15,z],y+.044,y+.048,.81,['#e3b883','#e8c08c','#e7bd87'][i%3])
  }
  line([[492,384.5],[524,384.5],[524,404],[492,404],[492,384.5]])
  line([[508,384.5],[508,404]])
  line(arc(508,394.25,2.4,2.4))
  for (const d of [-1,1]) {
    const x = 508-16*d, hoop = x+1.76*d
    m.floor(rectangle(x,391.36,x+6.7*d,397.14),floor,'#459293')
    line([[x,391.36],[x+6.7*d,391.36],[x+6.7*d,397.14],[x,397.14]])
    const angle = d>0 ? 0 : 180
    line(arc(hoop,394.25,7.67,7.67,angle-90,angle+90,24))
    line(arc(x+6.7*d,394.25,2.1,2.1))
    m.box(x-.19,394.09,x+.19,394.41,floor,y+3.45,metal)
    m.beam([x,394.25],[x+d*1.2,394.25],y+3.28,y+3.44,.25,metal)
    m.beam([x+d*1.27,393.14],[x+d*1.27,395.36],y+2.89,y+4.02,.11,trim)
    const net = arc(hoop,394.25,.31,.31,0,360,14)
    for (let i=1;i<net.length;i++) {
      m.beam(net[i-1],net[i],y+3.09,y+3.15,.068,'#db6035')
      const [a,b] = net[i]
      m.box(a-.012,b-.012,a+.012,b+.012,y+2.73,y+3.1,trim)
    }
  }
}

function tableTennis(m,y) {
  m.floor(rectangle(466.3,392,487.7,406.6),y+.035,'#bb9e7b')
  for (let i=0;i<6;i++) {
    const x = 469.5+i%3*5.54, z = 395.2+Math.floor(i/3)*7.1
    for (const d of [-1,1]) {
      m.beam([x-.67,z+d],[x+.67,z+d],y+.035,y+.76,.12,metal)
      m.box(x-.92,z+d*1.61-.03,x+.92,z+d*1.61+.03,y+.79,y+.82,trim)
    }
    m.box(x-.92,z-1.6,x+.92,z+1.6,y+.73,y+.803,'#186087')
    m.beam([x,z-1.6],[x,z+1.6],y+.8,y+.81,.025,trim)
    m.box(x-1.03,z-.02,x+1.03,z+.02,y+.8,y+.98,metal,trim)
  }
}

function golf(m,y) {
  m.floor([[473.3,347.6],[530.8,347.6],[530.8,376.8],[483,376.8],[483,369],[473.3,369]],y+.025,'#7f9e5e')
  for (let i=0;i<11;i++) {
    const x = 477.4+4.04*i
    m.box(x,352.8,x+3.87,356.4,y+.026,y+.092,'#50754c')
    m.beam([x,353.4],[x,356.3],y+.09,y+1.02,.063,stone)
    m.box(x+.72,353.4,x+1.13,353.88,y+.09,y+.11,'#b2c57a')
  }
  for (const z of [357.6,364.1,370.6]) {
    m.box(523.5,z-1.87,527.4,z+1.87,y+.026,y+.092,'#50754c')
    m.beam([523.7,z-2],[527.4,z-2],y+.09,y+1.02,.063,stone)
  }
  for (const z of [362.4,370.4]) {
    m.box(492.6,z-2.77,493.1,z+2.77,y,y+2.5,trim)
    m.box(497.1,z-1.45,500.1,z+1.45,y+.035,y+.125,'#4a6847')
  }
}

function media(m,y) {
  for (const [x,z] of [[439.5,341],[454.3,334],[454.3,344]]) {
    m.beam([x-4,z-3],[x+4,z-3],y+.28,y+2.48,.14,metal)
    for (const d of [-2,0,2]) m.box(x+d-.76,z+.9,x+d+.76,z+2.2,y,y+.72,'#807186')
  }
}

function gym(m,y) {
  for (const x of [430,432.4,434.8,437.65,440.2,443,447.6,450,452.4,454.8]) {
    m.box(x-.59,330.1,x+.59,332.4,y+.02,y+.23,metal)
    for (const d of [-.51,.51]) {
      m.beam([x+d,330.7],[x+d,331.4],y+.98,y+1.04,.075,metal)
      m.box(x+d-.055,330.62,x+d+.055,330.73,y+.19,y+1.26,stone)
    }
    m.box(x-.6,330.55,x+.6,330.91,y+1.11,y+1.39,metal)
    m.box(x-.47,330.92,x+.47,330.95,y+1.15,y+1.32,'#669cad')
  }
  for (let i=0;i<8;i++) {
    const x = 431+3.3*i
    for (const z of [336.3,344]) {
      if (x>448 && z>340) continue
      m.box(x-.6,z-1.8,x+.6,z+1.8,y+.016,y+.045,'#9f826c')
      m.box(x-.37,z-.87,x+.37,z+.87,y+.37,y+.51,'#555e68')
      for (const d of [-1,1]) m.box(x-.24,z+.65*d-.07,x+.24,z+.65*d+.07,y,y+.37,metal)
    }
  }
}

export function clubhouse(m,level,deck) {
  for (const {ring,y,name} of zones(level)) m.facility(name,()=>{
    ring.forEach((a,i)=>m.wall(a,ring[(i+1)%ring.length],y,deck,stone,'tile'))
    if (ring!==pool) m.floor(ring,y,trim,'tile')
  })
  m.facility('실내체육관',()=>courtLines(m,-9.8))
  if (level==='B2') {
    m.facility('탁구장',()=>tableTennis(m,-9.8))
    m.facility('골프연습장',()=>golf(m,-9.8))
    m.facility('미디어실',()=>media(m,-9.8))
    for (const [x,z] of [[468,365],[469,362],[477,379],[481,379]])
      m.facility(z<370?'골프라운지':'파크라운지',()=>cafeTable(m,[x,z],-9.8))
    return
  }
  m.facility('수영장',()=>swimming(m,-6.6))
  m.facility('피트니스',()=>gym(m,-5.8))
  for (const [name,...box] of [['G.X',397,332.6,415,343],['필라테스',415,332.6,427.6,343],
    ['카페테리아',465,316,504.8,327.7],['파크라운지',463,353,488,391],['골프',496,356,536,381]])
    m.facility(name,()=>m.floor(rectangle(...box),-5.3,stone,'paver'))
  m.facility('카페테리아',()=>{
    for (const x of [468,475,482,489,496,502]) for (const z of [318.4,324]) cafeTable(m,[x,z],-5.3)
  })
  m.facility('파크라운지',()=>{
    for (const x of [467,473,479,484]) for (const z of [358,365,386]) cafeTable(m,[x,z],-5.3)
  })
  m.facility('필라테스',()=>{
    for (const x of [417,420,423,426]) for (const z of [335.2,340.1])
      m.box(x-.61,z-1.59,x+.61,z+1.59,-5.3,-5.17,'#a68f74')
  })
  m.facility('골프',()=>{
    for (const x of [499,504,509,514,519,524]) {
      m.box(x-1.94,373,x+1.94,378,-5.3,-5.23,'#65865a')
      m.beam([x-2,373],[x-2,377.9],-5.25,-4.41,.12,stone)
    }
  })
}
