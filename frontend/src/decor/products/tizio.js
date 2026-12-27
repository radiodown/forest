// Tizio LED: 660 mm high and 780 mm long with one arm upright and one
// level, base 110 mm. The pivots and weights follow the silhouette drawing.
// Tizio 35 has the same shape: 560 and 650 mm on a base of 100 mm.
const lowerArm=355, upperArm=500
const add=(p,[x,y],k=1)=>[p[0]+x*k,p[1]+y*k]

// A flat bar in the plane of the arms.
function bar(s,from,to,z,paint,w=13,t=6) {
  const dx=to[0]-from[0], dy=to[1]-from[1], n=Math.hypot(dx,dy)
  const [ux,uy]=[dx/n,dy/n], h=w/2
  const at=(l,v)=>[from[0]+ux*l-uy*v,from[1]+uy*l+ux*v]
  s.plate([at(-5,-h),at(n+5,-h),at(n+7,0),at(n+5,h),at(-5,h),at(-7,0)],t,paint,{z})
}
// A curved counterweight across the end of an arm.
function weight(s,at,dir,paint,size,thick) {
  const across=[-dir[1],dir[0]], outer=[], inner=[]
  for (let i=-5;i<=5;i++) {
    const v=i/5, bend=-16*v*v
    outer.push(add(add(at,across,v*size),dir,bend+thick))
    inner.push(add(add(at,across,v*size),dir,bend))
  }
  s.plate([...outer,...inner.toReversed()],62,paint)
}

export function tizio(s,{body,accent},pose={},foot=55,lumens=589) {
  const {lower=-.92,upper=1.18,tilt=0}=pose
  s.lathe([[0,0],[foot-3,0],[foot,3],[foot,80],[foot-2,84.5],[foot-6,86],[0,86]],body,{segments:48})
  // Vents around the foot.
  for (let i=0;i<9;i++) {
    const a=.25+i*.12
    s.rod([Math.cos(a)*(foot+.2),12,Math.sin(a)*(foot+.2)],[Math.cos(a)*(foot+.2),25,Math.sin(a)*(foot+.2)],1.6,['#060607','rubber'],{segments:6})
  }
  const a=[Math.sin(lower),Math.cos(lower)], b=[Math.sin(upper),Math.cos(upper)]
  const pivot=[0,295], elbow=add(pivot,a,lowerArm), end=add(elbow,b,upperArm)
  for (const side of [-1,1]) {
    const shift=[side*30,0], near=[side*23,0]
    bar(s,[side*30,72],add(pivot,shift),side*8,body,15,7)
    bar(s,add(add(pivot,shift),a,-130),add(elbow,shift),side*15,body)
    bar(s,add(add(elbow,near),b,-165),add(end,[side*15,0]),side*8,body,12)
    // The joints carry the current. Their caps are the only colour.
    for (const [x,y] of [add(pivot,shift),add(elbow,shift)]) {
      s.rod([x,y,-12.5],[x,y,12.5],4.4,accent,{segments:12})
      s.rod([x,y,side*19],[x,y,side*25],7,body,{segments:14,round:1.2})
    }
  }
  weight(s,add(pivot,a,-150),a.map(n=>-n),body,48,30)
  weight(s,add(elbow,b,-184),b.map(n=>-n),body,42,17)
  // The head stays level while the arms move.
  const [ax,ay]=[Math.cos(tilt),Math.sin(tilt)]
  const at=(u,v)=>[end[0]+u*ax-v*ay,end[1]+u*ay+v*ax]
  s.plate([at(-34,-9),at(74,-9),at(100,-2),at(66,22),at(-14,22)],66,body)
  s.plate([at(-52,16),at(-10,16),at(-6,24),at(-40,36),at(-54,34)],54,body)
  s.plate([at(-26,-11),at(68,-11),at(70,-9),at(-28,-9)],48,['#fff0d6','bulb'],{})
  const tip=at(52,-76)
  s.rod([...at(-4,-6),0],[...tip,0],.9,['#1a1a1b','rubber'],{segments:6})
  s.rod([...tip,0],[...at(56,-81),0],1.9,accent,{segments:8,round:.8})
  s.tube([[-50,8,-20],[-74,4,-34],[-130,2.6,-50],[-230,2.4,-120],[-330,2.4,-160]],2.4,['#151516','rubber'],{steps:30})
  s.lamps.push({at:[...at(22,-13),0],aim:[ay*.6,-1,0],lumens,kelvin:3000,inner:30,outer:66,near:14})
  s.solid([0,43,0],[90,86,90])
}

export function tizio35(s,paint,pose) {
  const k=.84
  tizio(s,paint,pose,50/k,191)
  s.grow(k)
}
