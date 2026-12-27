import { Matrix4 } from 'three'

// Tables other than LISABO. Sizes and clearances from the dimension
// drawings of IKEA Korea; board thicknesses are what is left between them.

// 450 high, the shelf 200 above the floor.
export const lack=(w,d)=>(s,{board})=>{
  const leg=50, top=46, z=d/2-leg/2, x=w/2-leg/2
  s.box([0,450-top/2,0],[w,top,d],board,{grain:0,cuts:[12,1,8]})
  for (const u of [-1,1]) for (const v of [-1,1]) {
    s.box([u*x,(450-top)/2,v*z],[leg,450-top,leg],board,{grain:1,cuts:[1,4,1]})
    s.solid([u*x,202,v*z],[leg,404,leg])
  }
  s.box([0,204,0],[w-14,9,d-14],board,{grain:0,cuts:[12,1,8]})
  s.solid([0,425,0],[w,50,d])
  s.solid([0,204,0],[w-20,20,d-20])
  s.block(0,0,w,d)
}

// Two planks of 2200 on closed frames whose outer distance is 1820.
export function moerbylanga(s,{board}) {
  const w=2200, d=1000, top=28, y=740-top/2
  for (const z of [-1,1]) s.box([0,y,z*(d/4+1.5)],[w,top,d/2-3],board,{grain:0,bevel:1.6,cuts:[16,1,6]})
  for (const x of [-1,1]) {
    const at=x*(910-30)
    for (const z of [-1,1]) s.box([at,350,z*(435-46)],[60,700,92],board,{grain:1,cuts:[1,6,1]})
    s.box([at,34,0],[60,68,686],board,{grain:2})
    s.box([at,666,0],[60,68,686],board,{grain:2})
    s.box([at,706,0],[70,12,820],board,{grain:2})
    // End grain of the finger joints at the corners.
    for (const z of [-1,1]) for (const low of [4,636]) for (let i=0;i<3;i++)
      s.box([at+(i-1)*20,low+30,z*435],[9,58,1.2],['#3a2419','timber'],{grain:1,bevel:.3})
    s.solid([at,350,389],[60,700,92]); s.solid([at,350,-389],[60,700,92])
    s.solid([at,34,0],[60,68,800]); s.solid([at,675,0],[60,50,800])
  }
  s.box([0,703,0],[1700,18,90],board,{grain:0})
  s.solid([0,725,0],[w,50,d])
  s.block(0,0,w,d)
}

// DOCKSTA. Top 1030 across with 730 clear below it, base 600 across.
// The flares and the joints between the covers follow the photos.
export function docksta(s,{top,frame}) {
  s.lathe([[0,730],[513,730],[514.6,730.6],[515,732],[515,748],[514.6,749.4],[513,750],[0,750]],top,{segments:96})
  // Rolled foot, hollow waist and the bell under the mounting plate.
  s.lathe([[0,0],[284,0],[295,1.5],[299,4],[300,7],[299,10],[295,13],
    [278,16],[250,19],[215,24],[182,31],[156,39],[132,49],[111,61],[93,75],[77,91],[64,110],[53,130],
    [51,135],[49,135.5],[49,137],[50.5,137.5],[45,151],[39,170],[34.5,190],[31.5,213],[30,240],
    [30,288],[31.5,365],[31,366],[31.6,367],[35,490],[38.5,570],[41,604],[45,634],[48,647],
    [47,648],[47,649],[48.5,649.5],[53,666],[60,682],[69,696],[81,707],[95,715],[114,721],
    [124,722],[124,726],[0,726]],frame,{segments:64})
  s.lathe([[0,724],[157,724],[160,726],[160,730],[0,730]],frame,{segments:64})
  for (let i=0;i<6;i++) {
    const a=i*Math.PI/3, x=142*Math.cos(a), z=142*Math.sin(a)
    s.rod([x,721,z],[x,725,z],6,['#aba9a4','satin'],{round:1,segments:10})
  }
  // Approximate the circular rim in the room's rectangular shadow grid.
  for (const [z,w,d] of [[0,990,400],[-300,800,200],[300,800,200],[-445,440,90],[445,440,90]]) {
    s.solid([0,740,z],[w,24,d])
    s.block(0,z,w,d)
  }
  s.solid([0,14,0],[490,28,490]); s.solid([0,75,0],[155,105,155])
  s.solid([0,395,0],[70,550,70]); s.solid([0,695,0],[150,65,150])
}

// Top 700 across, tray 650 across with 60 mm below and 225 above it.
export function borgeby(s,{wood,leg=wood}) {
  const flat=(x,y,z)=>[z*.001+.02,x*.001]
  s.lathe([[0,413],[338,413],[340,414],[341.5,419],[343,420],[348,420],[350,418],[350,389],[348,386.5],[330,386],[0,386]].toReversed(),wood,{segments:72,uv:flat})
  const wall=(x,y,z)=>[.3+y*.001,Math.atan2(z,x)*.33]
  s.lathe([[0,70],[317,70]].toReversed(),wood,{segments:64,uv:flat})
  s.lathe([[317,70],[317,160],[318.5,161],[323.5,161],[325,160],[325,62],[323,60]].toReversed(),wood,{segments:72,uv:wall})
  s.lathe([[323,60],[0,60]].toReversed(),wood,{segments:48,uv:flat})
  for (let i=0;i<4;i++) {
    const a=(i+.5)*Math.PI/2, turn=new Matrix4().makeRotationY(a)
    // Bent from under the top down to the floor.
    const path=[[250,378],[285,378],[312,371],[329,352],[333.5,325],[333.5,160],[333.5,6]]
    s.bent(path,0,58,14,leg,{steps:26,edge:3,matrix:turn,smooth:.4})
    const [u,v]=[Math.sin(a)*333.5,Math.cos(a)*333.5]
    s.rod([u,0,v],[u,8,v],8,['#1b1b1b','rubber'],{segments:12})
    s.solid([u,190,v],[56,380,56])
  }
  s.solid([0,403,0],[610,34,610]); s.solid([0,110,0],[560,100,560])
  s.block(0,0,620,620)
}

// A tray of 450 on a folding frame, 530 high.
export function gladom(s,{metal}) {
  const r=225, floor=496
  s.lathe([[0,floor-2],[r-6,floor-2],[r-1,floor+2],[r,floor+6],[r,529],[r-1.4,530],[r-3,529],[r-4,floor+7],[r-9,floor+1.5],[0,floor+1.5]],metal,{segments:72})
  const at=a=>[Math.cos(a)*(r+4),Math.sin(a)*(r+4)]
  for (let i=0;i<4;i++) {
    const [x,z]=at((i+.5)*Math.PI/2)
    s.rod([x,0,z],[x,522,z],8,metal,{segments:16,round:1.6})
    s.rod([x,480,z],[x*.97,480,z*.97],4,metal,{segments:8})
    s.solid([x,260,z],[30,520,30])
    if (i<2) {
      s.rod([x,58+i*7,z],[-x,58+i*7,-z],5,metal,{segments:10})
      s.rod([x*.97,478,z*.97],[-x*.97,478,-z*.97],5,metal,{segments:10})
    }
  }
  s.rod([0,54,0],[0,72,0],7,metal,{segments:12,round:1})
  s.tube(Array.from({length:20},(_,i)=>{ const a=i/20*Math.PI*2; return [Math.cos(a)*200,484,Math.sin(a)*200] }),4,metal,{closed:true,steps:64})
  s.solid([0,512,0],[400,34,400])
  s.block(0,0,400,400)
}

// 1400 x 750 x 740: a sheet of quartz, chamfered from below, on a bamboo
// frame whose legs lean out to the edge of the top.
export function stenared(s,{stone,wood}) {
  const [w,d,h]=[1400,750,740], under=h-13
  s.slab(w,d,26,[[h,1.4],[h-1.4,0],[h-6,0],[under,12]],stone)
  const [x,z]=[w/2-94,d/2-78]
  for (const u of [-1,1]) for (const v of [-1,1]) {
    // [middle, half width, half depth, how much of each corner is cut off]
    const ring=(y,cx,cz,a,b,e)=>[[a-e,b],[-a+e,b],[-a,b-e],[-a,-b+e],[-a+e,-b],[a-e,-b],[a,-b+e],[a,b-e]].map(([p,q])=>[u*cx+p,y,v*cz+q])
    s.loft([ring(0,w/2-26,d/2-25,14,14,6),ring(8,w/2-26,d/2-25,17,17,6),ring(under-70,x+7,z+6,26,22,6),ring(under,x,z,28,23,5)],wood)
    s.solid([u*(x+30),360,v*(z+25)],[60,720,60])
  }
  for (const v of [-1,1]) s.box([0,under-33,v*(z+3)],[2*x-40,64,20],wood,{grain:0,cuts:[8,1,1]})
  for (const u of [-1,1]) s.box([u*(x+3),under-33,0],[20,64,2*z-36],wood,{grain:2,cuts:[1,1,5]})
  s.solid([0,h-25,0],[w,50,d])
  s.block(0,0,w,d)
}

// 970 across and 380 high. The rim is 70 high and holds the glass 10 mm
// below its edge; two arched boards cross under it.
export function stockholm(s,{wood}) {
  const r=485, h=380, low=310, glass=h-10, foot=[467,407]
  const wall=(x,y,z)=>[.3+y*.001,Math.atan2(z,x)*r*.001]
  s.lathe([[r-19,glass],[r-19,h-1.5],[r-17.5,h],[r-1.5,h],[r,h-1.5],[r,low+1.5],[r-1.5,low],[r-24,low],[r-25,low+1],[r-25,glass-6],[r-19,glass-6],[r-19,glass]].toReversed(),wood,{segments:80,uv:wall})
  s.pane(glass,r-18)
  const half=(from,rise)=>{
    const line=[[from,glass-6],[foot[0]-8,glass-6],[foot[0]-8,3]], n=22
    for (let i=0;i<=n;i++) {
      const a=i/n*Math.acos(from/foot[1])
      line.push([foot[1]*Math.cos(a),3+rise*Math.sin(a)])
    }
    return line
  }
  for (const turn of [0,1,2,3]) {
    // One board runs through, the other one is halved around it.
    s.plate(half(turn%2 ? 12.5 : 0,332),25,wood,{matrix:new Matrix4().makeRotationY(turn*Math.PI/2),uv:(x,y)=>[x*.001+turn*.3,y*.001]})
    const [x,z]=[Math.cos(turn*Math.PI/2),-Math.sin(turn*Math.PI/2)]
    s.box([x*433,1.5,z*433],[x ? 48 : 18,3,x ? 18 : 48],['#cfc8bb','rubber'],{bevel:.6})
    s.solid([x*425,170,z*425],[x ? 90 : 50,340,x ? 50 : 90])
    s.solid([x*290,290,z*290],[x ? 190 : 50,130,x ? 50 : 190])
  }
  s.block(0,0,860,860)
}

// 805 x 305 x 520, to look at from both sides: a long shelf at 180 on a
// short and a tall end, a divider 530 from the tall one, and a top.
export function holmerud(s,{board}) {
  const [w,d,h]=[805,305,520], t=15, left=-w/2, inner=left+t+530
  s.box([0,h-t/2,0],[w,t,d],board,{grain:0,cuts:[8,1,4]})
  s.box([left+t/2,(h-t)/2,0],[t,h-t,d-1],board,{grain:1,cuts:[1,5,4]})
  s.box([left+t+(w-t)/2,180-t/2,0],[w-t,t,d-1],board,{grain:0,cuts:[8,1,4]})
  s.box([w/2-t/2,(180-t)/2,0],[t,180-t,d-1],board,{grain:1,cuts:[1,2,4]})
  s.box([inner+t/2,(180+h-t)/2,0],[t,h-t-180,d-2],board,{grain:1,cuts:[1,4,4]})
  s.box([inner+t+30,(180+h-t)/2,0],[60,h-t-180,t],board,{grain:1,cuts:[1,4,1]})
  s.box([left+t+265,h-t-105-t/2,0],[530,t,d-4],board,{grain:0,cuts:[6,1,4]})
  s.box([0,117,0],[w-2*t,95,t],board,{grain:0,cuts:[8,1,1]})
  s.solid([0,h-10,0],[w,50,d]); s.solid([0,160,0],[w,50,d]); s.solid([left+280,390,0],[530,50,d])
  s.solid([left+25,h/2,0],[50,h,d]); s.solid([w/2-25,90,0],[50,180,d]); s.solid([inner,350,0],[50,320,d])
  s.block(0,0,w,d)
}
