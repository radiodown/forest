import { Matrix4 } from 'three'

// Shelves and cabinets. Outer sizes, openings and clearances follow the
// dimension drawings of IKEA Korea. Board thicknesses are what is left over
// between them. Handles and gaps are estimated from the product photographs.
const gap=['#141414','rubber']

// 280 deep; inner width 40 less than the outer; lowest shelf at 90 mm.
// The tall ones have a fixed shelf with 940 mm above it.
export const billy=(w,h)=>(s,{board,back=board})=>{
  const side=20, shelf=18, inner=w-2*side, front=140
  for (const x of [-1,1]) s.box([x*(w-side)/2,h/2,0],[side,h,280],board,{grain:1,cuts:[1,16,4]})
  s.box([0,h/2+36,-front+6],[inner,h-88,5],back,{grain:1,cuts:[8,18,1]})
  const plank=(y,d=260)=>s.box([0,y,front-d/2-(d<270 ? 4 : 0)],[inner,shelf,d],board,{grain:0,cuts:[8,1,5]})
  plank(90-shelf/2,270)
  plank(h-shelf/2,276)
  s.box([0,36,front-24],[inner,72,16],board,{grain:0})
  const fixed=h>1500 ? h-shelf-940-shelf/2 : null
  const spans=fixed ? [[90,fixed-9],[fixed+9,h-shelf]] : [[90,h-shelf]]
  if (fixed) plank(fixed)
  for (const [low,high] of spans) for (const k of [1,2]) plank(low+(high-low)*k/3)
  s.solid([0,h/2,-front+20],[w,h,40])
  for (const x of [-1,1]) s.solid([x*(w-side)/2,h/2,0],[50,h,280])
  for (let y=60;y<h;y+=(h-60)/(h>1500 ? 6 : 3)) s.solid([0,y,0],[w,50,280])
  s.block(0,0,w,280)
}

// Openings of 335 mm, 15 mm between them and 40 mm around: 765, 1115, 1465.
// The shelves run through and the uprights stand between them. A unit with
// more columns than rows is the same one on its side, turned to the left.
// edge: the colour of the narrow faces, if it is another one. uneven: two of
// the four uprights are off the middle, for openings of 172 and 498.
export const kallax=(columns,rows)=>(s,{board,edge,uneven})=>{
  const lying=columns>rows, [n,m]=lying ? [rows,columns] : [columns,rows]
  const cell=335, thin=15, rim=40, depth=390, step=cell+thin
  const w=n*step-thin+2*rim, h=m*step-thin+2*rim
  // From the middle of the unit that stands upright to where it is.
  const place=([x,y],[a,b,d])=>lying ? [[-y,w/2+x,0],[b,a,d]] : [[x,h/2+y,0],[a,b,d]]
  function plank(at,size,grain,[a,b]) {
    const [[x,y],[p,q,d]]=place(at,size), feet=y-q/2<1 ? 2 : 0
    const cuts=lying ? [b,a,5] : [a,b,5], along=lying ? 1-grain : grain
    const piece=(z,deep,paint,more)=>s.box([x,y+feet/2,z],[p,q-feet,deep],paint,{grain:along,cuts,...more})
    if (!edge) return piece(0,d,board)
    piece(0,d-8,board,{bevel:.4})
    for (const z of [-1,1]) piece(z*(d/2-2),4,edge,{cuts:[1,1,1]})
  }
  const solid=(at,size)=>s.solid(...place(at,size))
  for (const k of [-1,1]) {
    plank([0,k*(h-rim)/2],[w,rim,depth],0,[2*n+1,1])
    plank([k*(w-rim)/2,0],[rim,h-2*rim,depth-1],1,[1,2*m+1])
    solid([k*(w/2-25),0],[50,h,depth])
  }
  for (let j=0;j<=m;j++) {
    const y=h/2-rim-j*step+thin/2
    if (j && j<m) plank([0,y],[w-2*rim,thin,depth-4],0,[3*n,1])
    solid([0,Math.max(25-h/2,Math.min(h/2-25,y))],[w,50,depth])
    if (j<m) for (let i=1;i<n;i++) {
      const x=i*step-thin/2-w/2+rim+(uneven ? [0,-163,163,0][j] : 0), mid=y-thin/2-cell/2
      plank([x,mid],[thin,cell,depth-4],1,[1,4])
      if (uneven) solid([x,mid],[50,cell,depth])
    }
  }
  if (!uneven) for (let i=1;i<n;i++) solid([i*step-thin/2-w/2+rim,0],[50,h,depth])
  const [wide]=place([0,0],[w,h,depth])[1]
  for (const x of [-1,1]) for (const z of [-1,1]) s.box([x*(wide/2-70),1.5,z*150],[80,3,30],gap)
  s.block(0,0,wide,depth)
}

function legs(s,xs,zs,h,size,paint) {
  for (const x of xs) for (const z of zs) s.box([x,h/2,z],[size,h,size],paint,{grain:1})
}

// Openings of 560 x 320, up to a height of h.
function besta(s,cells,h,thick,board) {
  const w=600*cells, d=400, mid=h-thick-160
  for (const y of [mid-160-thick/2,h-thick/2]) s.box([0,y,0],[w,thick,d],board,{grain:0,cuts:[6*cells,1,5]})
  for (let i=0;i<=cells;i++) {
    const end=i===0 ? 1 : i===cells ? -1 : 0
    s.box([(i-cells/2)*600+end*10,mid,0],[end ? 20 : 40,320,d-2],board,{grain:1,cuts:[1,5,6]})
    s.solid([(i-cells/2)*600+end*25,mid,0],[50,320+2*thick,d])
  }
  s.box([0,mid,-d/2+14],[w-30,320,5],board,{grain:0,cuts:[7*cells,5,1]})
  // The cable outlet at the back edge.
  s.box([0,h+.2,-d/2+24],[180,.8,26],['#bdbcb8','matte'],{bevel:.3})
  s.solid([0,mid-160-thick/2,0],[w,50,d]); s.solid([0,h-15,0],[w,50,d]); s.solid([0,mid,-d/2+25],[w,320+2*thick,50])
  s.block(0,0,w,d)
}
// Two of them on legs of 100, each with a shelf.
export function bestaOpen(s,{board,leg=board}) {
  legs(s,[-560,560],[-160,160],100,42,leg)
  besta(s,2,480,30,board)
  for (const x of [-1,1]) s.box([x*300,282,2],[560,20,360],board,{grain:0,cuts:[7,1,5]})
}
// Three of them, almost on the floor.
export function bestaLong(s,{board}) {
  for (const x of [-840,-300,300,840]) for (const z of [-150,165]) s.rod([x,0,z],[x,12,z],19,gap,{segments:16})
  besta(s,3,380,25,board)
}

// Four fronts of 600, 380 high, under a top panel of 22 on legs of 100.
export function bestaDoors(s,{board,front,top=front,leg=board,ribbed}) {
  const w=2400, d=420, low=100, h=500, face=d/2
  legs(s,[-w/2+40,-600,0,600,w/2-40],[d/2-60],low,42,leg)
  legs(s,[-w/2+40,-600,600,w/2-40],[-d/2+40],low,42,leg)
  s.box([0,low+189,-10],[w-1,378,d-22],board,{grain:0,cuts:[12,4,4]})
  s.box([0,h-11,0],[w,22,d],top,{grain:0,cuts:[14,1,4]})
  for (let i=0;i<4;i++) {
    const x=-900+600*i
    s.box([x,low+188,face-11],[597,374,ribbed ? 10 : 18],front,{grain:ribbed ? 1 : 0,cuts:[5,4,1]})
    // Upright ribs over the whole front, 19 mm apart.
    if (ribbed) for (let k=0;k<31;k++) s.box([x-288.5+k*19.23,low+188,face-5],[11.5,374,10],front,{grain:1,bevel:2})
  }
  for (const x of [-600,0,600]) s.box([x,low+188,face-14],[4,374,4],gap)
  s.solid([0,low+200,0],[w,400,d])
  s.block(0,0,w,d)
}

// Three rows of drawers between a plinth and a top. The columns are
// modules of 400 and 800 mm.
export const nordli=columns=>(s,{board})=>{
  const w=columns.reduce((a,b)=>a+b), d=470, h=760, foot=64, top=20
  const face=d/2, tall=(h-foot-top)/3
  s.box([0,foot/2,0],[w,foot-3,d-2],board,{grain:0,cuts:[8,1,3]})
  s.box([0,(h+foot-top)/2,-12],[w-2,h-foot-top,d-24],board,{grain:0,cuts:[2,6,5]})
  s.box([0,h-top/2,0],[w,top,d],board,{grain:0,cuts:[10,1,5]})
  // What shows through the gaps between the fronts.
  s.box([0,(h+foot-top)/2,face-21],[w-8,h-foot-top-2,8],gap)
  let x=-w/2
  for (const c of columns) {
    for (let j=0;j<3;j++) {
      const y=foot+tall*j, grip=c>500 ? 52 : 46, drop=26, high=tall-4
      const [l,r,b,t]=[-c/2+2,c/2-2,y+2,y+2+high]
      s.plate([[l,b],[r,b],[r,t],[grip+6,t],[grip,t-drop],[-grip,t-drop],[-grip-6,t],[l,t]]
        .map(([u,v])=>[u+x+c/2,v]),17,board,{z:face-9,uv:(u,v)=>[v*.001,u*.001+j]})
    }
    x+=c
  }
  s.solid([0,h/2,0],[w,h,d])
  s.block(0,0,w,d)
}

// An open niche 170 high over a drawer with a frosted glass panel.
export function brimnesNightstand(s,{board,glass}) {
  const [w,d,h]=[390,410,530], side=15, face=d/2
  for (const x of [-1,1]) s.box([x*(w-side)/2,(h-18)/2,-3],[side,h-18,d-26],board,{grain:1,cuts:[1,8,5]})
  s.box([0,h-9,0],[w,18,d],board,{grain:0,cuts:[4,1,5]})
  s.box([0,(h+30)/2,-d/2+22],[w-2*side,h-90,5],board,{grain:1,cuts:[4,5,1]})
  s.box([0,h-18-170-8,-6],[w-2*side,16,d-40],board,{grain:0,cuts:[4,1,5]})
  s.box([0,80,-8],[w-2*side,14,d-40],board,{grain:0})
  s.box([0,46,face-52],[w-2*side,56,14],board,{grain:0})
  // The front: a frame of 62 around the glass.
  const low=78, high=h-18-176, mid=(low+high)/2, tall=high-low, z=face-9
  for (const x of [-1,1]) s.box([x*(w/2-33),mid,z],[62,tall,16],board,{grain:1})
  for (const [y,t] of [[low+26,52],[high-33,66]]) s.box([0,y,z],[w-128,t,16],board,{grain:0})
  s.box([0,(low+52+high-66)/2,z-3],[w-126,tall-116,5],glass)
  s.box([0,high-32,face-1],[92,13,14],board,{grain:0,bevel:4})
  s.solid([0,170,0],[w,320,d]); s.solid([0,h-20,0],[w,50,d]); s.solid([0,420,-d/2+25],[w,170,50])
  for (const x of [-1,1]) s.solid([x*(w/2-15),h/2,0],[50,h,d])
  s.block(0,0,w,d)
}

// NORDKISA. The drawing gives 358 x 337 between the posts, 129 and 140
// above the shelves. The grip profile and slat spacing follow the photos.
export function nordkisa(s,{wood}) {
  s.box([0,668.5,0],[400,13,400],wood,{grain:0,cuts:[6,1,6]})
  for (const u of [-1,1]) {
    const x=u*189.5
    for (const z of [-184.25,184.25]) {
      s.rod([x,0,z],[x,4,z],7,gap)
      s.box([x,333,z],[21,658,31.5],wood,{grain:1,cuts:[1,9,1]})
      for (const y of [211,368,526]) {
        s.rod([u*199,y,z],[u*200.2,y,z],4.5,['#c7ad70','satin'],{segments:14})
        s.rod([u*200,y,z],[u*200.4,y,z],1.6,['#73572d','matte'],{segments:6})
      }
      s.solid([x,331,z],[24,662,34])
    }
    s.box([x,645,0],[21,34,337],wood,{grain:2,cuts:[1,1,4]})
    s.box([x,211,0],[21,20,337],wood,{grain:2})
    s.box([0,211,u*189.5],[358,20,21],wood,{grain:0})
    // Both ends of the drawer have a cable notch. The interior is
    // 336 x 377 x 124, with a thin bottom set up in the sides.
    s.box([u*173,446,0],[10,138,377],wood,{grain:2,cuts:[1,3,5]})
    s.plate([[-178,377],[178,377],[178,515],[18,515],[16,514],[15,512],
      [12,492],[11,490],[9,489],[-9,489],[-11,490],[-12,492],[-15,512],[-16,514],[-18,515],[-178,515]],
      10,wood,{z:u*193.5,uv:(x,y)=>[y*.001,x*.001]})
  }
  s.box([0,389,0],[336,4,377],['#d2c6ac','matte'],{bevel:.5})
  for (const y of [368,526]) {
    s.box([0,y,0],[358,14,400],wood,{grain:0,cuts:[6,1,5]})
    for (const x of [-189.5,189.5]) s.box([x,y,0],[21,14,337],wood,{grain:2})
  }
  for (let i=-5;i<=5;i++) s.box([0,210,i*32],[358,7,22],wood,{grain:0,bevel:.8,cuts:[4,1,1]})
  s.solid([0,663,0],[400,24,400]); s.solid([0,447,0],[380,172,396]); s.solid([0,211,0],[380,20,380])
  s.block(0,0,400,400)
}

// 1203 x 410 x 774 with 624 mm of room for the knees, as in the drawing.
export function malmDresser(s,{board,glass}) {
  const [w,d,h]=[1203,410,774], leg=47, face=d/2
  for (const x of [-1,1]) s.box([x*(w-leg)/2,(h-54)/2,0],[leg,h-54,d],board,{grain:1,cuts:[1,8,5]})
  s.box([0,h-30,0],[w,50,d],board,{grain:0,cuts:[10,1,5]})
  s.box([0,h-2.5,0],[w-1,4.6,d-1],glass,{bevel:.8})
  s.box([0,h-103,face-11],[w-2*leg-6,94,18],board,{grain:0,cuts:[8,1,1]})
  s.box([0,h-100,-14],[w-2*leg,88,d-50],board,{grain:0})
  s.box([0,h-55.4,face-12],[w-2*leg,3,20],gap)
  s.solid([0,h-75,0],[w,150,d])
  for (const x of [-1,1]) s.solid([x*(w/2-25),h/2,0],[50,h,d])
  s.block(0,0,w,d)
}

// Three doors in frames, the middle one with a mirror. The table of the
// Korean page rounds to 117 x 50 x 190; the drawing says 1171 x 502 x 1905.
export function brimnesWardrobe(s,{board}) {
  const [w,d,h]=[1171,502,1905], side=18, low=72, high=h-24, face=d/2-26, door=(w-6)/3
  for (const x of [-1,1]) s.box([x*(w/2-side/2-3),(h-18)/2,-22],[side,h-18,d-45],board,{grain:1,cuts:[1,14,5]})
  s.box([0,h-9,-10],[w,18,d-20],board,{grain:0,cuts:[10,1,5]})
  s.box([0,h/2,-d/2+14],[w-40,h-34,5],board,{grain:1,cuts:[6,10,1]})
  s.box([0,35,face-50],[w-2*side-8,66,16],board,{grain:0})
  s.box([0,(low+high)/2,face-23],[w-2*side-6,high-low-2,6],gap)
  for (let i=-1;i<=1;i++) {
    const x=i*(door+.5), mid=(low+high)/2, wide=door-3, stile=i ? 84 : 96, rail=[96,78], z=face-9
    const inner=wide-2*stile, tall=high-low-rail[0]-rail[1], cy=mid+(rail[1]-rail[0])/2
    for (const u of [-1,1]) s.box([x+u*(wide-stile)/2,mid,z],[stile,high-low,18],board,{grain:1,bevel:1.6,cuts:[1,14,1]})
    s.box([x,high-rail[0]/2,z],[inner,rail[0],18],board,{grain:0,bevel:1.6})
    s.box([x,low+rail[1]/2,z],[inner,rail[1],18],board,{grain:0,bevel:1.6})
    if (i) s.box([x,cy,z-3],[inner+2,tall+2,10],board,{grain:1,cuts:[3,12,1]})
    else s.box([x,cy,z+3],[inner+2,tall+2,6],['#dfe5e5','mirror'],{cuts:[2,10,1]})
    // The grips: left and middle door side by side, thicker at one edge.
    const at=x+(i<0 ? 1 : -1)*(wide/2-27)
    s.plate([[-13,0],[13,0],[13,17],[-13,26]].map(([u,v])=>[i<0 ? -u : u,v]),196,board,
      {matrix:new Matrix4().makeTranslation(at,938,face).multiply(new Matrix4().makeRotationX(Math.PI/2))})
  }
  s.solid([0,h/2,0],[w,h,d])
  s.block(0,0,w,d)
}
