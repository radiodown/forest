import { behind, move, rect, rounded } from './parts.js'

// Televisions. The outer sizes are the makers'; thickness of the panel,
// bezel, housing and feet are measured on photographs. No names or logos.
const dark=['#17181a','matte'], shell=['#1f2022','matte'], screen=['#0c0d0f','glass'], metal=['#6d6f75','satin'], rubber=['#121213','rubber']

// A profile of [z, y] that runs along x.
const along=(s,x0,x1,profile,paint,options)=>s.loft([x0,x1].map(x=>profile.map(([z,y])=>[x,y,z])),paint,options)

// LG OLED evo C6: a sheet of 5 mm whose lower part carries a housing of two
// thirds of its width. foot: [width, depth] and what it lifts the sheet by.
export const oled=(w,h,d,foot)=>s=>{
  const [low,front]=foot ? [foot[2],foot[1]/2-79] : [0,d/2], sheet=5, mid=low+h/2
  s.box([0,mid,front-sheet/2],[w,h,sheet],['#2b2c2f','satin'],{bevel:.8,cuts:[8,5,1]})
  s.plate(rect(w-5,h-5,0,mid),.6,screen,{z:front})
  const tall=h*.61
  s.box([0,low+tall/2+1,front-sheet-(d-sheet)/2+.5],[w*.67,tall,d-sheet],shell,{bevel:5,cuts:[8,5,1],skip:[2,1]})
  // Vents and the cover of the cables.
  for (let i=-12;i<=12;i++) s.box([i*w*.024,low+tall*.42,front-d-.2],[w*.016,7,.8],['#0b0b0c','matte'],{bevel:.3})
  s.box([0,low+tall*.16,front-d-.6],[w*.24,tall*.22,2],dark,{bevel:.8})
  s.solid([0,mid,front-15],[w,h,40]); s.solid([0,low+h*.3,front-d/2],[w*.67,h*.6,d])
  if (!foot) return void s.block(0,0,w,d)
  const [wide,deep,lift]=foot, a=deep/2, neck=front-26
  // The bright slope in front, and the heavier foot behind the screen.
  along(s,-wide/2,wide/2,[[a,0],[a,2.5],[neck+18,lift*.62],[neck+6,lift*.62],[neck+6,0]],metal)
  along(s,-wide/2+4,wide/2-4,[[neck+8,0],[neck+8,lift*.6],[neck-10,lift+14],[neck-26,lift+12],[-a+4,lift*.55],[-a,lift*.5],[-a,0]],dark)
  s.box([0,lift*.8,neck+4],[wide*.93,lift*.9,24],dark,{bevel:2})
  s.solid([0,lift*.4,0],[wide,lift*.8,deep]); s.block(0,0,wide,deep)
}

// An evening by the sea, drawn for this page: bands between waves in the
// one plane, so that none covers another.
function picture(s,w,h,mid,z) {
  const steps=36, wave=(y,...parts)=>Array.from({length:steps+1},(_,i)=>{
    const u=i/steps
    return [(u-.5)*w,mid+h*(y+parts.reduce((sum,[size,often,shift])=>sum+size*Math.sin((u*often+shift)*Math.PI*2),0))]
  })
  const lines=[wave(.5),wave(.17,[.012,1.3,.1]),wave(.03,[.020,1.1,.62],[.008,3.1,.2]),wave(-.09,[.026,.9,.05],[.007,4.3,.5]),
    wave(-.23,[.020,1.4,.4]),wave(-.5)]
  const tones=['#dcc9ae','#c99b7a','#8d8f93','#51697a','#2c414f']
  const sun=[w*.19,mid+h*.325,h*.075]
  tones.forEach((tone,i)=>s.plate([...lines[i+1],...lines[i].toReversed()],1,[tone,'matte'],{z,holes:i ? [] : [sun]}))
  s.plate(Array.from({length:40},(_,i)=>[sun[0]+sun[2]*Math.cos(i/20*Math.PI),sun[1]+sun[2]*Math.sin(i/20*Math.PI)]),1,['#c4573a','matte'],{z})
}
// Samsung The Frame: a picture in a passe-partout behind a flat bezel.
// feet: how far apart they stand, how deep they are and what they lift.
export const frame=(w,h,d,feet)=>(s,{bezel})=>{
  const low=feet ? feet[2] : 0, mid=low+h/2, front=d/2, rim=11, mat=Math.round(w*.051)
  s.box([0,mid,-front+(d-3)/2],[w-5,h-5,d-3],shell,{bevel:2,cuts:[8,5,1],skip:[2,1]})
  for (const v of [-1,1]) {
    s.box([0,mid+v*(h-rim)/2,1.5],[w,rim,d-3],bezel,{bevel:1,cuts:[8,1,1]})
    s.box([v*(w-rim)/2,mid,1.5],[rim,h-2*rim+2,d-3],bezel,{bevel:1,cuts:[1,6,1]})
  }
  const face=front-4, [a,b]=[w-2*mat,h-2*mat], paper=['#e9e8e3','matte']
  for (const v of [-1,1]) {
    s.plate(rect(w-2*rim+2,mat-rim+1,0,mid+v*(h/2-rim+1-(mat-rim+1)/2)),1,paper,{z:face})
    s.plate(rect(mat-rim+1,b,v*(w/2-rim+1-(mat-rim+1)/2),mid),1,paper,{z:face})
    // The cut edge of the paper lies in the shade.
    s.plate(rect(a,2,0,mid+v*(b/2-1)),1.2,['#c4c1ba','matte'],{z:face})
    s.plate(rect(2,b,v*(a/2-1),mid),1.2,['#c4c1ba','matte'],{z:face})
  }
  picture(s,a-4,b-4,mid,face)
  s.solid([0,mid,0],[w,h,40])
  if (!feet) return void s.block(0,0,w,d)
  const [span,deep]=feet
  for (const v of [-1,1]) {
    const x=v*(span/2-8)
    s.bent([[deep/2,4.2],[deep*.3,8],[deep*.1,18],[0,21],[-deep*.1,18],[-deep*.3,8],[-deep/2,4.2]],x,15,8,dark,{steps:24,edge:1.6})
    s.box([x-v*7,(low+24)/2+1,0],[13,low-14,16],dark,{bevel:1.5,shape:p=>{ p.x-=v*p.y*.3 }})
    s.solid([x,12,0],[50,24,deep])
  }
  s.block(0,0,span,deep)
}

// LG StanbyME 2: 623 x 364 of screen, 28.5 thick, on a pole at the back of
// a round foot of 398. Top at 1265.
export function stanbyme(s,{body}) {
  const [w,h,d]=[623,364,28.5], high=1265, mid=high-h/2, front=74, pole=-138, r=17
  s.lathe([[190,3],[196,3],[199,7],[199,16],[193,24],[181,28],[60,30],[0,30]],body,{segments:72})
  s.lathe([[0,0],[189,0],[191,4]],rubber,{segments:48})
  s.rod([0,26,pole],[0,1040,pole],r,body,{segments:24})
  s.lathe([[26,29],[25,33],[r,34]],body,{matrix:move(0,0,pole),segments:28})
  // The joint, and an arm that rises to the middle of the screen.
  s.rod([-27,1052,pole],[27,1052,pole],23,body,{segments:26,round:3})
  s.rod([0,1052,pole],[0,mid-6,front-d-14],17,body,{segments:20})
  s.lathe([[52,0],[52,10],[49,14],[0,14]],body,{matrix:behind(0,mid,front-d),segments:36})
  s.loft([[front-d,6],[front-d+3,1.5],[front-d+7,0],[front-6,0],[front-2,.8],[front,3.2]].map(([z,inset])=>
    rounded(w-2*inset,h-2*inset,Math.max(4,15-inset),0,mid).map(([x,y])=>[x,y,z])),body,{crease:28})
  s.plate(rounded(w-26,h-26,5,0,mid),.6,screen,{z:front+.2})
  s.solid([0,mid,front-14],[w,h,30]); s.solid([0,520,pole],[40,1040,40]); s.solid([0,15,0],[340,30,340])
  s.block(0,0,398,398)
}
