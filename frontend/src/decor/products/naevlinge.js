import { Matrix4 } from 'three'

// NÄVLINGE. Height 520, base 120, shade 50. The bend, the taper of the
// shade and the beam angles are estimates from the product photographs.
export function naevlinge(s,{body,neck=body,cord=neck}) {
  s.lathe([[0,0],[58,0],[59.6,.7],[60,2],[60,14],[59.6,15],[58.8,15.4],[59.5,16],
    [59,17],[11,37],[8,39],[6.5,43],[0,43]],body,{segments:56})
  s.rod([0,42,0],[0,362,0],6.5,body,{segments:20})
  s.rod([0,361,0],[0,364,0],6.8,body,{segments:20,round:.7})
  // The flexible section sweeps through 150 degrees. Its tangent also
  // defines the axis of both the lens and the beam.
  const r=69, high=520-6.5-r, angle=5*Math.PI/6
  const bend=a=>[r*(1-Math.cos(a)),high+r*Math.sin(a),0]
  const [x,y]=bend(angle), aim=[Math.sin(angle),Math.cos(angle),0]
  const at=t=>[x+t*aim[0],y+t*aim[1],0]
  s.tube([[0,363,0],[0,410,0],...Array.from({length:21},(_,i)=>bend(angle*i/20)),at(22)],
    6.5,neck,{steps:60,sides:14})
  const matrix=new Matrix4().makeRotationZ(-angle).setPosition(x,y,0)
  s.lathe([[0,20],[6.8,20],[6.8,29],[7.2,32],[8,35],[24.4,66],[25,68],[25,78],
    [24.6,79.3],[23.6,80],[22.8,80],[22.4,79],[0,79]],body,{segments:40,matrix})
  s.lathe([[0,78.5],[22.5,78.5],[22.5,80],[21.5,80.7],[18,80.2],[17,81],[14,80.5],[12,81.5],[0,82]],
    ['#fff1d8','bulb'],{segments:40,matrix})
  const cable=[cord[0],'rubber']
  s.rod([-37,8,-43],[-41,8,-48],3.8,cable)
  s.tube([[-40,8,-47],[-44,6,-51],[-50,3,-54],[-57,2,-55]],1.8,cable,{steps:12})
  s.rod([-56,2,-55],[-58,2,-55],1.9,cable)
  s.lamps.push({at:at(84),aim,lumens:220,kelvin:2700,inner:22,outer:45,near:8})
  s.solid([0,12,0],[100,24,100])
}
