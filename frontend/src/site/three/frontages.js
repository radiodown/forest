import { edge } from './geometry.js'
import { courts, level } from './places.js'
import { metal, stone, trim, wood } from './details.js'
import { elevator } from './fixtures.js'
import { cafeTable } from './parts/index.js'

// Rooms exposed along the B1 perimeter. The return of each end wall and
// the top rail follow the same polyline that cuts the ground slab.
function shop(m,a,b,y,name) {
  const {length,at} = edge([a,b],0)
  const n = Math.max(1,Math.round(length/7))
  const high = Math.min(-1.12,y+3.01)
  m.wall(a,b,y,.15,stone,'tile')
  for (let i=0;i<n;i++) {
    const u = length*i/n, r = length*(i+1)/n
    m.wall(at(u+.17,.08),at(r-.17,.08),y+.08,high,trim,'glass',1.3)
    m.beam(at(u,.02),at(u,.6),y,.2,.38,trim)
    m.beam(at(u,.52),at(r,.52),high-.12,high+.09,1.05,metal)
    m.beam(at(u,.97),at(r,.97),high-.16,high-.12,.09,'#fbd9a7')
  }
  m.beam(at(length,.04),at(length,.55),y,.21,.38,trim)
  m.beam(a,b,-.24,.16,.6,trim)
  if (name) {
    const half = Math.min(length*.43,name.length*.53)
    m.sign(at(length/2-half,.12),at(length/2+half,.12),high+.18,high+.88,name,'#362e26')
  }
  m.rail(a,b,.16)
}

function cheek(m,a,b,y) {
  m.wall(a,b,y,.14,trim,'tile')
  m.beam(a,b,-.1,.17,.48,trim)
  m.rail(a,b,.17)
}

function stairCourt(m,points,y) {
  const [a,b,c,d] = points
  cheek(m,a,b,y)
  cheek(m,c,d,y)
  const x = (a[0]+d[0])/2
  m.stairs([x,a[1]],[x,b[1]],b[0]-c[0]-.2,y,0,Math.ceil(-y/.162),2,true)
}

function library(m) {
  const p = courts.library, y = level.library
  // Stair 10 turns slightly toward the park at the bottom landing.
  for (const i of [0,1,3]) cheek(m,p[i],p[i+1],y)
  m.facility('외부 계단 10',()=>m.stairs([290.9,597.1],[290.9,582.1],9.7,y,0,27,2,true))
  for (let i=4;i<11;i++) {
    const name = i<9 ? '다함께돌봄센터' : '작은도서관'
    m.facility(name,()=>shop(m,p[i+1],p[i],y,i===7 || i===10 ? name : ''))
  }
  cheek(m,p[11],p[12],y)
  // External stair 1 and its stair enclosure at the angled corner.
  m.facility('외부 계단 1',()=>stairHouse(m,[248.5,573.6],[256.2,568.5],6.9))
  m.hedge([223,551],[238,574],y,1.02,true)
  for (const [x,z] of [[218,547],[226,560],[233,571],[244,583],[263,598]])
    m.tree([x,z],2.84,1,y)
  cafeTable(m,[246,585],y)
  cafeTable(m,[252,590],y)
  m.hedge([260,597.4],[277,602.5],y,.79,true)
  m.hedge([230,542],[244,561],0,1.15,true)
}

// Stair enclosures 1–3. The flight footprints are shown through a narrow
// glazed end. The internal B1 landing belongs to the basement cutaway.
function stairHouse(m,a,b,w) {
  const {at,length} = edge([a,b],0)
  const h = w/2
  const slab = (d,low,high,tint,top)=>m.solid(
    [at(-d,-h-d),at(-d,h+d),at(length+d,h+d),at(length+d,-h-d)],low,high,tint,top,'tile')
  slab(0,0,3.28,trim,stone)
  slab(.24,3.28,3.56,trim,'#c6c6bf')
  m.wall(at(length,h+.04),at(.36,h+.04),.22,2.98,stone,'glass',2)
  m.wall(at(-.04,h-.19),at(-.04,-h+.19),.03,2.81,trim,'glass',1)
  m.beam(at(-.45,h),at(-.45,-h),2.79,2.96,1.44,metal)
  for (let i=1.5;i<length-.4;i+=.47) m.beam(at(i,h+.06),at(i,h+.36),.18,3.21,.115,wood)
}

function cafeTerrace(m) {
  const p = courts.cafe, y = level.cafe
  for (const i of [0,1,2,3,5,8]) cheek(m,p[i],p[i+1],y)
  shop(m,p[7],p[6],y,'카페테리아')
  shop(m,p[8],p[7],y)
  m.facility('외부 계단 9',()=>m.stairs([458.05,315.7],[458.05,330.4],3.43,y,0,34,3,true))
  elevator(m,4,y,-1)
  for (const p of [[467,310],[472,309],[478,308.7],[489,308],[496,308]]) cafeTable(m,p,y)
  for (const x of [451,458,466,472,482,498,506]) m.tree([x,288+(x-441)*.17+3.2],2.72,x%3,y)
  m.hedge([449,294],[504,303.5],y,.9,true)
  m.hedge([448.5,300],[448.5,318.2],y,.96)
  m.facility('외부 계단 3',()=>stairHouse(m,[490.1,369.6],[490.1,377.2],5.6))
}

export function frontages(m) {
  library(m)
  m.facility('카페테리아',()=>cafeTerrace(m))
  m.facility('외부 계단 2',()=>stairHouse(m,[590.4,580],[590.4,592],5.36))
  m.facility('외부 계단 5',()=>stairCourt(m,courts.stair5,level.stair5))
  m.facility('외부 계단 6',()=>stairCourt(m,courts.stair6,level.stair6))
  for (const [a,b,y] of [[505.4,688,-4.3],[688,809.3,level.stair5],[809.3,926,level.stair6]]) {
    m.box(a,598.8,b,606,-6.64,y-.01,stone)
    m.floor([[a,598.8],[b,598.8],[b,606],[a,606]],y,trim,'paver')
  }
  m.facility('근린생활시설 2',()=>shop(m,[519.4,598.84],[563.5,598.84],-4.3,'근린생활시설 2'))
  m.facility('경로당',()=>shop(m,[593.5,598.84],[620.6,598.84],-4.2,'경로당'))
  for (const [l,r,y] of [[521,534,-4.3],[551,567,-4.3],[583,596,-4.3],[614,647,-4.3],
    [703,775,-3.31],[780,805,-3.31],[823,917,-2.6]]) {
    m.hedge([l,604.7],[r,604.7],y,.83,true)
    for (let x=l+2;x<r;x+=8.7) m.tree([x,604.34],2.56,1,y)
  }
}
