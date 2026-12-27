import { Matrix4 } from 'three'
import { ahead, behind, move, rect, rounded } from './parts.js'

// Loudspeakers and an amplifier. Outer sizes from the makers' data sheets;
// everything on the fronts and backs is measured on photographs. No names or
// logos: where a badge belongs there is a plain plate.
const black=['#1b1c1d','matte'], soot=['#101011','matte'], rubber=['#141415','rubber'], weave=['#2b2c2e','fabric']
const steel=['#c3c5c7','polished'], brass=['#b8964e','satin'], hole=['#040404','rubber'], cloth=['#111113','fabric']

// A veneered cabinet from `low` to `low`+h and from z0 to z1, open in front.
// Its frame falls inwards over `lip` to a front that lies `sunk` deeper.
function cabinet(s,[w,h],low,[z0,z1],wood,lip,sunk) {
  const mid=low+h/2, d=z1-z0-sunk-2
  // It reaches a little into the frame, so that the joint is closed.
  s.box([0,mid-.8,z0+d/2+2],[w-.6,h-1.8,d+4],wood,{grain:1,cuts:[4,6,5],skip:[2,1]})
  // The top runs from side to side.
  s.box([0,low+h-2,z0+d/2],[w,4,d],wood,{grain:0,cuts:[4,1,5]})
  const t=sunk+2.4
  for (const side of [-1,1]) {
    // Mitred at the corners.
    s.box([side*(w-lip)/2,mid,z1-t/2],[lip,h,t],wood,{grain:1,bevel:.8,cuts:[1,4,1],shape:p=>{
      const inner=.5-side*p.x/lip
      p.y*=1-inner*2*lip/h
      if (p.z>0) p.z-=inner*sunk
    }})
    s.box([0,mid+side*(h-lip)/2,z1-t/2],[w,lip,t],wood,{grain:0,bevel:.8,cuts:[4,1,1],shape:p=>{
      const inner=.5-side*p.y/lip
      p.x*=1-inner*2*lip/w
      if (p.z>0) p.z-=inner*sunk
    }})
  }
}

// A cone behind a hole of the front: a ring with six screws, the rubber
// roll, the cone and its cap. The radii are measured on the photographs.
function driver(s,[x,y,z],{ring,roll,cone,cap,woven}) {
  const place=ahead(x,y,z), deep=-.42*(cone-cap)
  s.lathe([[ring,0],[ring-.6,2.6],[ring-2.4,3.6],[roll+3,3.6],[roll+.6,1.6],[roll,-1]],black,{matrix:place,segments:56})
  const wave=Array.from({length:7},(_,i)=>{ const a=i/6*Math.PI; return [(roll+cone)/2+(roll-cone)/2*Math.cos(a),-1+5.5*Math.sin(a)] })
  s.lathe(wave,rubber,{matrix:place,segments:56})
  s.lathe([[cone,-1],[(cone+cap)/2,deep*.60],[cap,deep]],weave,{matrix:place,segments:56})
  s.lathe([[cap,deep],[cap*.86,deep+cap*.20],[cap*.6,deep+cap*.36],[cap*.3,deep+cap*.44],[0,deep+cap*.46]],woven ? weave : black,{matrix:place,segments:40})
  const r=(ring+roll)/2+1.5
  for (let i=0;i<6;i++) {
    const a=(i+.5)/3*Math.PI
    s.lathe([[3.6,3.6],[3.2,4.8],[1.6,4.8],[1.2,3.7],[0,3.7]],soot,{matrix:ahead(x+r*Math.cos(a),y+r*Math.sin(a),z),segments:12})
  }
}
function tweeter(s,x,y,z) {
  s.plate(rounded(123,95,8,x,y),1.6,['#242527','matte'],{z:z+.8})
  // Perforated metal, lighter where the dome is behind it.
  s.lathe([[39.5,1.4],[39,2.6],[37.8,2.8],[37.4,1.9],[30,3.2],[17,4.4]],['#0e0f10','fabric'],{matrix:ahead(x-13,y,z),segments:48})
  s.lathe([[17,4.4],[9,4.9],[0,5.1]],['#1f2124','fabric'],{matrix:ahead(x-13,y,z),segments:32})
}
// Two ports over a brass plate with two pairs of terminals.
function rear(s,z,{ports,r,plate,reach}) {
  for (const x of [-45,45]) {
    s.lathe([[r,0],[r-.5,2.4],[r-4,2.4],[r-6,-1]],black,{matrix:behind(x,ports,z),segments:32})
    s.lathe([[r-5.6,.4],[0,.4]],hole,{matrix:behind(x,ports,z),segments:28})
  }
  s.plate(rounded(140,142,5,0,plate),1.2,brass,{z:z-.6})
  s.plate(rounded(39,100,5,0,plate-21),1.8,soot,{z:z-1})
  for (const [i,y] of [9,-11,-33,-54].entries())
    s.rod([(i%2 ? 1 : -1)*6.8,plate+y,z],[(i%2 ? 1 : -1)*6.8,plate+y,z-reach],6.4,brass,{segments:14,round:1.2})
}
function pegs(s,x,ys,z) {
  for (const u of [-1,1]) for (const y of ys) s.rod([u*x,y,z],[u*x,y,z+9],2.7,steel,{segments:10,round:.8})
}
// The grille: cloth on a frame that fills the opening.
function grille(s,[w,h],y,z) {
  s.soft([0,y,z],[w,h,12],cloth,{r:3,arc:2,inner:[4,6,1],skip:[2,-1]})
  s.box([w/2-22,y+h/2-17,z+6.2],[20,13,1.4],brass,{bevel:.5})
}

// Wharfedale Denton 85th Anniversary: 240 x 340, 275 deep and 12 more for
// the terminals.
export function denton(s,{wood,covered}) {
  const [w,h]=[240,340], front=143.5, back=front-275, lip=16.5, sunk=13, z=front-sunk
  cabinet(s,[w,h],0,[back,front],wood,lip,sunk)
  const inside=[w-2*lip+1,h-2*lip+1]
  s.plate(rect(...inside,0,h/2),6,['#222325','matte'],{z:z-3,holes:covered ? [] : [[0,116,77]]})
  if (covered) grille(s,inside,h/2,front-7.5)
  else {
    driver(s,[0,116,z],{ring:88,roll:76,cone:58,cap:29})
    tweeter(s,0,264.5,z)
    pegs(s,84.5,[37.6,305],z)
  }
  rear(s,back,{ports:270,r:22,plate:125,reach:12})
  s.solid([0,h/2,0],[w,h,280]); s.block(0,0,w,280)
}

// Wharfedale Linton Heritage: 300 x 565, 330 deep and 30 more for the
// terminals, `low` above the floor.
function linton(s,{wood,covered},low) {
  const [w,h]=[300,565], front=180, back=front-330, lip=18, sunk=15, z=front-sunk
  cabinet(s,[w,h],low,[back,front],wood,lip,sunk)
  const inside=[w-2*lip+1,h-2*lip+1]
  s.plate(rect(...inside,0,low+h/2),6,['#26272a','matte'],{z:z-3,holes:covered ? [] : [[0,low+145,87],[0,low+349,58]]})
  if (covered) grille(s,inside,low+h/2,front-7.5)
  else {
    driver(s,[0,low+145,z],{ring:111,roll:86,cone:69,cap:32,woven:true})
    driver(s,[0,low+349,z],{ring:78,roll:57,cone:50,cap:18})
    tweeter(s,0,low+490,z)
    pegs(s,109,[40,281,524].map(y=>y+low),z)
  }
  rear(s,back,{ports:low+455,r:26,plate:low+150,reach:30})
  s.solid([0,low+h/2,15],[w,h,330]); s.block(0,15,w,330)
}
export const lintonBody=(s,paint)=>linton(s,paint,0)
// On its own stand of 300 x 330 x 437 with room for records.
export function lintonStand(s,paint) {
  const [w,d,h]=[300,330,437], z=15, foot=22, wood=paint.wood
  linton(s,paint,h)
  for (const y of [h-9,foot+3]) s.box([0,y,z],[w,6,d],black,{grain:0,cuts:[3,1,3]})
  for (const u of [-1,1]) for (const v of [-1,1]) {
    const [x,q]=[u*(w/2-19),z+v*(d/2-19)]
    s.box([x,(foot+h-9)/2,q],[38,h-foot-15,38],black,{grain:1,bevel:1.6,cuts:[1,5,1]})
    s.rod([u*(w/2-22),h-6,z+v*(d/2-22)],[u*(w/2-22),h+.5,z+v*(d/2-22)],9,rubber,{segments:14})
    s.lathe([[0,0],[9,foot-7],[10,foot-6],[10,foot+.5]],brass,{matrix:move(u*(w/2-24),0,z+v*(d/2-24)),segments:18})
    s.solid([x,h/2,q],[50,h,50])
  }
  s.box([0,h-12-24,z],[w-78,48,d-44],wood,{grain:0,cuts:[3,1,3]})
  s.box([0,foot+6+24,z],[w-78,48,d-44],wood,{grain:0,cuts:[3,1,3]})
  s.box([0,foot+27,z+d/2-21.6],[34,26,1.6],brass,{bevel:.6})
  s.solid([0,45,z],[w,60,d]); s.solid([0,h-25,z],[w,50,d])
}

// KEF LS50 Meta: 200 x 302, 278 deep and 280.5 with the terminals. The
// front is a shell that swells around the one driver in its middle.
function meta(s,{body,cone},low,z=0) {
  const [w,h]=[200,302], front=z+143.3, back=z-138, cy=154, r=66
  // The front swells in both directions and lies flat around the driver.
  const level=front-3.6, bulge=(x,y)=>{
    const far=Math.min(1,Math.max(0,(Math.hypot(x,y-cy)-r)/26)), t=far*far*(3-2*far)
    return level+t*(front-17*Math.min(1,(x/(w/2))**2)-13*Math.min(1,((y-h/2)/(h/2))**2)-level)
  }
  // The outline with corners of 12, as many points as the driver has.
  const outline=(inset,z)=>[[1,1],[-1,1],[-1,-1],[1,-1]].flatMap(([u,v],c)=>{
    const e=Math.max(2,12-inset*.5), a=w/2-inset, b=h/2-inset, ring=[]
    for (let i=0;i<=4;i++) {
      const angle=(c+i/4)*Math.PI/2
      ring.push([u*(a-e)+e*Math.cos(angle),h/2+v*(b-e)+e*Math.sin(angle),z])
    }
    // Along the side to the next corner.
    const [p,q]=c%2 ? [0,-v*2*(b-e)] : [-u*2*(a-e),0], many=c%2 ? 13 : 9, [x,y]=ring[4]
    for (let i=1;i<many;i++) ring.push([x+p*i/many,y+q*i/many,z])
    return ring
  })
  const edge=outline(9), place=p=>[p[0],low+p[1],p[2] ?? bulge(p[0],p[1])]
  const shell=[outline(2.5),outline(5),edge].map((ring,j)=>ring.map(([x,y])=>[x,y,bulge(x,y)-[9,4.2,1.2][j]]))
  for (let j=1;j<=8;j++) shell.push(edge.map(([x,y])=>{
    const a=Math.atan2(y-cy,x), t=j/8, [u,v]=[x+(r*Math.cos(a)-x)*t,y+(cy+r*Math.sin(a)-y)*t]
    return [u,v,bulge(u,v)]
  }))
  shell.push(shell.at(-1).map(([x,y,q])=>[x*.96,cy+(y-cy)*.96,q-3]))
  s.loft([outline(2.5,back),outline(0,back+6),...[.3,.6].map(t=>outline(0,back+t*(front-back))),
    outline(0).map(([x,y])=>[x,y,bulge(x,y)-20]),...shell].map(ring=>ring.map(place)),body,{crease:50,caps:false})
  // The back, a little hollow, with an oval port.
  s.loft([outline(2.5,back),outline(3,back+3),outline(60,back+3)].map(ring=>ring.map(place)),body,{caps:false})
  s.plate(rounded(w-6,h-6,8,0,low+h/2),2,body,{z:back+3.5})
  const oval=(a,b,q)=>Array.from({length:28},(_,i)=>[-45+a*Math.cos(i/14*Math.PI),low+218+b*Math.sin(i/14*Math.PI),q])
  s.loft([oval(27,43,back+3),oval(26,42,back+1),oval(22,38,back+1),oval(19,35,back+2.4)],soot,{caps:false})
  s.loft([oval(20,36,back+2.2),oval(1,1,back+2.2)].toReversed(),hole,{caps:false})
  s.plate(rounded(92,44,8,0,low+60),1.4,soot,{z:back+2})
  for (const x of [-22,22]) s.rod([x,low+60,back+3],[x,low+60,back-2.5],8,brass,{segments:18,round:1})
  // The driver: a ribbed roll, a copper cone, and the tweeter in its centre
  // behind nine petals.
  const at=ahead(0,low+cy,level-.2)
  s.lathe([[r+.4,-1.5],[r+.2,.5],[r-2,1],[r-4,.4],[59,-2.4],[57,-1.2],[55,-3.4],[53,-2.2],[51,-4.6],[48.4,-5.3]],rubber,{matrix:at,segments:72})
  s.lathe([[50,-5.6],[48,-4.9],[34,-13],[20,-20],[19,-20.4]],cone,{matrix:at,segments:72})
  s.lathe([[19.8,-20.8],[18.8,-19.2],[17.6,-19],[13,-23.4]],soot,{matrix:at,segments:40})
  s.lathe([[13.4,-23],[11,-19.6],[7,-17.4],[0,-16.4]],cone,{matrix:at,segments:32})
  for (let i=0;i<9;i++) {
    const a=(i+.5)/9*Math.PI*2, m=at.clone().multiply(new Matrix4().makeRotationY(a))
    s.box([0,0,0],[12.5,3.6,1.5],['#8f5a3b','satin'],{bevel:.4,matrix:new Matrix4(),shape:p=>{ p.x+=12.4; p.y+=-17+p.x*.02; p.applyMatrix4(m) }})
  }
  s.solid([0,low+h/2,z],[w,h,270]); s.block(0,z,w,270)
}
export const ls50=(s,paint)=>meta(s,paint,0)
// On the KEF S2 floor stand, 226 x 308 x 657.
export function ls50Stand(s,paint) {
  const [w,d,h]=[226,308,657]
  meta(s,paint,h,8)
  s.slab(w,d,14,[[30,1.5],[28.5,0],[18,0],[16.5,1.5]],black)
  s.slab(170,236,10,[[h,1],[h-1,0],[h-6,0],[h-7,1]],black)
  for (const u of [-1,1]) for (const v of [-1,1]) {
    s.lathe([[0,0],[13,0],[13,3],[12,4],[6,4.4],[4,9],[6,17]],soot,{matrix:move(u*(w/2-20),0,v*(d/2-20)),segments:20})
    s.solid([u*(w/2-25),15,v*(d/2-25)],[50,30,50])
  }
  // A flat oval column that hides the cable.
  const ring=y=>Array.from({length:32},(_,i)=>[37*Math.cos(i/16*Math.PI),y,-20+58*Math.sin(i/16*Math.PI)])
  s.loft([ring(29),ring(220),ring(430),ring(h-6)],black,{crease:50,caps:false})
  s.solid([0,25,0],[w,50,d]); s.solid([0,340,-20],[74,600,116])
}

// LEAK Stereo 130 in its walnut cabinet: 326 x 276 x 146 on feet of 13.
export function leak(s,{wood}) {
  const [w,h]=[326,133], low=13, front=120, back=-124, lip=12, sunk=4, z=front-sunk, y=low+h/2
  cabinet(s,[w,h],low,[back+3,front],wood,lip,sunk)
  for (const x of [-101,101]) for (const v of [-88,84]) s.lathe([[0,0],[17,0],[19,1.4],[19,low+.5]],soot,{matrix:move(x,0,v),segments:26})
  const silver=['#cbcbc8','matte'], panel=[w-2*lip+1,h-2*lip+1], bottom=low+lip-.5
  s.box([0,y+15,z-2],[panel[0],panel[1]-30,5],silver,{bevel:.6,cuts:[6,2,1]})
  s.box([0,bottom+15,z-2],[panel[0],30,5],black,{bevel:.6,cuts:[6,1,1]})
  // Knobs with a dark grip and a bright face.
  const knob=(x,at,r,deep)=>{
    const m=ahead(x,at,z)
    s.lathe([[r,.4],[r,deep-1],[r-1,deep],[r*.92,deep]],soot,{matrix:m,segments:40})
    s.lathe([[r*.92,deep],[r*.9,deep+.5],[0,deep+.5]],['#dcdcda','satin'],{matrix:m,segments:40})
  }
  for (const x of [-103,103]) knob(x,87,18,21)
  for (const x of [-53,15,52]) knob(x,87,7,15)
  s.box([-20.5,87,z+2],[13.5,7,5],['#dededb','matte'],{bevel:1})
  s.box([128,49,z+2],[13,7,5],['#dededb','matte'],{bevel:1})
  s.lathe([[1.5,.4],[1.3,1.4],[0,1.7]],['#b3201c','matte'],{matrix:ahead(116,49,z),segments:12})
  s.lathe([[5,.4],[4.4,1],[0,1]],['#2b1213','matte'],{matrix:ahead(-90,41,z),segments:20})
  s.lathe([[5.6,.4],[5.2,1.4],[3.6,1.4],[3.4,.6]],steel,{matrix:ahead(70,41,z),segments:20})
  s.lathe([[3.5,.7],[0,.7]],hole,{matrix:ahead(70,41,z),segments:16})
  // Slots in the top let the warm air out.
  for (let i=-6;i<=6;i++) s.box([i*13,low+h-.2,-52],[5,.8,86],hole,{bevel:.2})
  s.box([0,y,back+1],[panel[0]+1,panel[1]+1,5],['#c4c5c5','matte'],{bevel:1,cuts:[6,3,1]})
  for (const x of [-32,2]) for (const [at,tone] of [[y+20,'#7c1f1d'],[y,'#151515']]) s.rod([-x-54,at,back],[-x-54,at,back-14],8,[tone,'rubber'],{segments:14,round:1.5})
  for (const x of [71,85,101,115]) for (const at of [y-22,y-8]) s.rod([x,at,back],[x,at,back-10],4.6,brass,{segments:12,round:.8})
  s.box([-124,y-10,back-1],[30,32,4],soot,{bevel:1}); s.box([-124,y+26,back-1],[22,15,4],soot,{bevel:1})
  s.solid([0,y,0],[w,h,240]); s.block(0,0,w,240)
}
