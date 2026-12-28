import { ahead, move, rect, rounded, spun } from './parts.js'

// Appliances for the kitchen, the laundry and the wardrobe. The outer sizes
// are the makers'; doors, panels and handles are measured on photographs.
// No names or logos.
const dark=['#1a1b1c','matte'], soot=['#0f1010','matte'], hole=['#060606','rubber'], rubber=['#151516','rubber']
const grey=['#575452','matte'], black=['#050607','glass'], steel=['#8d9298','polished']
const circle=(r,n=48)=>Array.from({length:n},(_,i)=>[r*Math.cos(i/n*Math.PI*2),r*Math.sin(i/n*Math.PI*2)])
export const darker=([hex,kind],k)=>['#'+[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*k).toString(16).padStart(2,'0')).join(''),kind]

// The thin gap around a flap.
export function seam(s,[x,y,w,h],z,paint) {
  for (const v of [-1,1]) {
    s.box([x,y+v*h/2,z],[w+2,2,1],paint,{bevel:.3})
    s.box([x+v*w/2,y,z],[2,h-2,1],paint,{bevel:.3})
  }
}

// ---- Refrigerators. A dark cabinet, a black seal and doors of 62 with a
// coloured sheet in front.
function cabinet(s,[w,d,h],door) {
  const back=-d/2, front=d/2-door-10, tall=h-62
  s.box([0,34+tall/2,(back+front)/2],[w-4,tall,front-back],grey,{bevel:2,cuts:[4,8,4]})
  s.box([0,34+tall/2,front+5],[w-26,tall-22,12],hole,{bevel:1})
  for (const u of [-1,1]) for (const v of [-1,1]) s.rod([u*(w/2-70),0,v*(d/2-120)],[u*(w/2-70),36,v*(d/2-120)],19,rubber,{segments:16})
  s.solid([0,h/2+15,-20],[w,h-40,d-60]); s.block(0,0,w,d)
}
function door(s,[x,y,w,h],front,deep,paint) {
  s.box([x,y,front-3-(deep-3)/2],[w,h,deep-3],dark,{bevel:2,cuts:[3,5,1]})
  s.box([x,y,front-3],[w-1,h-1,6],paint,{bevel:1.6,cuts:[4,7,1]})
}
// Samsung Bespoke with four doors. A handle channel runs between the upper
// and the lower ones, 54 % of the way down.
export const fridge4=(w,d)=>(s,{front:paint})=>{
  const h=1853, deep=62, z=d/2, gap=9, low=30, top=836, next=880, wide=(w-gap)/2
  cabinet(s,[w,d,h],deep)
  for (const u of [-1,1]) {
    const x=u*(gap+wide)/2
    door(s,[x,(low+top)/2,wide,top-low],z,deep,paint)
    door(s,[x,(next+h)/2,wide,h-next],z,deep,paint)
    // The grips at both ends of the channel.
    s.box([u*(w/2-54),(top+next)/2,z-24],[100,next-top-4,36],['#2b2c2d','satin'],{bevel:3})
    s.box([u*(w/2-66),14,z-46],[120,26,70],rubber,{bevel:4})
    s.box([u*(w/2-52),h-13,z-deep-40],[84,24,74],dark,{bevel:3})
  }
  s.box([0,(top+next)/2,z-44],[w-6,next-top+16,24],soot,{bevel:1})
  s.box([0,h/2,z-46],[gap+10,h-70,24],soot,{bevel:1})
  s.box([0,14,z-50],[90,24,50],rubber,{bevel:4})
}
// One door with the handle in its left edge.
export function fridge1(s,{front:paint}) {
  const [w,d,h]=[595,688,1853], deep=62, z=d/2
  cabinet(s,[w,d,h],deep)
  door(s,[0,(30+h)/2,w,h-30],z,deep,paint)
  s.box([-w/2+2.6,1100,z-24],[5.2,112,42],soot,{bevel:1})
  s.box([w/2-60,h-13,z-deep-40],[96,24,74],dark,{bevel:3})
  for (const u of [-1,1]) s.box([u*(w/2-66),14,z-46],[100,26,64],rubber,{bevel:4})
}

// ---- Laundry. The door is a ring of black glass around a bowl of glass,
// through which the drum is seen.
function drumDoor(s,x,y,z,{r,window:open,dryer}) {
  const at=ahead(x,y,z)
  s.lathe([[r,-3],[r,16],[r-2.5,27],[r-10,35],[r-26,39],[open+8,42],[open,40.5]],black,{matrix:at,segments:72})
  s.lathe([[open,40.5],[open-2,43],[open-7,43],[open-9,38]],dryer ? ['#3a3f46','satin'] : steel,{matrix:at,segments:72})
  drum(s,at,open,dryer)
}
// Behind the glass, from a radius of `open` less 9 inwards. The y axis of
// `at` looks to the front.
export function drum(s,at,open,dryer) {
  const glass=['#0b0e13','glass'], steelDark=['#5b626b','satin']
  if (dryer) {
    s.lathe([[open-9,38],[open-14,10],[open-20,-20],[open-22,-34]],['#171b20','satin'],{matrix:at,segments:56})
    s.lathe([[open-21.6,-34],[34,-30],[0,-30]],['#757b83','satin'],{matrix:at,segments:56})
    // Rows of holes, and six bright ribs between them.
    for (let i=0;i<6;i++) {
      const a=(i+.5)/3*Math.PI, turned=at.clone().multiply(spun(a))
      s.box([0,0,0],[open-62,6,11],['#c3c7cb','polished'],{bevel:2,matrix:turned,shape:p=>{ p.x+=(open+34)/2-10; p.y-=28 }})
      for (const [q,n] of [[.46,3],[.62,4],[.78,6]]) for (let k=0;k<n;k++) {
        const b=a+Math.PI/6+((k+.5)/n-.5)*.62
        s.lathe([[4.4,-29.2],[0,-29.2]],hole,{matrix:at.clone().multiply(move((open-20)*q*Math.cos(b),0,(open-20)*q*Math.sin(b))),segments:8})
      }
    }
    s.lathe([[34,-31],[33,-22],[28,-18],[0,-17]],['#1b1e22','satin'],{matrix:at,segments:32})
    s.lathe([[15,-17.4],[14,-15],[0,-14.5]],steel,{matrix:at,segments:24})
  } else {
    // The bowl reaches into the drum.
    s.lathe([[open-9,38],[open-18,0],[open-30,-44],[open-52,-70],[open-90,-84]],glass,{matrix:at,segments:56})
    s.lathe([[open-89.6,-84],[60,-88],[0,-90]],['#2a323c','satin'],{matrix:at,segments:56})
    for (let i=0;i<3;i++) {
      const turned=at.clone().multiply(spun((i/3+1/12)*Math.PI*2+Math.PI/3))
      s.box([0,0,0],[open-58,18,40],steelDark,{bevel:8,cuts:[3,1,1],matrix:turned,shape:p=>{
        const along=(p.x+(open-58)/2)/(open-58)
        p.z*=.6+.5*along
        p.x+=(open-58)/2+18
        p.y-=78-along*along*26
      }})
    }
    s.lathe([[30,-92],[29,-74],[24,-70],[0,-69]],['#20262e','satin'],{matrix:at,segments:32})
    s.lathe([[14,-69.5],[12,-67],[0,-66.5]],steel,{matrix:at,segments:20})
  }
}
function feet(s,w,d) {
  for (const u of [-1,1]) for (const v of [-1,1]) s.rod([u*(w/2-55),0,v*(d/2-90)],[u*(w/2-55),13,v*(d/2-90)],24,rubber,{segments:18})
}
// The control strip is a separate part, with a groove below it to pull the
// door by.
const machine=dryer=>(s,{body})=>{
  const w=686, d=dryer ? 872 : 875, h=984, z=d/2-43, y=521, open=dryer ? 172 : 200, line=darker(body,.62)
  feet(s,w,d)
  s.box([0,(9+h)/2,(-d/2+z-20)/2],[w-.8,h-9,z-20+d/2],body,{bevel:3,cuts:[4,7,5],skip:[2,1]})
  s.plate(rect(w,842,0,9+421),24,body,{z:z-12,holes:[[0,y,open+4]]})
  s.box([0,h-51.5,z-13],[w,103,26],body,{bevel:3,cuts:[6,2,1]})
  // The groove leans backwards and lies in the shade.
  s.box([0,865.5,z-20],[w-4,40,14],darker(body,.80),{bevel:1,cuts:[4,1,1]})
  drumDoor(s,0,y,z,{r:304,window:open,dryer})
  s.lathe([[29,-1],[29,3],[27,4]],line,{matrix:ahead(0,932,z),segments:40})
  s.lathe([[26,3],[25.6,17],[24,19],[0,19.4]],['#d9d3cd','satin'],{matrix:ahead(0,932,z),segments:44})
  s.plate(rounded(166,34,3,160,932),1,['#3e4043','glass'],{z:z+.3})
  for (const [x,wide] of [[104,30],[172,12],[196,9],[220,9]]) s.plate(rect(wide,7,x,936),1,['#c9ccce','matte'],{z:z+.6})
  if (dryer) seam(s,[148,98,322,172],z+.1,line)
  else seam(s,[-162,72,156,124],z+.1,line)
  s.box([0,h/2,-d/2-.2+1],[w-90,h-150,2],darker(body,.9),{bevel:.8})
  s.solid([0,h/2,-20],[w,h,d-40]); s.block(0,0,w,d)
}
export const washer=machine(false), dryer=machine(true)

// Samsung Bespoke AI, a washer below and a dryer above in one body.
export function washTower(s,{body}) {
  const [w,d,h]=[686,875,1890], z=d/2-43, line=darker(body,.6), gap=['#101112','matte']
  feet(s,w,d)
  s.box([0,(9+h)/2,(-d/2+z-20)/2],[w-.8,h-9,z-20+d/2],body,{bevel:3,cuts:[4,12,5],skip:[2,1]})
  const [one,two]=[968,1126]
  s.plate(rect(w,one-9,0,(9+one)/2),24,body,{z:z-12,holes:[[0,512,204]]})
  s.plate(rect(w,h-two-7,0,(two+5+h)/2),24,body,{z:z-12,holes:[[0,1478,176]]})
  s.box([0,(one+6+two)/2,z-13],[w,two-one-6,26],body,{bevel:1.5,cuts:[6,2,1]})
  for (const y of [one+3,two+3]) s.box([0,y,z-14],[w-3,16,20],gap,{bevel:1})
  drumDoor(s,0,512,z,{r:300,window:196})
  drumDoor(s,0,1478,z,{r:300,window:172,dryer:true})
  s.plate(rounded(196,104,9,0,(one+two)/2+2),1.4,black,{z:z+.5})
  s.plate(rounded(168,78,4,0,(one+two)/2+2),1,['#141c28','glass'],{z:z+1.2})
  for (const [y,wide,tone] of [[1066,54,'#cfd6dd'],[1040,86,'#5f7f9e'],[1028,64,'#5f7f9e']]) s.plate(rect(wide,6,-70+wide/2,y),1,[tone,'matte'],{z:z+1.6})
  seam(s,[-219,896,188,102],z+.1,line)
  seam(s,[-160,70,150,112],z+.1,line)
  s.box([0,h/2,-d/2+.8],[w-90,h-150,2],darker(body,.9),{bevel:.8})
  s.solid([0,h/2,-20],[w,h,d-40]); s.block(0,0,w,d)
}

// ---- LG Styler: 600 x 620 x 1965. The left strip of the door carries the
// controls.
export function styler(s,{front:paint}) {
  const [w,d,h]=[600,620,1965], z=d/2, deep=56, back=-z, side=['#cfcfd0','matte'], strip=88
  s.box([0,20,-4],[w,40,d-8],soot,{bevel:2})
  s.box([0,(42+h-5)/2,(back+z-deep-8)/2],[w-3,h-47,z-deep-8-back],side,{bevel:2.5,cuts:[4,9,4]})
  s.box([0,(42+h-5)/2,z-deep-4],[w-30,h-70,12],hole,{bevel:1})
  s.box([0,(44+h)/2,z-3-(deep-3)/2],[w,h-44,deep-3],dark,{bevel:2,cuts:[3,8,1]})
  s.box([-(w-strip)/2+.5,(44+h)/2,z-3],[strip-1,h-46,6],black,{bevel:1})
  s.box([strip/2,(44+h)/2,z-3],[w-strip-2,h-46,6],paint,{bevel:1.4,cuts:[4,9,1]})
  // The signs next to where a finger touches.
  for (const [i,wide] of [22,14,14,18,14].entries()) s.plate(rect(wide,2.6,-w/2+46,1330-i*48),.8,['#8f9498','matte'],{z:z+.2})
  s.solid([0,h/2,0],[w,h,d-10]); s.block(0,0,w,d)
}

// ---- LG PuriCare 360 Alpha with its head lying flat: two ribbed drums that
// widen downwards, 377 at the foot and 1100 high.
export function purifier(s,{ribs,head}) {
  const drum=(low,high,below,above)=>{
    const ring=(y,r)=>circle(r,72).map(([x,z])=>[x,y,z])
    s.loft([ring(low,below-3),ring(low+3,below),...[.33,.66].map(t=>ring(low+t*(high-low),below+t*(above-below))),ring(high-3,above),ring(high,above-3)],
      ribs,{crease:60,caps:false})
  }
  const dull=['#1c1d1f','matte'], chrome=['#c2c4c7','polished']
  s.lathe([[0,0],[176,0],[186,4],[188.5,9],[188.5,14]],['#8f8d88','satin'],{segments:72})
  s.lathe([[188.5,14],[187,27],[183,30]],dull,{segments:72})
  drum(28,470,187.5,179)
  // Between the drums the air comes out of a black funnel.
  s.lathe([[176.5,468],[172,474],[164,468],[128,486],[112,500],[108,540],[150,552]],dull,{segments:72})
  for (const [r,y] of [[156,473],[148,477],[140,481]]) s.lathe([[r+2,y-2],[r+1.4,y+1.4],[r-1.4,y+1.4],[r-2,y-1]],soot,{segments:64})
  s.lathe([[112,512],[172,518],[173,521],[171,523],[108,520]],chrome,{segments:72})
  s.lathe([[150,550],[174,552]],dull,{segments:72})
  s.lathe([[0,549.5],[150,549.5],[174,551]],dull,{segments:72})
  drum(550,998,178,166.5)
  s.lathe([[164,997],[160,1003],[150,998],[146,1006],[146,1024]],dull,{segments:72})
  s.lathe([[140,1018],[157,1018],[160.5,1022],[161,1030],[161,1084],[159.5,1090],[156,1092]],head,{segments:72})
  // The outlet on top, with fins around a silver dish and its display.
  s.lathe([[156.5,1092],[152,1093.5],[150,1088],[112,1088]],soot,{segments:72})
  for (let i=0;i<60;i++) {
    const a=i/30*Math.PI
    s.box([0,0,0],[38,7,1.8],dull,{bevel:.3,matrix:move(0,1088.6,0).multiply(spun(a)).multiply(move(131,0,0))})
  }
  s.lathe([[113,1092.6],[112.6,1094],[110,1097],[105,1099],[58,1100],[56,1099]],['#c9cbcd','satin'],{segments:64})
  s.lathe([[113,1087],[113,1092.8]],soot,{segments:64})
  s.lathe([[56.5,1099],[0,1099]],black,{segments:48})
  s.solid([0,250,0],[330,440,330]); s.solid([0,775,0],[310,450,310]); s.solid([0,1055,0],[280,80,280]); s.solid([0,510,0],[220,90,220])
  s.block(0,0,377,377)
}

// ---- Samsung Bespoke AI Steam: a station of 445 x 510 x 547 with the robot
// of 359 x 364 x 100 half inside.
export function robotStation(s,{body}) {
  const [w,d,h]=[445,510,547], back=-d/2, front=back+300, r=22, arch=132, inner=w/2-24
  // A body with round upright edges, on two legs beside the robot.
  const ring=(y,inset=0)=>rounded(w-2*inset,front-back-2*inset,Math.max(4,r-inset),0,(front+back)/2).map(([x,z])=>[x,y,z])
  s.loft([ring(arch),ring(330),ring(h-30),ring(h-22)],body,{crease:40})
  s.loft([ring(h-22,1),ring(h-5,1),ring(h-1.5,2.4),ring(h,6)],soot,{crease:50})
  s.box([0,h-.4,(front+back)/2-20],[250,1.4,150],['#26272a','satin'],{bevel:.5})
  // Below, the same outline around the opening for the robot.
  const legs=y=>{
    const all=ring(y), cut=[[inner,front],[inner,back+20],[-inner,back+20],[-inner,front]].map(([x,z])=>[x,y,z])
    return [...all.slice(0,5),...cut,...all.slice(5)]
  }
  s.loft([legs(0),legs(arch+1)],body,{crease:30,caps:false})
  for (const u of [-1,1]) s.box([u*(inner-2),arch/2+4,(front+back)/2+4],[6,arch,front-back-30],soot,{bevel:1})
  s.box([0,arch-3,(front+back)/2+4],[2*inner,10,front-back-26],soot,{bevel:1})
  s.box([0,arch/2,back+12],[w-30,arch,16],soot,{bevel:2})
  // The ramp.
  s.loft([[back+10,20],[front,20],[front+40,16],[d/2-10,6],[d/2,2.5]].map(([z,y])=>
    [[-1,0],[1,0],[1,y],[-1,y]].map(([u,q])=>[u*(inner-3-Math.max(0,z-front)*.10),q,z])),soot,{crease:20})
  // The robot stands on it.
  const z=d/2-12-182, low=16, white=body
  const disc=(k,y)=>circle(179.5*k,72).map(([x,q])=>[x,low+y,z+q*182/179.5])
  s.loft([disc(.90,8),disc(.965,12),disc(.985,22)],soot,{crease:50})
  s.loft([disc(.985,22),disc(1,26),disc(1,66),disc(.99,72)],white,{crease:50,caps:false})
  s.loft([disc(.99,72),disc(.965,75),disc(.955,74)],soot,{crease:40,caps:false})
  s.loft([disc(.955,74),disc(.945,78),disc(.90,80)],white,{crease:60})
  // The tower of the laser, the camera in the front and two slots beside it.
  s.lathe([[38,79],[37,92],[35,94],[0,94]],soot,{matrix:move(0,low,z-20),segments:40})
  s.lathe([[31,93],[30,98.5],[27,100],[0,100]],white,{matrix:move(0,low,z-20),segments:40})
  s.box([0,low+46,z+179],[74,44,12],['#0b0c0e','glass'],{bevel:3,cuts:[4,1,1],shape:p=>{ p.z-=p.x*p.x/365 }})
  for (const u of [-1,1]) {
    const a=u*.62
    s.box([0,0,0],[40,13,5],soot,{bevel:2,matrix:move(181.5*Math.sin(a),low+48,z+184*Math.cos(a)).multiply(spun(a)).multiply(move(0,0,-3.4))})
  }
  s.solid([0,335,(front+back)/2],[w,410,front-back]); s.solid([0,60,z],[300,90,300])
  for (const u of [-1,1]) s.solid([u*(w/2-13),70,(front+back)/2],[50,140,front-back])
  s.block(0,0,w,d)
}
