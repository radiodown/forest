import { Matrix4, Quaternion, Vector3 } from 'three'

// Floor version: base 330 mm, lower joint at 1030, 1620 mm high with one
// arm upright and one level. The arm length follows from the difference to
// the full extension of 2260 mm and the silhouette drawing. The table
// version has the same arms on a base of 230 mm: 645 and 1290 mm high.
const armLength=485
const add=(p,[x,y],k=1)=>[p[0]+x*k,p[1]+y*k,p[2]]
const dirOf=angle=>[Math.sin(angle),Math.cos(angle)]

function joint(s,p,metal,r=11) {
  for (const z of [-1,1]) s.rod([p[0],p[1],z*5],[p[0],p[1],z*11],r,metal,{segments:16,round:1.2})
  s.rod([p[0],p[1],-14],[p[0],p[1],14],4.6,['#2a2a2b','rubber'],{segments:12})
}

// One arm: an extruded profile between two slim ends, the lever at its
// upper joint, and the steel wire from there to the spring inside.
function arm(s,from,dir,side,{metal,body}) {
  const to=add(from,dir,armLength), out=[dir[1]*side,-dir[0]*side]
  s.rod(add(from,dir,6),add(from,dir,58),4.6,metal)
  s.rod(add(from,dir,50),add(to,dir,-50),7.6,body,{segments:16,round:1})
  s.rod(add(from,dir,46),add(from,dir,58),9,metal,{segments:16,round:1})
  s.rod(add(to,dir,-58),add(to,dir,-46),9,metal,{segments:16,round:1})
  s.rod(add(to,dir,-58),add(to,dir,-6),4.6,metal)
  const horn=add(add(to,out,42),dir,14)
  s.rod(to,horn,3.4,metal,{end:2.6})
  s.rod([horn[0],horn[1],-4],[horn[0],horn[1],4],4,metal)
  s.rod(horn,add(add(from,dir,62),out,8),.7,['#c9cbcb','polished'],{segments:5})
  return to
}

// tilt: 0 lets the shade face straight down.
function head(s,at,dir,tilt,{metal,shade},lamp,light) {
  const axis=[Math.sin(tilt),-Math.cos(tilt)]
  let across=[-axis[1],axis[0]]
  if (across[0]*dir[0]+across[1]*dir[1]<0) across=across.map(n=>-n)
  const neck=add(at,across,18), side=add(at,across,64)
  joint(s,at,metal,10)
  s.rod(at,neck,5,metal)
  s.rod(neck,side,15,shade,{segments:20,round:3})
  s.rod(add(neck,across,8),add(neck,across,14),16.4,metal,{segments:20})
  const cap=add(add(at,across,96),axis,-24)
  const matrix=new Matrix4().compose(new Vector3(...cap),
    new Quaternion().setFromUnitVectors(new Vector3(0,1,0),new Vector3(axis[0],axis[1],0)),new Vector3(1,1,1))
  // Outside, over the rolled rim, then up the bright inside.
  s.lathe([[13,0],[29,0],[32.5,1.5],[34.5,5],[84,112],[85,114.5],[83.4,115.5]],shade,{matrix,segments:48})
  s.lathe([[83.4,115.5],[82,113],[33,7]],['#eceae4','reflector'],{matrix,segments:48,lamp})
  s.lathe([[33,7],[0,7]],['#eceae4','reflector'],{matrix,segments:48,lamp})
  // The light at the closed end, and the source itself.
  s.lathe([[0,.4],[13,.4]],['#fff1d8','bulb'],{matrix,segments:24,lamp})
  const bulb=add(cap,axis,40)
  s.rod(add(cap,axis,8),bulb,19,['#fff1d8','bulb'],{end:24,segments:24,round:4,lamp})
  const grip=add(side,across,-6)
  s.rod(grip,add(add(grip,axis,72),across,-26),2.6,metal,{segments:8,round:1})
  s.lamps.push({at:add(cap,axis,66),aim:[axis[0],axis[1],0],...light,inner:28,outer:64,near:62})
}

export function tolomeoFloor(s,{metal,body,shade},pose={}) {
  const {lower=.12,upper=1.60,tilt=.06}=pose
  // Fine turned grooves on the base.
  const base=[[0,17],[13,17]]
  for (let r=22;r<150;r+=11) base.push([r,16.4],[r+5.5,14.4])
  base.push([154,16.4],[158,15],[163,12.5],[165,9],[165,3],[162,0],[0,0])
  s.lathe(base.toReversed(),metal,{segments:56})
  s.lathe([[0,1012],[9.4,1012],[9.4,64],[15,40],[17,17]].toReversed(),metal,{segments:24})
  const cable=['#1a1a1b','rubber']
  for (const y of [360,690,950]) s.rod([0,y,0],[0,y+12,0],11.6,cable,{segments:18,round:1})
  const foot=[0,1030,0]
  s.rod([0,1008,0],foot,5,metal)
  joint(s,foot,metal)
  const a=dirOf(lower), b=dirOf(upper)
  const elbow=arm(s,foot,a,-1,{metal,body})
  joint(s,elbow,metal)
  const wrist=arm(s,elbow,b,-1,{metal,body})
  head(s,wrist,b,tilt,{metal,shade},s.lamps.length,{lumens:615,kelvin:2700})
  // The cable hangs in loops at each joint and runs down along the pole.
  s.tube([[wrist[0]-8,wrist[1]-4,3],[wrist[0]+14,wrist[1]-38,6],[wrist[0]+38,wrist[1]-20,4],[wrist[0]+52,wrist[1]-6,0]],2.3,cable,{steps:20})
  s.tube([[elbow[0]+b[0]*62,elbow[1]+b[1]*62-7,2],[elbow[0]+b[0]*30,elbow[1]+b[1]*30-24,4],[elbow[0]-a[0]*26+4,elbow[1]-a[1]*34-8,4],[elbow[0]-a[0]*66,elbow[1]-a[1]*66,3]],2.3,cable,{steps:20})
  s.tube([[a[0]*60,1030+a[1]*60,3],[a[0]*18+24,1052,8],[34,1000,8],[17,950,4],[13,940,3],[20,830,6],[13,700,3],[17,520,5],[13,366,3],[19,200,5],[14,60,4],[26,24,8],[90,17,24],[158,14,48],[210,3,78],[300,2.5,150]],2.5,cable,{steps:72,sides:5})
  s.solid([0,9,0],[300,18,300])
  s.solid([0,520,0],[30,1000,30])
  s.block(0,0,280,280)
}

export function tolomeoTable(s,{metal,body,shade},pose={}) {
  const {lower=.32,upper=1.42,tilt=.10}=pose
  const base=[[0,17],[12,17]]
  for (let r=20;r<106;r+=10) base.push([r,16.4],[r+5,14.6])
  base.push([108,15],[112.5,12.5],[115,9],[115,3],[112,0],[0,0])
  s.lathe(base.toReversed(),metal,{segments:52})
  const cable=['#1a1a1b','rubber'], foot=[0,55,0]
  s.rod([0,16,0],[0,40,0],9.4,metal,{segments:20,round:1})
  s.rod([0,38,0],foot,5,metal)
  joint(s,foot,metal)
  const a=dirOf(lower), b=dirOf(upper)
  const elbow=arm(s,foot,a,-1,{metal,body})
  joint(s,elbow,metal)
  const wrist=arm(s,elbow,b,-1,{metal,body})
  head(s,wrist,b,tilt,{metal,shade},s.lamps.length,{lumens:761,kelvin:3000})
  s.tube([[wrist[0]-8,wrist[1]-4,3],[wrist[0]+14,wrist[1]-38,6],[wrist[0]+38,wrist[1]-20,4],[wrist[0]+52,wrist[1]-6,0]],2.3,cable,{steps:20})
  s.tube([[elbow[0]+b[0]*62,elbow[1]+b[1]*62-7,2],[elbow[0]+b[0]*30,elbow[1]+b[1]*30-24,4],[elbow[0]-a[0]*26+4,elbow[1]-a[1]*34-8,4],[elbow[0]-a[0]*66,elbow[1]-a[1]*66,3]],2.3,cable,{steps:20})
  s.tube([[a[0]*60,55+a[1]*60,3],[a[0]*24-14,74,12],[-34,38,22],[-62,20,36],[-96,18,54],[-116,8,66],[-150,2.6,84],[-230,2.5,110]],2.5,cable,{steps:44,sides:5})
  s.solid([0,9,0],[200,18,200])
}
