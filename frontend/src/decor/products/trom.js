import { darker, drum, seam } from './appliances.js'
import { ahead, behind, move, rect, rounded, spun } from './parts.js'

// LG Trom washing machines. The outer sizes are the maker's. All of them have
// a coloured sheet in front, a case behind it that is often black, and a flat
// round door of dark glass; these are measured on photographs. No names or
// logos.
const black=['#07080a','glass'], soot=['#0f1010','matte'], rubber=['#151516','rubber'], print=['#aeb3b7','matte']
const zinc=['#9b9ea1','satin'], screen=['#2f4d5c','glass'], dim=['#1b232a','glass']

// A sheet with its edges bent backwards, around the opening for the door.
export function sheet(s,w,[low,high],[z,deep],paint,hole) {
  const mid=(low+high)/2, tall=high-low
  const ring=(at,inset)=>rounded(w-2*inset,tall-2*inset,Math.max(1,5-inset),0,mid).map(([x,y])=>[x,y,at])
  s.loft([ring(z-deep,7),ring(z-deep,0),ring(z-2.4,0),ring(z-.7,.7),ring(z,2.4)],paint,{caps:false})
  s.plate(rounded(w-4.8,tall-4.8,2.6,0,mid),6,paint,{z:z-3,holes:hole ? [hole] : []})
}

// The case behind the sheet, with ribs pressed into its sides and the cover
// of the drum at the back. ribs: [distance from the front, width].
function shell(s,w,[low,high],[back,front],paint,{ribs,grips=[],cover}) {
  const mid=(low+high)/2, tall=high-low
  s.box([0,mid,(back+front)/2],[w-3,tall,front-back],paint,{bevel:3,cuts:[3,6,4],skip:[2,1]})
  for (const u of [-1,1]) {
    const side=move(u*(w/2-1.5),0,0).multiply(spun(u*Math.PI/2))
    for (const [at,wide] of ribs) s.plate(rounded(wide,tall-150,wide/2-2,-u*(front-at),mid-10),2.4,paint,{matrix:side})
    for (const [at,y] of grips) s.plate(rounded(88,30,14,-u*(front-at),y),2.8,soot,{matrix:side})
  }
  if (cover) {
    const [y,r,deep]=cover
    s.lathe([[r,-2],[r,deep*.55],[r-14,deep*.85],[r-40,deep],[0,deep]],zinc,{matrix:behind(0,y,back),segments:48})
  }
}
export function feet(s,w,back,front) {
  for (const u of [-1,1]) for (const z of [back+60,front-40]) s.rod([u*(w/2-48),0,z],[u*(w/2-48),18,z],19,rubber,{segments:18})
}

// out: how far the door stands out of the sheet. window: the radius through
// which the drum is seen.
function roundDoor(s,y,z,{r,window:open,out,rim,dryer}) {
  const at=ahead(0,y,z)
  s.lathe([[r,-4],[r,out-9],[r-1,out-6],[r-4.5,out-4.4]],rim,{matrix:at,segments:72})
  s.lathe([[r-4.5,out-4.6],[r-14,out-2.2],[r-40,out-.7],[open+14,out],[open,out-1.5],[open-1.4,out-5]],black,{matrix:at,segments:72})
  const inside=at.clone().multiply(move(0,out-39.5,0))
  if (dryer) drum(s,inside,open+9,true)
  else steelDrum(s,inside,open)
}
// The bowl of the door and the drum behind it, whose back is a star of three
// broad ribs between fields of small holes.
export function steelDrum(s,at,open) {
  const wall=['#495058','matte'], star=['#7d848b','satin'], far=open-64
  s.lathe([[open,38],[open-10,6],[open-24,-34]],['#0d1116','glass'],{matrix:at,segments:72})
  s.lathe([[open-24,-34],[open-30,-60],[far,-84],[0,-88]],wall,{matrix:at,segments:56})
  s.lathe([[open-22,-33],[open-24,-30],[open-29,-31],[open-30,-36]],['#8b9198','polished'],{matrix:at,segments:56})
  for (let i=0;i<3;i++) {
    const a=(i/3+1/4)*Math.PI*2, turned=at.clone().multiply(spun(a)), long=open-38
    // Broad at the rim, narrow at the hub, and hollow in the middle.
    s.box([0,0,0],[long,14,86],star,{bevel:5,cuts:[5,1,3],matrix:turned,shape:p=>{
      const along=p.x/long+.5
      p.z*=.40+.62*along*along
      p.y+=-80+along*along*30-(1-Math.min(1,Math.abs(p.z)/26))*5
      p.x+=long/2+6
    }})
    for (const [q,n] of [[.44,2],[.58,3],[.72,4],[.86,5]]) for (let k=0;k<n;k++) {
      const b=a+Math.PI/3+((k+.5)/n-.5)*1.02, r=(open-34)*q
      s.lathe([[4.6,-83.4+q*q*9],[0,-83.4+q*q*9]],['#23282d','satin'],{matrix:at.clone().multiply(move(r*Math.cos(b),0,r*Math.sin(b))),segments:7})
    }
  }
  s.lathe([[36,-84],[34,-70],[26,-65],[0,-64]],star,{matrix:at,segments:32})
  s.lathe([[17,-64.4],[16,-61.5],[0,-61]],['#2a2f35','satin'],{matrix:at,segments:24})
}

// The drawer for the detergent, the dial between its two buttons and the
// display. All as [x, y, width, height].
function controls(s,z,body,{drawer:[x,y,w,h],dial,side,display,out}) {
  const line=darker(body,.62)
  seam(s,[x,y,w,h],z+.1,line)
  s.plate(rounded(w*.72,24,3,x,y-19),1,darker(body,.55),{z:z+.3})
  s.plate(rounded(w*.70,12,3,x,y-24),1,darker(body,.86),{z:z+.6})
  const at=ahead(0,dial,z)
  s.lathe([[43.5,-1],[43.5,2],[41.5,3.5]],soot,{matrix:at,segments:44})
  s.lathe([[40.5,3],[40.5,out-5],[38,out-2.4],[35,out-2]],['#17181a','satin'],{matrix:at,segments:44})
  s.lathe([[35,out-2],[0,out-1.8]],black,{matrix:at,segments:44})
  for (const [wide,up] of [[22,6],[34,-5],[30,-13]]) s.plate(rect(wide,2.6,0,dial+up),.8,print,{z:z+out-1.6})
  for (const u of [-1,1]) {
    s.lathe([[11.5,-1],[11.5,1],[10.5,1.6],[0,1.6]],darker(body,.93),{matrix:ahead(u*side,dial,z),segments:24})
    s.plate(rect(6,6,u*side,dial),.8,darker(body,.6),{z:z+1.8})
  }
  const [a,b,c,d]=display
  s.plate(rounded(c,d,3,a,b),1.2,black,{z:z+.4})
  for (let i=0;i<5;i++) s.plate(rect(12,3,a+(i-2)*c*.17,b-d*.22),.8,print,{z:z+1})
}

// The washing machine of 700 x 990 x 830, and the small one of 600 x 850 x 565
// that also dries.
function washer([w,d,h],{bulge,deep,out,door,flap,ribs,grips,...panel}) {
  return (s,{body,shell:paint,rim})=>{
    const back=-d/2+bulge, z=d/2-out, [y,r,open]=door
    feet(s,w,back,z)
    shell(s,w,[12,h-1.5],[back,z-deep+2],paint,{ribs,grips,cover:bulge && [480,300,bulge]})
    s.box([0,h-1.8,(back+z-deep)/2],[w-64,2.6,z-deep-back-70],paint,{bevel:.8})
    sheet(s,w,[8,h],[z,deep],body,[0,y,open+6])
    roundDoor(s,y,z,{r,window:open,out,rim})
    controls(s,z,body,{...panel,out})
    seam(s,flap,z+.1,darker(body,.62))
    s.plate(rounded(20,8,2,flap[0],flap[1]+flap[3]/2-4),1,darker(body,.72),{z:z+.3})
    s.solid([0,h/2,(back+z)/2],[w,h,z-back]); s.block(0,0,w,d)
  }
}
export const trom=washer([700,830,990],{bulge:68,deep:52,out:27,door:[545,307,213],flap:[-206,80,163,111],
  ribs:[[126,119],[326,119],[529,119]],grips:[[126,316],[529,316]],
  drawer:[-232,912,200,112],dial:926,side:80,display:[215,925,168,41]})
export const comboSmall=washer([600,565,850],{bulge:0,deep:42,out:16,door:[451,261,171],flap:[194,79,148,103],
  ribs:[67,162,257,350,445].map(at=>[at,48]),
  drawer:[-187,769,198,92],dial:774,side:66,display:[188,774,168,40]})

// What the wide panels of black glass show.
function display(s,y,z,side) {
  s.plate(rounded(64,64,4,0,y),.8,screen,{z:z+.5})
  for (const u of [-1,1]) s.plate(rounded(38,58,4,u*56,y),.8,dim,{z:z+.5})
  for (const [x,wide] of [[-60,20],[-36,14],[60,16]]) s.plate(rect(wide,3,x,y+41),.8,print,{z:z+.5})
  for (const u of [-1,1]) for (const v of side.length>1 ? [-1,1] : [0]) s.plate(rounded(9,9,3,u*side[0],y+v*22),.8,print,{z:z+.5})
}

// One drum that washes and dries, 700 x 990 x 885, with a panel of glass
// above the door and the lid of a filter on top.
export function combo(s,{body,shell:paint,rim}) {
  const [w,d,h]=[700,885,990], bulge=68, back=-d/2+bulge, out=27, deep=52, z=d/2-out, y=539, open=215
  feet(s,w,back,z)
  shell(s,w,[12,h-1.5],[back,z-deep+2],paint,{ribs:[[140,124],[355,124],[570,124]],grips:[[140,316],[570,316]],cover:[480,300,bulge]})
  s.box([0,h-1.8,(back+z-deep)/2],[w-64,2.6,z-deep-back-70],paint,{bevel:.8})
  s.box([118,h-.6,back+200],[300,1.2,170],darker(paint,.8),{bevel:.4})
  sheet(s,w,[8,h],[z,deep],body,[0,y,open+6])
  roundDoor(s,y,z,{r:306,window:open,out,rim})
  s.plate(rounded(669,113,7,0,908),1,darker(body,.6),{z:z+.1})
  s.plate(rounded(667,111,6,0,908),1.6,black,{z:z+.3})
  display(s,908,z+1,[100])
  seam(s,[-203,79,167,112],z+.1,darker(body,.5))
  s.solid([0,h/2,(back+z)/2],[w,h,z-back]); s.block(0,0,w,d)
}

// A washing machine with a dryer on top, 700 x 1890 x 830 in all. Their panel
// lies between the two doors.
export function tromTower(s,{upper,lower,shell:paint,rim}) {
  const [w,d,h]=[700,830,1890], bulge=68, back=-d/2+bulge, out=27, deep=56, z=d/2-out, [one,two]=[966,1081]
  const ribs=[[126,123],[326,123],[529,123]], front=z-deep+2
  feet(s,w,back,z)
  shell(s,w,[12,one-14],[back,front],paint,{ribs,grips:[[529,826]],cover:[480,300,bulge]})
  shell(s,w,[one-11,h-1.5],[back,front],paint,{ribs,cover:[1420,330,bulge]})
  sheet(s,w,[8,one-1],[z,deep],lower,[0,542,223])
  sheet(s,w,[one+1,two-1],[z,deep],black)
  sheet(s,w,[two+1,h],[z,deep],upper,[0,1489,205])
  // What is seen through the joints.
  for (const y of [one,two]) s.box([0,y,z-deep/2-3],[w-4,8,deep],soot,{bevel:1})
  roundDoor(s,542,z,{r:302,window:217,out,rim})
  roundDoor(s,1489,z,{r:302,window:199,out,rim,dryer:true})
  display(s,(one+two)/2,z,[118,0])
  seam(s,[-232,893,199,93],z+.1,darker(lower,.62))
  seam(s,[-204,84,168,113],z+.1,darker(lower,.62))
  s.solid([0,h/2,(back+z)/2],[w,h,z-back]); s.block(0,0,w,d)
}
