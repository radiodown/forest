import { ceilingHeightFor } from '../plan/ceilingLayout.js'
import { applianceParts } from './applianceParts.js'
import { paint as p } from './geometry.js'

const glass=['#111216','deviceGlass'], silver=['#b8b7b4','satin']
const shadow='#242427', etch='#535459'

// Small stencil lettering visible on the black glass and metal in 84A.
// Use the same surface coordinates as the power and timer symbols.
function lettering({line,ring},word,u,y,height) {
  let left=u-height*(word.length-1)*.65
  const half=height/2, stroke=height*.14
  for (const ch of word) {
    const bar=(x,h,dx,dh)=>line(left+x*half,y+h*half,dx*half,dh*half,stroke)
    if (ch==='O') ring(left,y,half,stroke)
    if (ch==='I') bar(0,-1,0,2)
    if (ch==='H') {
      for (const x of [-.8,.8]) bar(x,-1,0,2)
      bar(-.8,0,1.6,0)
    }
    if (ch==='D' || ch==='S') {
      const path=ch==='D'?[[-.8,-1],[-.8,1],[.25,1],[.8,.45],[.8,-.45],[.25,-1],[-.8,-1]]:
        [[.7,.85],[.25,1],[-.45,1],[-.8,.65],[-.8,.3],[.8,-.3],[.8,-.65],[.45,-1],[-.25,-1],[-.7,-.85]]
      for (let i=1;i<path.length;i++) {
        const [x,h]=path[i-1]
        bar(x,h,path[i][0]-x,path[i][1]-h)
      }
    }
    left+=height*1.3
  }
}

// Both 14-place models accept the same furniture panel. The DIE6PT adds
// hot-air drying, with its option key on the shared stainless fascia.
export function dishwasherFront(base,{run,offset,width,model},finish,mirrored) {
  const {vertical,side,start,face}=run
  const center=start+offset+width/2
  const {box,ink}=applianceParts(base,{vertical,side,x:vertical?face:center,z:vertical?center:face,
    right:(vertical?-side:side)*(mirrored?-1:1)})
  const w=width-6
  box(0,3,80,width-2,4,783,shadow)
  box(0,13,83,w,16,627,finish,2)
  box(0,12,708,w,14,5,p.nickel)
  box(0,6,713,w,2,51,p.graphite)
  box(0,13,759,w,16,6,p.deviceEdge,1)
  box(0,13,765,w,16,78,silver,2)
  box(0,10,843,w,11,12,p.deviceEdge,1)
  const fascia=ink(21.6,etch)
  const {line,dot,ring,power}=fascia
  lettering(fascia,'DIOS',0,803,9)
  power(-250,803,5)
  // Cycle keys, hidden handle recess, option keys and the dark readout.
  for (let i=0;i<6;i++) {
    const u=-208+i*33
    ring(u,807,3)
    line(u-7,798,14,0,1.6)
  }
  for (let i=0;i<(model==='DIE6PT'?5:4);i++) {
    const u=73+i*29
    dot(u,810,1.8)
    line(u-6,802,12,0,2)
    line(u-4,798,8,0)
  }
  box(237,21.5,793,52,1.5,20,glass,1)
  box(237,22.5,795,48,1,16,'#29282a')
}

function touchControls(ink,offset,y) {
  const {line,ring,power,dot}=ink
  ring(offset-95,y,6,1.3)
  line(offset-95,y,0,4)
  line(offset-95,y,3,-2)
  for (let i=0;i<10;i++) {
    const u=offset-68+i*15
    line(u-4,y-5,8,0,1.3)
    line(u,y-1,0,3+i*.5,1.7)
  }
  for (const u of [-83,83]) line(offset+u-4,y,8,0,1.3)
  line(offset+83,y-4,0,8,1.3)
  power(offset+110,y,6)
  for (const u of [-27,0,27]) {
    ring(offset+u,y+21,5)
    dot(offset+u,y+21,2)
  }
}

export function electricCooktop(base,plan) {
  const {cooking}=plan.installation
  const {hob:{width:w,depth:d}}=cooking
  const {box,ink}=applianceParts(base,cooking)
  const white=plan.selection.cooktop==='white', hybrid=plan.selection.cooktop==='hybrid'
  const panel=[white?'#f6f5f2':'#111217','applianceGlass']
  const color=white?'#989695':'#868888'
  // A bevel leaves a slim polished line around the edge of the glass.
  box(0,0,908,w,d,4,white?'#c5c4c1':'#3a3b3e',2)
  box(0,0,911,w-4,d-4,4,panel,2)
  if (white) {
    box(0,d/2-40,915,w-5,75,1,'#e6e2dc')
    box(0,d/2-78,915,w-5,2,1,'#96938e')
  }
  const printing=ink(915.6,color,true)
  // The radiant plate is the rear left zone only. Induction zones have
  // crosshairs, with a subtle vertical stroke on the all-induction glass.
  const fine=ink(915.5,white?'#d5d3cf':'#47484b',true)
  for (const [u,y,r] of [[-150,134,79],[-150,-79,91],[125,22,109]]) {
    if (hybrid && y===134) {
      printing.ring(u,y,r,1.7)
      fine.ring(u,y,r-5,1)
      continue
    }
    printing.line(u-r,y,2*r,0,1.3)
    const cross=hybrid?printing:fine
    cross.line(u,y-r,0,2*r,1.1)
    for (const sign of [-1,1]) printing.line(u+sign*r,y-3,0,6)
  }
  const ui=ink(916.6,white?'#716e69':'#abadaf',true)
  touchControls(ui,hybrid?116:6,-222)
  lettering(ui,'DIOS',hybrid?0:-121,-242,9)
  if (hybrid) for (const [u,y] of [[-150,-205],[125,-117]]) fine.line(u-46,y,92,0,3)
  ui.ring(-252,-224,7,1.3)
  ui.line(-252,-221,0,-6)
  ui.line(-252,-227,4,0)
  for (let i=0;i<3;i++) ui.line(196+i*21,231,16,0,1.8)
  builtInOven(base,cooking)
}

// The standard NQ36A6555CK stays under the electric hob. The 84A tour
// shows two dials, six keys, a long black pull and a glazed drop-down door.
function builtInOven(base,cooking) {
  const {face,x,z,vertical}=cooking
  const {box,dial,ink}=applianceParts(base,{...cooking,x:vertical?face:x,z:vertical?z:face})
  box(0,9,337,598,12,458,'#242327',3)
  box(0,17,339,594,7,334,glass,2)
  box(0,21,385,492,1.5,225,['#202328','deviceGlass'])
  box(0,17,678,594,7,115,glass,2)
  for (const u of [-137,137]) box(u,39,637,16,39,18,'#202124',3)
  box(0,59,628,341,21,26,'#202126',4)
  box(0,68,646,335,4,3,p.graphite)
  const {line,dot}=ink(21.4,'#999b9e')
  box(0,21,726,172,2,41,['#202126','deviceGlass'])
  for (const u of [-130,130]) {
    dial(u,20,734,28,6,p.graphite)
    dial(u,26,734,24,23,'#202126',23)
    dial(u,49,734,21,1.6,glass)
    box(u,51,746,1.7,1,7,p.steel)
    for (let i=-3;i<=3;i++) dot(u+Math.sin(i*.63)*36,734+Math.cos(i*.63)*36,1.6)
  }
  for (let i=0;i<6;i++) {
    const u=-70+i*28
    dial(u,21,701,9,3,'#383a40')
    line(u-6,716,12,0,1.5)
  }
  for (const h of [701,748]) dial(180,21,h,10,4,p.device)
}

export function independentHood(upper,plan,f) {
  const {cooking}=plan.installation
  const {width:w,depth:d}=cooking.hood
  const {box,ink}=applianceParts(upper,cooking)
  const top=ceilingHeightFor(plan)
  const metal=f.hood
  box(0,0,1550,w,d,top-1554,metal,5)
  box(0,0,top-24,w+3,d+3,21,metal,2)
  box(0,0,1545,w-12,d-12,6,p.graphite)
  // HOOD-I has two removable rectangular slatted grease filters.
  const span=w/2-29
  for (const u of [-w/4,w/4]) {
    box(u,0,1542,span+6,d-33,6,p.nickel)
    box(u,0,1540,span-6,d-47,4,'#393938')
    const n=Math.floor(span/20), step=(span-12)/n
    for (let i=0;i<n;i++) box(u+(i-(n-1)/2)*step,0,1538,step*.62,d-54,4,silver)
    box(u,0,1536,span-4,8,5,p.nickel)
    const latch=u+Math.sign(u)*(span/2-46)
    box(latch,0,1534,49,36,7,metal,3)
    box(latch,0,1533,27,18,3,shadow,1)
  }
  box(0,0,1538,25,d-11,12,metal)
  for (const u of [-1,1]) box(u*(w/2-12),0,1537,9,d-44,10,p.led)
  box(0,d/2,1600,151,2,29,p.nickel,1)
  box(0,d/2+1,1601,149,1,27,metal)
  for (const u of [-25,0,25]) box(u,d/2+2,1612,22,1,5,glass)
  lettering(ink(d/2+.6,'#66645f'),'HOOD I',0,1658,11)
  const {line,power}=ink(d/2+2.6,'#464545')
  for (const u of [-54,47]) line(u-4,1614,8,0,1.6)
  line(47,1610,0,8,1.6)
  power(63,1614,5)
}
