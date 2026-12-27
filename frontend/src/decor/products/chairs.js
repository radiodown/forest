import { CatmullRomCurve3, Matrix4, Vector3 } from 'three'

// Outer sizes, seats and clearances from the product pages and drawings of
// IKEA Korea. Curves and cross sections are estimated from the photographs.
const at=(x,y,z,turn=0)=>new Matrix4().makeTranslation(x,y,z).multiply(new Matrix4().makeRotationX(turn))

// A tapered leg of rectangular section through [x, y, z, width, depth].
function leg(s,stations,paint) {
  s.loft(stations.map(([x,y,z,w,d])=>{
    const a=w/2, b=d/2, e=2.4
    return [[a-e,b],[-a+e,b],[-a,b-e],[-a,-b+e],[-a+e,-b],[a-e,-b],[a,-b+e],[a,b-e]].map(([u,v])=>[x+u,y,z+v])
  }),paint)
}

// 460 x 510 x 800, seat 440 x 390 at 450, back 430 wide.
export function lisaboChair(s,{wood,leg:tone=wood}) {
  s.panel(440,390,58,15,wood,{cuts:[16,10],matrix:at(0,441,17,-Math.PI/2),
    bend:(x,y)=>1.2-7*Math.max(0,1-(x/190)**2)*Math.max(0,1-((y+10)/170)**2)-5*Math.max(0,(-y-120)/75)**2})
  s.panel(430,168,46,14,wood,{cuts:[18,4],matrix:at(0,717,-221,-.16),bend:x=>24*(x/215)**2-8})
  for (const x of [-1,1]) {
    leg(s,[[x*217,0,-240,26,28],[x*205,220,-196,27,38],[x*196,400,-160,28,50],[x*192,455,-155,27,46],[x*183,600,-198,24,30],[x*176,785,-243,22,16]],tone)
    leg(s,[[x*206,0,240,26,28],[x*196,250,207,29,36],[x*187,434,182,32,44]],tone)
    s.box([x*187,396,10],[20,54,330],tone,{grain:2})
    s.block(x*200,-215,50,60); s.block(x*200,215,50,60)
    s.solid([x*200,220,-200],[30,440,40]); s.solid([x*200,220,205],[30,440,40])
  }
  for (const z of [-140,172]) s.plate([[-178,424],[178,424],[178,368],[150,370],[110,384],[0,392],[-110,384],[-150,370],[-178,368]].toReversed(),20,tone,{z,uv:(x,y)=>[y*.001,x*.001]})
  s.solid([0,430,17],[430,50,380]); s.solid([0,717,-210],[420,160,50])
  s.block(0,0,440,480)
}

// PINNTORP. Seat 420 x 370 at 450, front feet 400 apart on the outside,
// back 330 across. The taper, rake and rail sections follow the photos.
export function pinntorp(s,{wood}) {
  // The seat narrows towards the posts and continues between them.
  s.box([0,443,60],[420,14,370],wood,{bevel:2,grain:0,cuts:[8,1,[-182,-179,-175,-120,-60,0,60,120,175,179,182]],shape:p=>{
    const end=Math.max(0,Math.abs(p.z)-175)
    p.x*=(210-(185-p.z)*.1-10+Math.sqrt(Math.max(0,100-end*end)))/210
  }})
  s.box([0,443,-140],[270,14,30],wood,{grain:0})
  for (const side of [-1,1]) {
    const x=side*150, front=side*185
    leg(s,[[x,0,-186,30,30],[x,165,-169,30,36],[x,375,-144,30,42],[x,415,-142,30,38],
      [x,450,-142,30,34],[x,610,-173,30,30],[x,900,-230,30,30]],wood)
    s.box([front,218,221],[30,436,30],wood,{grain:1,cuts:[1,5,1]})
    // Side apron and the stretcher with 110 mm clear below it.
    for (const [y,h,rear] of [[410,52,-142],[125,30,-173]]) {
      const angle=Math.atan2(front-x,221-rear)
      s.box([(x+front)/2,y,(221+rear)/2],[18,h,Math.hypot(front-x,221-rear)],wood,
        {grain:2,cuts:[1,1,4],matrix:new Matrix4().makeRotationY(angle)})
    }
    for (const [u,y,z] of [[x,410,-142],[front,410,221],[x,861,-222]]) {
      const point=d=>[u+side*d,y,z]
      s.rod(point(14),point(15.6),6.4,['#aaa8a2','satin'],{segments:16})
      s.rod(point(15.5),point(15.8),2.4,['#494846','matte'],{segments:6})
    }
    s.solid([x,215,-162],[30,430,46]); s.solid([front,218,221],[30,436,30])
    s.solid([x,675,-186],[30,450,55])
  }
  for (const [z,w] of [[221,342],[-142,272]]) s.box([0,410,z],[w,52,18],wood,{grain:0,cuts:[5,1,1]})
  // Three slats run between the rails, following the shallow bow of the top.
  const back=(x,y)=>-142-(y-450)*.196-9*(1-(x/135)**2)*(y-585)/275
  for (const [y,h] of [[585,30],[860,52]]) s.box([0,y,back(135,y)],[272,h,18],wood,
    {grain:0,cuts:[10,1,1],shape:p=>{ p.z+=back(p.x,y+p.y)-back(135,y) }})
  for (const x of [-55,0,55]) s.box([x,717,back(x,717)],[23,238,16],wood,
    {grain:1,bevel:2,cuts:[1,5,1],shape:p=>{ p.z+=back(x,717+p.y)-back(x,717) }})
  s.solid([0,422,53],[390,56,380])
  for (const y of [585,860]) s.solid([0,y,back(0,y)],[270,42,24])
  s.block(0,12,400,448)
}

// 680 x 830 x 1000, seat 400 high in front. Two bent frames of layered
// birch carry a cushion 560 wide.
export function poaeng(s,{wood,fabric}) {
  const arm=[[-338,22],[-120,22],[180,22],[322,23],[380,50],[398,112],[394,260],[388,420],[368,508],[306,556],[190,566],[40,556],[-78,550],[-142,574],[-206,634],[-246,676]]
  const frame=[[-404,990],[-372,872],[-318,700],[-266,555],[-228,450],[-200,376],[-152,330],[-84,317],[60,325],[220,339],[340,349],[392,350]]
  for (const x of [-1,1]) {
    s.bent(arm,x*311,58,23,wood,{steps:62,smooth:.5,edge:3})
    s.bent(frame,x*258,38,19,wood,{steps:44,edge:2.5})
    for (const z of [-320,330]) s.box([x*311,5,z],[44,10,30],['#1c1b1a','rubber'])
    s.solid([x*311,22,0],[58,44,700]); s.solid([x*311,250,392],[58,480,40]); s.solid([x*311,558,120],[58,44,440])
    s.block(x*311,25,60,740)
  }
  s.box([0,22,-318],[564,23,46],wood,{grain:0})
  s.box([0,282,382],[564,62,22],wood,{grain:0})
  s.box([0,322,352],[620,22,46],wood,{grain:0})
  s.box([0,318,-150],[478,20,46],wood,{grain:0})
  for (const [z,y,turn] of [[-406,945,-.27],[-347,775,-.31],[-288,610,-.33],[-243,470,-.36]])
    s.box([0,y,z],[478,46,16],wood,{grain:0,matrix:new Matrix4().makeRotationX(turn)})
  // The cushion follows the frame, stitched into channels below the head.
  const curve=new CatmullRomCurve3(frame.map(([z,y])=>new Vector3(0,y,z)),false,'catmullrom',.5)
  const length=curve.getLength(), count=132, half=280, rings=[]
  for (let i=0;i<=count;i++) {
    const t=i/count, p=curve.getPointAt(t), d=curve.getTangentAt(t), s0=t*length
    const end=Math.min(s0,length-s0), cap=Math.sqrt(Math.min(1,1-(1-Math.min(1,end/24))**2))
    const channel=s0>268 ? .62+.38*Math.sqrt(Math.abs(Math.sin((s0-268)/33*Math.PI))) : 1
    const h=Math.max(1.5,26*channel*cap), rise=10+25
    const [ny,nz]=[-d.z,d.y]
    const flip=ny*.5+nz>0 ? 1 : -1
    const ring=[], w=half-(1-cap)*14
    for (let k=0;k<=9;k++) ring.push([-(w-h)+2*(w-h)*k/9,h*(1+.10*Math.sin(k/9*Math.PI))])
    for (let k=1;k<4;k++) ring.push([w-h+h*Math.sin(k/4*Math.PI),h*Math.cos(k/4*Math.PI)])
    for (let k=0;k<=3;k++) ring.push([w-h-2*(w-h)*k/3,-h])
    for (let k=1;k<4;k++) ring.push([-(w-h)-h*Math.sin(k/4*Math.PI),-h*Math.cos(k/4*Math.PI)])
    rings.push(ring.map(([u,v])=>[u,p.y+ny*flip*(rise+v),p.z+nz*flip*(rise+v)]))
  }
  s.loft(rings,fabric,{crease:75})
  s.solid([0,360,80],[540,60,560])
  for (let i=0;i<8;i++) s.solid([0,400+i*75,-200-i*24],[540,80,70])
  s.block(0,-60,540,560)
}

// 820 x 960 x 1010, seat 490 wide, 540 deep and 450 high.
export function strandmon(s,{fabric,seam,leg:tone}) {
  for (const x of [-1,1]) for (const [z,lean] of [[345,16],[-330,-34]])
    s.rod([x*270+x*8,0,z+lean],[x*258,160,z],14,tone,{end:24,segments:18,round:2})
  // The body tapers down to the legs.
  const ring=(w,front,rear,y,r=46)=>{
    const out=[]
    for (const [cx,cz,a] of [[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]]) for (let i=0;i<=4;i++) {
      const angle=(a+i/4)*Math.PI/2
      out.push([cx*(w/2-r)+r*Math.cos(angle),y,(cz>0 ? front-r : rear+r)+r*Math.sin(angle)])
    }
    return out
  }
  s.loft([ring(560,372,-352,150,30),ring(590,392,-368,160),ring(612,408,-380,230),ring(626,416,-388,318),ring(600,400,-380,334,40)],fabric,{crease:50})
  // Seat cushion, wider in front of the arms.
  const crown=(p,half)=>{
    if (p.y>0) p.y+=13*(1-(p.x/half[0])**2)*(1-(p.z/half[2])**2)-4
    const wide=Math.min(1,Math.max(0,(p.z-150)/50))
    p.x*=.875+.125*wide*wide*(3-2*wide)
    p.z-=26*(p.x/half[0])**4*(p.z>0 ? 1 : 0)
  }
  s.soft([0,390,128],[640,112,700],fabric,{r:36,arc:3,inner:[12,1,14],puff:[4,8,8],shape:crown})
  for (const y of [431,350]) {
    const line=[]
    for (let i=0;i<=8;i++) {
      const x=-300+600*i/8
      line.push([x,y+(y>400 ? 3 : 0),473-26*(x/320)**4-(Math.abs(x)>290 ? 14 : 0)])
    }
    s.tube([[-311,y,400],[-312,y,440],...line,[312,y,440],[311,y,400]],3.6,seam,{steps:40,sides:5})
  }
  // The back between the wings, with a row of five buttons.
  const lean=-.225, middle=at(0,690,-289,lean), buttons=[-164,-82,0,82,164]
  s.soft([0,0,0],[548,580,150],fabric,{r:40,arc:3,inner:[15,14,1],puff:[0,6,22],matrix:middle,shape:p=>{
    if (p.z<0) return
    let pull=0
    for (const x of buttons) pull=Math.max(pull,Math.exp(-(((p.x-x)**2+(p.y+6)**2)/1500)))
    p.y+=p.y>200 ? 9*Math.cos(p.x/274*1.4) : 0
    p.z-=26*pull+9*Math.exp(-(((p.y+6)/26)**2))
  }})
  for (const x of buttons) s.lathe([[0,0],[11,0],[12,3],[9,7],[0,8.5]],seam,
    {matrix:middle.clone().multiply(new Matrix4().makeTranslation(x,-6,75)).multiply(new Matrix4().makeRotationX(Math.PI/2)),segments:14})
  // Outer shell of the back.
  s.loft([[626,-330,-398,320],[640,-352,-428,560],[660,-374,-452,760],[676,-390,-468,900],[668,-404,-474,950],[640,-420,-470,968]]
    .map(([w,front,rear,y])=>ring(w,front,rear,y,24)),fabric,{crease:50})
  for (const side of [-1,1]) {
    // Arm and wing in one: sections from the front to the back at each height.
    const shell=[[172,286,30,392,-378],[330,300,34,404,-386],[470,322,36,396,-402],[575,338,38,376,-416],[612,342,38,340,-420],[632,343,38,180,-422],[650,343,38,30,-425],[690,343,38,-30,-430],[780,346,40,-22,-440],[870,350,40,6,-452],[930,352,38,2,-462],[952,352,34,-40,-466],[962,352,26,-120,-468]]
    s.loft(shell.map(([y,x,t,front,rear])=>{
      const out=[], b=t
      const line=[[b,rear+16],[b,front*.33+rear*.67],[b,front*.67+rear*.33],[b,front-14],[b*.55,front],[-b*.55,front],[-b,front-14],[-b,front*.67+rear*.33],[-b,front*.33+rear*.67],[-b,rear+16],[-b*.5,rear],[b*.5,rear]]
      for (const [u,z] of line) out.push([side*x+u,y,z])
      return out
    }),fabric,{crease:70})
    // The padded roll along the arm and up the wing.
    const roll=(points,r)=>{
      const curve=new CatmullRomCurve3(points.map(p=>new Vector3(side*p[0],p[1],p[2]))), n=points.length*5
      const frames=curve.computeFrenetFrames(n,false)
      s.loft(Array.from({length:n+1},(_,i)=>{
        const p=curve.getPointAt(i/n), k=r*Math.sqrt(Math.min(1,.30+Math.min(i,n-i)/2.4)), {normals:[...ns],binormals:[...bs]}=frames
        return Array.from({length:12},(_,j)=>{
          const a=j/12*Math.PI*2, c=Math.cos(a)*k, d=Math.sin(a)*k
          return [p.x+ns[i].x*c+bs[i].x*d,p.y+ns[i].y*c+bs[i].y*d,p.z+ns[i].z*c+bs[i].z*d]
        })
      }),fabric,{crease:80})
    }
    roll([[316,330,384],[330,450,390],[346,548,378],[362,604,342],[366,622,280],[364,628,180],[360,636,60],[354,668,-14],[354,740,-24],[360,820,-6],[366,890,6],[364,938,-22],[358,960,-90],[350,966,-200],[342,960,-330],[336,952,-424]],42)
    s.solid([side*340,420,-10],[60,460,760]); s.solid([side*345,810,-230],[60,340,420])
  }
  s.solid([0,280,10],[600,240,740]); s.solid([0,400,130],[560,90,640])
  for (let i=0;i<7;i++) s.solid([0,450+i*85,-330-i*17],[640,90,130])
  s.block(0,0,780,900)
}

// STRANDMON storage footstool, closed. The 500 x 300 x 180 compartment is
// inside the upholstered box. Leg taper and cushion crown follow the photos.
export function strandmonStool(s,{fabric,seam,leg}) {
  s.soft([0,228,0],[562,212,362],fabric,{r:7,arc:2,inner:[8,3,6],puff:[2,0,2]})
  for (const u of [-1,1]) for (const v of [-1,1]) {
    const x=u*232, z=v*134
    s.rod([x,0,z],[x,4,z],12,['#373330','rubber'],{segments:16})
    s.rod([x,3,z],[x,124,z],13,leg,{end:23,round:2,segments:20,wood:leg[1]==='timber'})
    // The seam disappears under the cushion.
    s.tube([[277*u,127,177*v],[279*u,134,179*v],[279.5*u,224,179.5*v],[279*u,324,179*v],[277*u,331,177*v]],
      1.35,seam,{steps:10,sides:5})
    s.solid([x,61,z],[36,122,36])
  }
  // The crown rises only above the piping. The sides swell between the
  // two cords while the underside remains flat on the box.
  s.soft([0,375,0],[586,84,386],fabric,{r:11,arc:3,inner:[16,6,12],shape:p=>{
    const u=1-(p.x/293)**2, v=1-(p.z/193)**2
    const bulge=Math.max(0,1-(p.y/34)**2)
    if (p.y>31) p.y+=23*u*v
    p.x*=1+.023*bulge
    p.z*=1+.036*bulge
  }})
  for (const y of [342,408]) {
    const edge=[]
    for (const [u,v] of [[1,1],[-1,1],[-1,-1],[1,-1]]) {
      const corner=[[u*293,y,v*182],[u*290,y,v*190],[u*282,y,v*193]]
      edge.push(...(u===v ? corner : corner.toReversed()))
      if (u===v) edge.push([u*246,y,v*193],[0,y,v*193],[-u*246,y,v*193])
      else edge.push([u*293,y,v*146],[u*293,y,0],[u*293,y,-v*146])
    }
    s.tube(edge,3.2,seam,{closed:true,steps:144,sides:6})
  }
  s.solid([0,228,0],[562,212,362]); s.solid([0,379,0],[590,90,390])
  s.block(0,0,580,380)
}

// Seat at its lowest: 460. Back 1290 high, armrests 600 apart, five
// castors on a circle that is 690 wide.
export function markus(s,{fabric,mesh,frame}) {
  const metal=['#c6c8ca','polished'], wheel=['#1a1a1b','rubber']
  const reach=345/Math.sin(Math.PI*.4)-30
  for (let i=0;i<5;i++) {
    const a=(i+.5)/5*Math.PI*2+Math.PI/2+Math.PI/5*0, c=Math.cos(a), d=Math.sin(a)
    const seat=(r,y)=>[c*r,y,d*r]
    const rings=[[34,96,64,32],[130,102,50,30],[250,86,40,26],[reach+4,70,32,18]].map(([r,y,w,h])=>{
      const p=seat(r,y), e=6
      return [[w/2,-h/2+e],[w/2,h/2-e],[w/2-e,h/2],[-w/2+e,h/2],[-w/2,h/2-e],[-w/2,-h/2+e],[-w/2+e,-h/2],[w/2-e,-h/2]]
        .map(([u,v])=>[p[0]-d*u,p[1]+v,p[2]+c*u])
    })
    s.loft(rings,frame,{crease:50})
    const [x,,z]=seat(reach,0)
    s.rod([x,40,z],[x,66,z],6,metal,{segments:10})
    for (const side of [-1,1]) s.rod([x-d*side*7,27,z+c*side*7],[x-d*side*24,27,z+c*side*24],27,wheel,{segments:20,round:5})
    s.solid([x,30,z],[50,60,50])
  }
  s.rod([0,70,0],[0,150,0],32,frame,{segments:24,round:3})
  s.rod([0,150,0],[0,290,0],25,frame,{segments:24,end:25})
  s.rod([0,290,0],[0,350,0],14,metal,{segments:20})
  s.box([0,358,10],[210,44,280],frame,{bevel:12})
  s.rod([-40,346,-20],[-250,340,-10],6,frame,{segments:10}); s.rod([40,346,60],[250,340,70],6,frame,{segments:10})
  s.soft([-262,340,-10],[60,14,40],frame,{r:6,arc:1,inner:[1,1,1]}); s.soft([262,340,70],[60,14,40],frame,{r:6,arc:1,inner:[1,1,1]})
  s.soft([0,418,35],[520,84,490],fabric,{r:34,arc:3,inner:[8,1,8],puff:[3,7,6],shape:(p,half)=>{
    // The front edge falls away under the knees.
    const v=p.z/half[2]
    p.y-=v>.45 ? 34*((v-.45)/.55)**2 : 0
    p.y+=p.y>0 ? 7*(p.x/half[0])**4 : 0
    if (v<0) p.x*=1+.05*v
  }})
  // The back: a frame around a stretched mesh, with a head cushion.
  const line=[[-168,372],[-196,450],[-214,560],[-226,700],[-240,840],[-262,980],[-282,1100],[-292,1200],[-296,1268]]
  const spine=new CatmullRomCurve3(line.map(([z,y])=>new Vector3(0,y,z)))
  const wide=t=>t<.35 ? 250-10*(t/.35) : 240-30*((t-.35)/.65)
  for (const x of [-1,1]) s.tube(Array.from({length:14},(_,i)=>{ const p=spine.getPointAt(i/13); return [x*wide(i/13),p.y,p.z] }),13,frame,{steps:44,sides:8})
  for (const x of [-1,1]) { const p=spine.getPointAt(1), d=spine.getTangentAt(1); s.rod([x*wide(1),p.y-d.y*4,p.z-d.z*4],[x*wide(1),p.y+d.y*5,p.z+d.z*5],13,frame,{segments:12,round:4}) }
  for (const t of [.005,.998]) { const p=spine.getPointAt(t); s.rod([-wide(t),p.y,p.z],[wide(t),p.y,p.z],13,frame,{segments:10}) }
  const sheet=(from,to,thick,paint,puff,shrink)=>{
    const rings=[], n=16
    for (let i=0;i<=n;i++) {
      const t=from+(to-from)*i/n, p=spine.getPointAt(t), d=spine.getTangentAt(t), w=wide(t)-shrink
      const swell=puff ? Math.sqrt(Math.min(1,.12+Math.min(i,n-i)/3.4)) : 1, ring=[]
      for (let k=0;k<=8;k++) { const u=k/8*2-1; ring.push([u*w,(thick+puff*(1-u*u))*swell-(puff ? 0 : 10*(1-u*u))]) }
      for (let k=0;k<=8;k++) { const u=1-k/8*2; ring.push([u*w,puff ? -thick*.6*swell : -thick-10*(1-u*u)]) }
      rings.push(ring.map(([u,v])=>[u,p.y-d.z*v,p.z+d.y*v]))
    }
    s.loft(rings,paint,{crease:60})
  }
  sheet(.03,.99,2,mesh,0,4)
  sheet(.815,.99,26,fabric,14,-2)
  sheet(.13,.34,9,mesh,14,16)
  s.box([0,362,-130],[150,20,190],frame,{bevel:6})
  // Armrests: closed loops with a flat pad.
  for (const x of [-1,1]) {
    const u=x*284
    s.tube([[x*262,398,150],[u,440,186],[u,540,200],[u,632,176],[u,660,96],[u,664,-10],[u,650,-92],[u,590,-122],[u,500,-104],[x*276,430,-60],[x*262,398,-30]],11,frame,{steps:56,sides:8})
    s.soft([u,669,36],[32,22,230],frame,{r:10,arc:2,inner:[1,1,4],shape:p=>{ p.y-=Math.max(0,p.z/115)**2*7 }})
    s.rod([x*200,398,150],[x*270,402,150],9,frame,{segments:10}); s.rod([x*200,398,-30],[x*270,402,-30],9,frame,{segments:10})
    s.solid([u,530,40],[40,270,300])
  }
  s.solid([0,85,0],[340,50,340]); s.solid([0,230,0],[60,250,60]); s.solid([0,410,35],[500,90,470])
  for (let i=0;i<9;i++) s.solid([0,430+i*100,-200-i*12],[450,100,50])
  s.block(0,0,600,600)
}

// 650 x 780 x 760: seat 550 wide, 520 deep and 450 high in front, 220 under
// the rail, back 460 above the seat.
export function ekenaeset(s,{fabric,seam,wood}) {
  for (const x of [-1,1]) {
    leg(s,[[x*305,0,364,28,34],[x*298,300,352,34,42],[x*293,592,338,32,42]],wood)
    leg(s,[[x*305,0,-372,28,36],[x*299,270,-276,33,50],[x*293,548,-172,30,44]],wood)
    // Flat paddles, broad in the middle, that fall towards the back.
    s.loft([[384,14,8],[381,30,14],[374,44,19],[360,55,22],[330,61,23],[230,65,23],[90,64,23],[-60,57,23],[-170,49,22],[-214,42,20],[-230,30,15],[-236,14,8]].map(([z,w,t])=>{
      const y=572+z*.092-2e-5*z*z, a=w/2, b=t/2, e=Math.min(5,a*.6), f=Math.min(4,b*.6)
      return [[a-e,b],[-a+e,b],[-a,b-f],[-a,-b+f],[-a+e,-b],[a-e,-b],[a,-b+f],[a,b-f]].map(([u,v])=>[x*292.5+u,y+v,z])
    }),wood,{crease:44})
    s.plate([[-284,340],[300,308],[340,306],[340,240],[290,242],[-262,262]].map(([z,y])=>[-z,y]),24,wood,
      {matrix:new Matrix4().makeRotationY(Math.PI/2).setPosition(x*285,0,0),z:0,uv:(u,v)=>[v*.001,u*.001]})
    s.block(x*300,-10,50,740)
    s.solid([x*300,290,340],[40,580,50]); s.solid([x*300,290,-250],[40,540,130]); s.solid([x*297,575,80],[60,40,560])
  }
  s.box([0,262,334],[560,78,24],wood,{grain:0})
  s.box([0,300,-262],[560,56,24],wood,{grain:0,matrix:new Matrix4().makeRotationX(-.4)})
  // The seat slopes to the back, its front edge is boxed.
  const tilt=new Matrix4().makeRotationX(-.075), seat=at(0,362,112).multiply(tilt)
  s.soft([0,0,0],[552,132,540],fabric,{r:24,arc:3,inner:[7,2,8],puff:[3,20,6],matrix:seat,shape:p=>{ if (p.y>0) p.y-=12*Math.max(0,p.z/270)**4 }})
  const lean=at(0,520,-248,-.415)
  s.soft([0,0,0],[548,476,104],fabric,{r:24,arc:3,inner:[7,7,1],puff:[3,5,15],matrix:lean})
  // Seams around the front of the back and the top of the seat.
  const around=(a,b,c)=>[[-a,-b+c],[-a,b-c],[-a+c*.3,b-c*.3],[-a+c,b],[a-c,b],[a-c*.3,b-c*.3],[a,b-c],[a,-b+c],[a-c*.3,-b+c*.3],[a-c,-b],[-a+c,-b],[-a+c*.3,-b+c*.3]]
  const line=(matrix,points)=>s.tube(points.map(p=>new Vector3(...p).applyMatrix4(matrix).toArray()),2.2,seam,{steps:72,sides:4,closed:true})
  line(lean,around(268,232,24).map(([x,y])=>[x,y,44.5]))
  line(seat,around(270,264,24).map(([x,z])=>[x,58.5-12*Math.max(0,z/270)**4,z]))
  s.solid([0,350,110],[540,130,520])
  for (let i=0;i<4;i++) s.solid([0,360+i*105,-180-i*46],[540,110,110])
  s.block(0,0,540,600)
}
