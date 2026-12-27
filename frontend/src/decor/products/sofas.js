import { Matrix4 } from 'three'

// KIVIK has its own file. Outer sizes, seats and armrests from the product
// pages of IKEA Korea; everything else is estimated from the photographs.
const wave=(x,y,z,seed)=>Math.sin(x*.0113+seed)*Math.sin(z*.0141+seed*2.3)+.6*Math.sin(x*.023+y*.017+seed*4.1)*Math.sin(z*.019+seed)

// 2180 x 880 x 880, armrests 240 wide, seat 490 deep and 450 high.
export function ektorp(s,{fabric,seam}) {
  const back=-440, front=440, seat=1700, one=seat/3
  // A loose cover down to the floor, with folds that grow towards the hem.
  const hem=(p,half)=>{
    const low=Math.max(0,(half[1]*.4-p.y)/(half[1]*1.4))
    p.z+=(p.z>0 ? 1 : -1)*low*(7+2.2*Math.sin(p.x*.012)+1.6*Math.sin(p.x*.031+1))
  }
  s.soft([0,163,6],[seat+30,322,846],fabric,{r:12,arc:1,inner:[24,5,1],shape:hem})
  s.soft([0,360,back+62],[seat+60,660,122],fabric,{r:44,arc:3,inner:[8,4,1],puff:[0,4,3]})
  for (const side of [-1,1]) {
    const outline=[[1072,2],[1062,110],[1052,230],[1046,350],[1043,430]]
    for (let i=0;i<=20;i++) {
      const a=(-52+267*i/20)*Math.PI/180
      outline.push([974+116*Math.cos(a),538+114*Math.sin(a)])
    }
    outline.push([874,440],[868,330],[866,160],[866,2])
    const mid=[968,330]
    const ring=(z,inset,flare)=>outline.map(([x,y])=>{
      const l=Math.hypot(x-mid[0],y-mid[1]), k=1-inset/l
      const low=Math.max(0,1-y/330)
      const fold=low*(x>970 ? 2.6*Math.sin(z*.014+side) : 0)
      return [side*(mid[0]+(x-mid[0])*k+fold),y<3 ? 2 : mid[1]+(y-mid[1])*k,z+flare*low]
    })
    const stations=[[back+4,12],[back+7,5],[back+16,0]]
    for (let i=1;i<9;i++) stations.push([back+16+(front-46-back)*i/9,0])
    stations.push([front-26,0],[front-16,4],[front-12,12])
    const rings=stations.map(([z,inset])=>ring(z,inset,z>300 ? 10 : 0))
    s.loft(rings,fabric,{crease:55})
    // Piping around the front of the arm, and the open pleat below it.
    s.tube(ring(front-19,2.5,10).filter((_,i)=>i>2 && i<27),3.8,seam,{steps:70,sides:5})
    s.tube([[side*858,300,front-6],[side*859,160,front+1],[side*860,6,front+7]].map(([x,y,z])=>[x,y,z-9]),3,seam,{steps:8,sides:4})
    s.solid([side*970,300,0],[190,580,860])
    s.solid([side*975,560,0],[210,180,860])
  }
  for (let i=0;i<3;i++) {
    const x=(i-1)*one, w=one-5
    const press=(p,half)=>{
      const top=Math.max(0,p.y/half[1]), u=p.x/half[0], v=p.z/half[2]
      p.y+=top*(3.6*wave(p.x,p.y,p.z,i*1.9+.7)-5*Math.exp(-3*(u*u+v*v)))
    }
    const deep=718, cz=front-6-deep/2
    s.soft([x,384,cz],[w,136,deep],fabric,{r:30,arc:3,inner:[8,2,8],puff:[3,20,9],shape:press,skip:[1,-1]})
    for (const y of [447,325]) {
      const a=w/2-9, b=deep/2-7, c=26
      s.tube([[x-a,y,cz-b*.4],[x-a,y,cz+b-c],[x-a+c*.3,y,cz+b-c*.3],[x-a+c,y,cz+b],[x-w*.2,y+2,cz+b+6],[x+w*.2,y+2,cz+b+6],[x+a-c,y,cz+b],[x+a-c*.3,y,cz+b-c*.3],[x+a,y,cz+b-c],[x+a,y,cz-b*.4]],3.4,seam,{steps:40,sides:4})
    }
    // Back cushions: boxes with piped edges, the outer ones over the arms.
    const outer=i-1, wide=w+(outer ? 22 : 0), cx=x+outer*11
    const lean=new Matrix4().makeRotationX(-.19), cy=661, z=back+236
    const slump=(p,half)=>{
      const v=p.y/half[1]
      p.z*=1.05-.15*v
      if (p.z>0) p.z+=3.6*wave(p.x,p.y*1.3,p.y,i*2.4+1)
      p.y-=v>0 ? 15*v*(p.x/half[0])**4 : 0
      p.x*=1-.035*Math.max(0,v)**2
    }
    s.soft([cx,cy,z],[wide,430,206],fabric,{r:32,arc:3,inner:[8,6,1],puff:[2,8,26],shape:slump,matrix:lean})
    for (const face of [1,-1]) {
      const a=wide/2-9, b=215-9, c=28, d=face*(face>0 ? 84 : 88)
      const place=new Matrix4().makeTranslation(cx,cy,z).multiply(lean)
      const line=[[-a,-b*.6,d],[-a*.975,b-c-14,d],[-a*.965+c*.3,b-c*.3-14,d],[-a*.965+c,b-11,d],[-a*.5,b+1,d],[0,b+3,d],[a*.5,b+1,d],[a*.965-c,b-11,d],[a*.965-c*.3,b-c*.3-14,d],[a*.975,b-c-14,d],[a,-b*.6,d]]
        .map(([u,v,q])=>{ const e=place.elements; const qz=q*(1.05-.15*v/215); return [0,1,2].map(r=>e[r]*u+e[4+r]*v+e[8+r]*qz+e[12+r]) })
      s.tube(line,3.4,seam,{steps:40,sides:4})
    }
  }
  s.solid([0,190,10],[seat,370,840]); s.solid([0,400,60],[seat,80,700])
  s.solid([0,370,back+60],[seat,640,110]); s.solid([0,660,back+215],[seat+20,360,170])
  s.block(0,0,2180,880)
}

// 2040 x 890 x 780, armrests 120 wide and 640 high, seat 610 deep and 440
// high, 150 under the frame.
export function landskrona(s,{fabric,seam,leg}) {
  const seat=1800, back=-445, front=445, metal=['#d2d3d4','polished']
  for (const x of [-1,1]) for (const z of [-1,1]) {
    s.rod([x*950,70,z*375],[x*950,152,z*375],24,leg,{segments:20})
    s.rod([x*950,0,z*375],[x*950,72,z*375],24.6,metal,{segments:24,round:2})
  }
  s.soft([0,216,8],[seat+20,130,860],fabric,{r:16,arc:2,inner:[10,1,1]})
  s.soft([0,396,back+60],[seat+20,488,118],fabric,{r:22,arc:3,inner:[10,3,1],puff:[0,2,3]})
  for (const side of [-1,1]) {
    const x=side*960
    s.soft([x,395,0],[120,490,890],fabric,{r:24,arc:3,inner:[1,4,7],puff:[2,2,1]})
    // Upright seams on the outer panel and piping around its edge.
    for (const z of [-225,0,225]) s.tube([[x+side*61.5,178,z],[x+side*62,400,z],[x+side*61.5,618,z]],1.5,seam,{steps:6,sides:4})
    for (const u of [-1,1]) {
      const p=x+u*46
      s.tube([[p,172,front-3],[p,400,front-1.5],[p,606,front-5],[p,633,front-22],[p,638.5,front-60],[p,639,0],[p,638.5,back+50]],2.2,seam,{steps:26,sides:4})
    }
    s.solid([x,395,0],[120,490,880])
  }
  for (const x of [-675,-450,-225,0,225,450,675]) s.tube([[x,180,back-.6],[x,400,back-1.8],[x,618,back-.6]],1.5,seam,{steps:6,sides:4})
  // Seams pulled down where they cross.
  const tufts=(us,vs)=>(u,v)=>{
    let drop=0
    for (const a of us) drop=Math.max(drop,.24*Math.exp(-(((u-a)/19)**2)))
    for (const b of vs) drop=Math.max(drop,.24*Math.exp(-(((v-b)/19)**2)))
    for (const a of us) for (const b of vs) drop=Math.max(drop,Math.exp(-(((u-a)**2+(v-b)**2)/1500)))
    return drop
  }
  const steps=(lines,edge)=>[...new Set(lines.flatMap((n,i)=>[n-21,n,n+21,...(i ? [(n+lines[i-1])/2] : [n-(edge+n)/2]),...(i===lines.length-1 ? [n+(edge-n)/2] : [])]))].sort((a,b)=>a-b)
  for (const side of [-1,1]) {
    const w=seat/2-5, x=side*seat/4, us=[-270,-90,90,270]
    const deep=680, cz=front-9-deep/2, rows=[-200,-30,140], sit=tufts(us,rows)
    s.soft([x,361,cz],[w,146,deep],fabric,{r:30,arc:2,inner:[steps(us,w/2-30),1,steps(rows,deep/2-30)],puff:[1,12,5],skip:[1,-1],shape:p=>{ if (p.y>40) p.y-=17*sit(p.x,p.z) }})
    const over=(u,v)=>361+73+12*Math.sqrt(Math.max(0,1-(u/(w/2))**2)*Math.max(0,1-(v/(deep/2))**2))-17*sit(u,v)
    for (const u of us) s.tube(Array.from({length:19},(_,i)=>{ const v=-230+(deep/2-30+230)*i/18; return [x+u,over(u,v)+.9,cz+v] }),1.7,seam,{steps:24,sides:3})
    for (const v of rows) s.tube(Array.from({length:25},(_,i)=>{ const u=(-1+i/12)*(w/2-24); return [x+u,over(u,v)+.9,cz+v] }),1.7,seam,{steps:32,sides:3})
    const lean=new Matrix4().makeRotationX(-.17), tall=390, cy=584, z=back+208, lines=[-62,62], rest=tufts(us,lines)
    s.soft([x,cy,z],[w,tall,160],fabric,{r:36,arc:2,inner:[steps(us,w/2-36),steps(lines,tall/2-36),1],puff:[1,3,16],matrix:lean,shape:p=>{ if (p.z>40) p.z-=19*rest(p.x,p.y) }})
    const place=new Matrix4().makeTranslation(x,cy,z).multiply(lean).elements
    const face=(u,v)=>{
      const q=80+16*Math.sqrt(Math.max(0,1-(u/(w/2))**2)*Math.max(0,1-(v/(tall/2))**2))-19*rest(u,v)+1
      return [0,1,2].map(r=>place[r]*u+place[4+r]*v+place[8+r]*q+place[12+r])
    }
    for (const u of us) s.tube(Array.from({length:15},(_,i)=>face(u,-150+(tall/2-30+150)*i/14)),1.7,seam,{steps:20,sides:3})
    for (const v of lines) s.tube(Array.from({length:25},(_,i)=>face((-1+i/12)*(w/2-30),v)),1.7,seam,{steps:32,sides:3})
  }
  s.solid([0,216,0],[seat,130,850]); s.solid([0,360,90],[seat,140,660])
  s.solid([0,400,back+55],[seat,480,100]); s.solid([0,590,back+190],[seat-20,340,150])
  s.block(0,0,2040,890)
}

// 1900 x 1600 x 710: a seat of 950 and, at the left, a chaise of 950 whose
// armrest is 250 wide and stops 950 from the back. Seats 460 high and 690 or
// 1340 deep. One cover has ribs: across the seats, upright on the rest.
export function jaettebo(s,{fabric}) {
  const back=-800, deep=260, short=150, ribs=n=>()=>[n,0]
  const feet=[[-890,-740],[-60,-740],[60,-740],[890,-740],[-890,740],[-60,740],[60,90],[890,90],[-890,60]]
  for (const [x,z] of feet) s.rod([x,0,z],[x,26,z],24,['#1b1a1a','rubber'],{segments:14})
  // Where the armrest and the backs stand, the seats keep clear of their
  // outer faces.
  const clear=(x,z)=>p=>{
    const at=p.x+x, deep=p.z+z
    if (deep<short-6) p.x=Math.max(-926,at)-x
    if (at>0) p.x=Math.min(at,deep<-560 ? 930 : 947)-x
    p.z=Math.max(deep,-780)-z
  }
  for (const [x,front,seed] of [[-475,800,.6],[475,short,2.9]]) {
    const w=946, long=front-back, n=Math.round(long/110), z=(front+back)/2, trim=clear(x,z)
    s.soft([x,120,z],[w,196,long],fabric,{r:16,arc:2,inner:[2,1,n],puff:[2,0,3],uv:ribs(0),shape:trim})
    const seat=long-deep+40, cz=front-seat/2, cut=clear(x,cz)
    s.soft([x,327,cz],[w-2,252,seat],fabric,{r:44,arc:4,inner:[9,2,Math.round(seat/90)],puff:[3,14,7],uv:ribs(0),skip:[1,-1],shape:(p,half)=>{
      const top=Math.max(0,p.y/half[1]), u=p.x/half[0], v=p.z/half[2]
      p.y+=top*(2.6*wave(p.x,p.y,p.z,seed)-4*Math.exp(-3*(u*u+v*v)))
      // The lower edge is drawn tight onto the base.
      if (p.y<-half[1]+44) { p.x=Math.sign(p.x)*Math.max(Math.abs(p.x),half[0]-9); if (p.z>0) p.z=Math.max(p.z,half[2]-9) }
      cut(p)
    }})
  }
  // Backs and armrest reach down to the feet.
  const block=(x,w,z,d)=>s.soft([x,364,z],[w-3,692,d],fabric,{r:36,arc:4,inner:[Math.max(1,Math.round(w/130)),5,Math.max(1,Math.round(d/130))],puff:[4,5,5],uv:ribs(1)})
  block(-352,700,back+deep/2,deep)
  block(475,950,back+deep/2,deep)
  block(-825,250,(back+short)/2,950)
  s.solid([0,240,-460],[1900,440,640]); s.solid([-475,240,325],[930,440,940])
  s.solid([0,365,back+deep/2],[1880,690,250]); s.solid([-825,365,(back+short)/2],[240,690,940])
  s.block(0,(back+short)/2,1900,950); s.block(-475,(short+800)/2,950,650)
}
