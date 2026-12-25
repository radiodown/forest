import { edge, rectangle } from './geometry.js'
import { arc, between, courts, level } from './places.js'
import { metal, stone, trim, wood } from './details.js'
import { elevator } from './plazas.js'
import fixtures from '../cad/fixtures.json' with {type:'json'}
import { parking } from './parking.js'

const asphalt = '#fafafa', yellow = '#ffbf45', dark = '#393939'
const brand = 'I PARK   운정 아이파크 포레스트'

// A local frame in which the viewer approaches the gate from +v.
// The two road edges come from the cut in the podium, not the map pin.
function frontage(m,a,b) {
  const {at,length} = edge([a,b],0)
  const pt = (u,v)=>at(u+length/2,v)
  const box = (x,z,r,t,...args)=>m.solid(rectangle(x,z,r,t).map(([u,v])=>pt(u,v)),...args)
  const wall = (x,r,z,...args)=>m.wall(pt(x,z),pt(r,z),...args)
  const sign = (x,r,z,...args)=>m.sign(pt(x,z),pt(r,z),...args)
  return {pt,box,wall,sign,w:length/2}
}

function tunnel(m,a,b,y,id) {
  const {pt,box,wall,sign,w} = frontage(m,a,b)
  const top = y+3.18
  box(-w,-11,w,.2,y-.05,y+.01,'#535658')
  wall(-w,w,-11,y,top,'#10181d')
  for (let i=0;i<5;i++) {
    const k = i*2.2
    const tint = ['#a8a599','#74746e','#454749','#31363a','#1e252a'][i]
    box(-w,-k-2.2,w,-k,y+.011,y+.018,['#474d54','#393f42','#303437','#242a2f','#171d21'][i])
    box(-w,-k-2.2,-w+.48,-k,y,top,tint)
    box(w-.48,-k-2.2,w,-k,y,top,tint)
    box(-w,-k-2.2,w,-k,top,top+.22,tint)
    for (const d of [-1,1]) {
      const x = d*w*.48
      box(x-1.18,-k-1.45,x+1.18,-k-1.27,top-.046,top,'#fff4cd')
      const s = d*(w-.49)
      box(s-.047,-k-2.2,s+.047,-k,y+.48,y+.69,i<3?'#cf9e40':'#826722')
      box(x-.04,-k-2.2,x+.04,-k,y+.019,y+.026,'#b7baaa')
    }
  }
  box(-w-.2,-1.2,w+.2,.5,top,top+.89,metal)
  box(-w-.35,-1.2,w+.35,.66,top+.89,Math.max(top+1.25,.42),trim,stone,'tile')
  box(-w-.31,.51,w+.31,.66,top+.81,top+.9,'#fce2a5')
  sign(-w+.74,-.64,.535,top+.09,top+.74,'OUT')
  sign(.64,w-.74,.535,top+.09,top+.74,'P'+id+'   IN')
  for (const d of [-1,1]) {
    const x = d*(w-.32)
    box(x-.39,-.3,x+.39,.63,y,top+.87,trim,stone,'tile')
    for (let j=0;j<6;j++) box(x-.31,.63,x+.31,.72,y+.18+j*.22,y+.39+j*.22,j%2?dark:yellow)
    const r = d*w*.51
    box(r-.31,.51,r+.31,.56,top+.05,top+.11,d>0?'#63f7a8':'#f18878')
    const direction = d>0?-1:1
    const arrow = [[-.13,-1.75],[.13,-1.75],[.13,.26],[.6,.26],[0,1.62],[-.6,.26],[-.13,.26]]
    m.floor(arrow.map(([u,v])=>pt(r+u,4.55+v*direction)),y+.06,trim)
    box(d*.61-.2,1.13,d*.61+.2,1.78,y,y+1.15,metal)
    box(d*.61-.22,1.1,d*.61+.22,1.81,y+1.15,y+1.34,yellow)
    const end = pt(d*(w-1.26),1.38), start = pt(d*.61,1.38)
    for (let i=0;i<11;i++) {
      m.beam(between(start,end,i/11),between(start,end,(i+1)/11),y+1.08,y+1.22,.11,i%2?trim:'#dc5036')
    }
  }
  box(-.48,-4,.48,2.72,y,y+.18,stone,yellow)
  box(-.32,-3,.32,.22,y+.18,top,metal)
  m.hedge(pt(-w+1,-.8),pt(w-1,-.8),Math.max(top+1.25,.42),.62)
}

function retaining(m,a,b,y,h=.18) {
  m.wall(a,b,y,h,trim,'tile')
  m.beam(a,b,h-.1,h+.04,.41,trim)
  m.rail(a,b,h)
}

function portico(m,points,y,top,depth=2.5) {
  for (let i=1;i<points.length;i++) {
    const a = points[i-1], b = points[i]
    const {at,length} = edge([a,b],0)
    m.beam(at(-.04),at(length+.04),top-1.24,top,depth,trim)
    m.wall(at(0,depth/2+.014),at(length,depth/2+.014),top-1.23,top,trim,'tile',length/5)
    m.beam(at(0,depth/2-.2),at(length,depth/2-.2),top-1.32,top-1.24,.14,'#ffe4a9')
    m.beam(at(0,-.22),at(length,-.22),top-1.29,top-1.24,depth-.83,wood)
  }
  for (const [x,z] of points) {
    m.box(x-.68,z-depth*.54,x+.68,z+depth*.54,y,top+.06,trim,stone,'tile')
    m.box(x-.44,z-.4,x+.44,z+.4,y,y+.34,'#8f8982')
  }
}

function booth(m,x,z,y,turn=0) {
  const w = turn?3.46:2.15, d = turn?2.14:3.46
  m.box(x-w,z-d,x+w,z+d,y,y+.92,'#656366')
  m.box(x-w,z-d,x+w,z+d,y+.92,y+2.91,trim,metal,'glass')
  for (const u of [x-w,x+w]) for (const v of [z-d,z+d])
    m.box(u-.1,v-.1,u+.1,v+.1,y+.92,y+3,metal)
  m.box(x-w-.48,z-d-.48,x+w+.48,z+d+.48,y+2.91,y+3.23,metal,stone)
}

function crossing(m,a,b,y,width=4) {
  const {at,length} = edge([a,b],0)
  for (let i=.48;i<length-.23;i+=1.05)
    m.beam(at(i,-width/2),at(i,width/2),y+.032,y+.041,.55,trim)
}

function lane(m,a,b,y) {
  const {at,length} = edge([a,b],0)
  for (const d of [-.15,.15]) m.beam(at(0,d),at(length,d),y+.03,y+.04,.11,yellow)
}

// Five marked bus bays and one short drop-off marking in the north lane.
function pickup(m,a,b,y) {
  const {at,length} = edge([a,b],0)
  m.beam(a,b,y+.025,y+.054,3.57,'#747a74')
  for (const d of [-1.73,1.73]) m.beam(at(0,d),at(length,d),y+.054,y+.068,.106,trim)
  for (const u of [0,length]) m.beam(at(u,-1.78),at(u,1.78),y+.054,y+.068,.09,trim)
  m.marking(at(1.84,-.75),at(length-.27,-.75),y+.081,1.32,'승  하  차','#ffe39b')
  m.marking(at(1.84,.71),at(length-.27,.71),y+.081,1.38,'어린이버스')
  m.beam(at(.88,-1.37),at(.88,1.37),y+.054,y+.072,1.17,trim)
  for (let k=0;k<5;k++) m.beam(at(.71,k*.49-1.12),at(.71,k*.49-.81),y+.072,y+.08,.43,metal)
}

function retail(m) {
  const y = level.south
  // L-shaped podium and the three glazed storeys alongside gate 1.
  const footprint = [[457.8,545],[457.8,597.5],[505.4,597.5],[505.4,583.4],[479.9,583.4],[479.9,545]]
  m.solid(footprint,y,8.4,'#504e4c','#bfc0b7')
  m.box(459,546,478.7,596,8.4,8.52,'#98af7c')
  m.box(479,584.8,504.1,596,8.4,8.52,'#98af7c')
  for (const [a,b,n] of [[[457.8,597.5],[505.4,597.5],5],[[457.8,545],[457.8,597.5],6],
    [[505.4,597.5],[505.4,583.4],2],[[479.9,583.4],[479.9,545],4]]) {
    const {length,at} = edge([a,b],0)
    for (let j=0;j<n;j++) {
      const u = length*j/n, r = length*(j+1)/n
      for (const low of [y,0,4.08]) {
        m.wall(at(u+.31,.07),at(r-.31,.07),low+.18,low+3.5,trim,'glass',1.7)
        m.beam(at(u,.38),at(r,.38),low+3.36,low+3.56,.84,dark)
        m.beam(at(u,.77),at(r,.77),low+3.31,low+3.35,.048,'#ead0a4')
      }
      for (const x of [u,r]) {
        m.beam(at(x,.04),at(x,.67),y,8.5,.76,dark)
        m.beam(at(x,.67),at(x,1.58),y,4.25,.92,trim)
      }
    }
    m.beam(at(0,.97),at(length,.97),3.14,4.23,1.13,trim)
    m.beam(at(0,.21),at(length,.21),8.23,8.58,.82,dark)
  }
  for (const x of [460.1,473,486,500.8]) {
    m.hedge([x,601],[x+3.55,601],y,.82,true)
    m.tree([x+.66,602],2.36,2,y)
  }
}

function south(m) {
  const y = level.south, points = courts.south
  const cut = points.findIndex(p=>p[0]===447.2)
  for (let i=2;i<points.length-5;i++) {
    const a = points[i], b = points[i+1]
    if (i===cut) m.facility('주차장 입구 1',()=>tunnel(m,b,a,y,1))
    else if (i===3) m.facility('상가 주차장 입구',()=>tunnel(m,b,a,y,''))
    else if (i===2) retaining(m,[457.8,545],b,y)
    else retaining(m,a,b,y)
  }
  retaining(m,[415.2,520.6],[415.2,596],y)
  m.wall([415.2,596],[395,596],y,0,stone,'tile')
  m.wall([395,596],[395,606],y,0,stone,'tile')
  m.floor([[427.8,606],[427.8,530.6],[433,530.6],[434.4,515],[447.2,515],[447.2,524],
    [457.8,527.3],[457.8,534.1],[449,534.1],[438.9,545],[438.9,561],[443.8,573],[443.8,606]],y+.018,asphalt,'asphalt')
  m.floor(arc(441.6,529.8,12.35,12.35).slice(0,-1),y+.023,asphalt,'asphalt')
  m.solid(arc(440.4,529.8,7.15,7.15).slice(0,-1),y,y+.26,stone,'#80a060')
  for (const p of arc(440.4,529.8,6.1,6.1,0,350,36)) m.shrub(p,y+.26,.79,'#558245',.89)
  m.tree([437.1,529.7],1.7,0,y+.26)
  m.hedge([441,529],[443.9,532],y+.27,1.41,true)
  const dashes = arc(440.4,529.8,9.8,9.8,0,360,32)
  for (let i=1;i<dashes.length;i+=2) if (i<21 || i>28)
    m.beam(dashes[i-1],dashes[i],y+.034,y+.045,.16,trim)
  for (const [x,z] of [[443,530],[441,533],[439,526]]) m.hedge([x-1.7,z],[x+1.7,z],y+.27,.9,true)
  // The adjacent emergency approach climbs from the B1 apron to grade.
  m.beam([421.5,606],[421.5,582],y-.04,y+.02,10.6,asphalt,0,'asphalt')
  m.beam([421.5,582],[421.5,520.6],y-.36,y+.02,10.6,asphalt,-y,'asphalt')
  for (const x of [415.8,427.2]) {
    m.beam([x,582],[x,520.6],y-.6,y+.43,.85,stone,-y)
    m.rail([x,582],[x,520.6],y+.43,-y,.75)
  }
  m.face([[427.7,582],[427.7,520.6],[427.7,520.6],[427.7,582]],[y,y,.3,y+.31],stone)
  m.wall([415.2,520.6],[427.8,520.6],y,0,stone)
  lane(m,[435.1,606],[435.1,541],y)
  for (const x of [428.3,443.2]) m.beam([x,606],[x,575],y+.029,y+.04,.17,trim)
  for (let z=552;z<606;z+=5) m.beam([431.1,z],[431.1,z+2.42],y+.03,y+.04,.14,trim)
  crossing(m,[416.2,602.7],[443.4,602.7],y,3.9)
  m.facility('어린이 버스 승하차 구역 1',()=>pickup(m,[444.98,582.2],[444.98,591.04],y))
  m.facility('어린이 버스 승하차 구역 2',()=>pickup(m,[444.98,591.04],[444.98,599.88],y))
  m.facility('경비실 1 · 셔틀스테이션 1',()=>{
    booth(m,441.9,556.7,y)
    m.sign([439.73,559.69],[439.73,553.7],y+.21,y+.75,'셔틀스테이션 1')
  })
  for (const x of [445,451]) {
    m.hedge([x,549],[x,567],y,.83,true)
    for (const z of [552,560,566]) m.tree([x,z],2.35,2,y)
  }
  elevator(m,1,y,-1)
  m.facility('근린생활시설 1',()=>retail(m))
  portico(m,[[398,598.6],[414.5,598.6],[457.8,598.6]],y,4.24,3.5)
  for (let x=400.1;x<414;x+=2.55)
    m.box(x,596.4,x+.94,598.12,y,3.06,trim,stone,'tile')
  m.box(396,600,413.9,603,y,y+1.75,'#766f63',stone,'tile')
  m.sign([398,603.05],[412,603.05],y+.42,y+1.55,brand)
  m.hedge([396.6,601.3],[413,601.3],y+1.75,.6,true)
  m.hedge([396,604.8],[412.8,604.8],y,.55)
  m.hedge([448.7,604],[454,604],y,.81,true)
  for (const x of [450,454.4]) m.tree([x,603],2.7,0,y)
  for (let i=0;i<3;i++) m.tree([404+4*i,594.6],2,i,0)
  // The public crossing and short approach through the park strip.
  m.box(384,606,517,627,-6.64,y-.013,stone,'#95ae74')
  m.floor(rectangle(384,606,517,610.6),y,trim,'paver')
  m.floor(rectangle(384,621,517,627),y,trim,'paver')
  m.floor(rectangle(413,606,448,627),y,trim,'paver')
  m.floor([[415.8,606],[415.8,627],[443.8,627],[443.8,606]],y+.018,asphalt,'asphalt')
  lane(m,[435.1,606],[435.1,627],y)
  for (const x of [420.7,427.5,431.1]) {
    for (const z of [606,613,620]) m.beam([x,z],[x,z+3.5],y+.033,y+.04,.17,trim)
  }
  for (const [a,b] of [[384,412],[449,517]]) {
    m.hedge([a+1,611.4],[b-1,611.4],y,.93,true)
    m.hedge([a+1,619],[b-1,619],y,1.3)
    for (let i=a+6;i<b;i+=7.7) if (i<396 || i>413) m.tree([i,615.5],2.3,i%3===1?2:1,y)
  }
}

function east(m) {
  const y = level.east, points = courts.east
  for (let i=0;i<points.length-2;i++) {
    const a = points[i], b = points[i+1]
    if (i===8) m.facility('주차장 입구 2',()=>tunnel(m,b,a,y,2))
    else if (i!==4 && i!==6) retaining(m,a,b,y)
  }
  m.floor([[894.5,482.2],[921,482.2],[936,482.8],[936,489],[934.4,498.1],[894.5,499.4]],y+.018,asphalt,'asphalt')
  m.floor([[924,472],[931.3,470],[936,477],[936,482.82],[921,482.2]],y+.022,asphalt,'asphalt')
  lane(m,[935.3,490.5],[895.3,490.5],y)
  // Four outdoor retail bays beside the crosswalk (one accessible).
  m.floor(rectangle(901.1,498.8,924.8,524.5),y+.021,asphalt,'asphalt')
  crossing(m,[907.5,501.4],[918,501.4],y)
  m.facility('상가 옥외 주차장',()=>parking(m,fixtures.outdoor,y+.045))
  for (const z of [506.56,509.63,512.69,516.17])
    m.beam([923.8,z-1.08],[923.8,z+1.08],y+.046,y+.2,.39,metal)
  m.floor([[909,482],[914,479],[920,479],[924,482]],y+.055,'#82a456')
  m.hedge([913,481],[920.5,481],y+.05,.73,true)
  m.facility('경비실 2 · 셔틀스테이션 2',()=>{
    booth(m,899.1,478.4,y,true)
    m.sign([902.58,480.38],[902.58,476.42],y+.2,y+.7,'셔틀스테이션 2')
  })
  m.facility('어린이 버스 승하차 구역 3',()=>pickup(m,[909.54,476.5],[918.44,476.5],y))
  m.facility('외부 계단 7',()=>m.stairs([916.3,467.1],[894.5,461.2],6.5,y,0,22,2,true))
  // Emergency ramp curving up behind external stair 7.
  const ramp = [
    [[924,472],[931.3,470],y+.025],[[920.6,464],[927.5,468],-2.14],
    [[914.8,459.2],[919,455],-1.26],[[907,457.4],[907,449.8],-.65],
    [[885.6,457.4],[885.6,449.8],.018],
  ]
  for (let i=1;i<ramp.length;i++) {
    const [a,b,h] = ramp[i-1], [c,d,t] = ramp[i]
    m.face([a,b,d,c],[h,h,t,t],asphalt,'asphalt',[[0,0],[1,0],[1,1],[0,1]])
    m.face([a,c,c,a],[y,y,t,h],stone)
    m.beam(a,c,h-.33,h+.31,.35,stone,t-h)
  }
  m.wall([885.6,449.8],[885.6,457.4],y,0,stone)
  m.wall([894.5,457.4],[894.5,465.4],y,0,stone)
  m.hedge([898,468],[910,470.2],y,.9,true)
  m.hedge([915,471],[920.6,470],y,.92)
  m.tree([919.4,470],2.5,0,y)
  elevator(m,2,y,1)
  portico(m,[[897.1,504],[897.1,500.4],[897.1,481.6],[897.1,475.8]],y,4.81)
  m.sign([898.4,498.6],[898.4,483.5],3.72,4.67,brand,'#433f3a')
  m.facility('근린생활시설 3',()=>{
    m.wall([900.2,501],[900.2,524.8],y+.21,-.39,trim,'glass',5)
    m.beam([900.1,501],[900.1,524.8],-.5,.02,1.31,dark)
  })
}

function north(m) {
  const y = level.north, points = courts.north
  for (let i=0;i<points.length-1;i++) {
    const a = points[i], b = points[i+1]
    if (i===6) m.facility('주차장 입구 3',()=>tunnel(m,b,a,y,3))
    else if (i===3) m.wall(a,b,y,0,stone)
    else retaining(m,a,b,y)
  }
  m.floor([[556.5,340.4],[557,328],[565,309.65],[580,310.6],[573.5,330],[572.5,340.4]],y+.016,asphalt,'asphalt')
  lane(m,[572.4,309.65],[564.5,332],y)
  lane(m,[564.5,332],[564.5,340.4],y)
  crossing(m,[554,324.6],[554,331.4],y)
  m.solid(arc(579.1,326.7,4.5,4.88).slice(0,-1),y,y+.23,stone,'#8bac68')
  m.hedge([577,324.6],[580,329],y+.24,.86,true)
  m.tree([580,326],3.2,0,y+.23)
  m.hedge([540.8,313.6],[551.4,313.6],y,.9)
  m.hedge([541,315],[541,332],y,.89,true)
  for (const [x,z] of [[542,316],[542,322],[550,314]]) m.tree([x,z],2.7,2,y)
  // A broad open stair beside the B1 sentry box. Its upper part
  // continues into the notch below 223, not into the vehicle lanes.
  m.facility('외부 계단 8',()=>m.stairs([545,335],[545,350.1],11.76,y,0,34,3,true))
  m.facility('경비실 3 · 셔틀스테이션 3',()=>{
    booth(m,553.2,335.1,y)
    m.sign([555.3,331.62],[551.1,331.62],y+.18,y+.74,'셔틀스테이션 3')
  })
  m.facility('어린이 버스 승하차 구역 4',()=>pickup(m,[577.05,334.29],[585.94,334.29],y))
  m.facility('어린이 버스 승하차 구역 5',()=>pickup(m,[590.38,332.37],[590.38,323.5],y))
  m.facility('어린이 승하차 구역 6',()=>m.marking([571.22,316.14],[573.87,317.08],y+.068,1.05,'승하차'))
  m.wall([591.9,340.26],[574,340.26],y+.12,-1.86,trim,'glass',3.2)
  m.beam([592,340.1],[574,340.1],-2.13,-1.65,1.42,dark)
  elevator(m,3,y,-1)
  portico(m,[[591,337.5],[581.5,337.5],[573.4,337.5],[555.7,337.5],[550.6,337.5]],y,4.14,2.33)
  m.sign([572.4,336.28],[556.8,336.28],3.02,4.02,brand,'#453f39')
  const turn = arc(550.6,326.6,11.5,10.9,90,180,14)
  for (let i=1;i<turn.length;i++) {
    m.beam(turn[i-1],turn[i],2.9,4.14,2.32,trim)
    m.beam(turn[i-1],turn[i],2.82,2.91,.24,'#fadd99')
  }
  portico(m,[[539.1,326.6],[539.1,319],[539.1,312.6]],y,4.14,2.32)
  for (const [x,z] of [turn[8],turn[12]]) m.box(x-.55,z-.55,x+.55,z+.55,y,4.13,trim,stone,'tile')
}

export function entrances(m) {
  m.facility('주출입구 1',()=>south(m))
  m.facility('주출입구 2',()=>east(m))
  m.facility('주출입구 3',()=>north(m))
}
