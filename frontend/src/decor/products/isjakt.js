import { CatmullRomCurve3, Matrix4, Vector3 } from 'three'

// ISJAKT: 1800 high, foot 240 across, light over a reading head at the right.
// The product page adds 500 mm of width; heights and distances between are
// measured on its photographs. x = 0 is the middle of the foot.
export function isjakt(s,{metal}) {
  const cord=['#1a1a1b','rubber'], glow=['#fff1d8','bulb'], mast=35, r=7.5
  s.lathe([[0,0],[106,0],[108,4],[108,8]],cord,{segments:48})
  s.lathe([[0,30],[70,28],[106,24],[118,20],[120,17],[120,10],[118,8],[0,8]].toReversed(),metal,{segments:72})
  s.box([0,31,0],[2*mast+18,3,20],metal,{bevel:1})
  // The tall mast with its bowl of light.
  const top=1800
  s.rod([-mast,30,0],[-mast,top-24,0],r,metal,{segments:20})
  s.lathe([[0,top-26],[14,top-26],[16,top-20],[100,top-18],[109,top-16],[111,top-13],[111,top-1],[110,top],[107,top],[106.6,top-1.6]],metal,{matrix:new Matrix4().makeTranslation(-mast,0,0),segments:72})
  s.lathe([[108,top-1],[90,top-.4],[0,top-.4]],glow,{matrix:new Matrix4().makeTranslation(-mast,0,0),segments:56,lamp:0})
  // The short one bends over to the reader.
  const curve=new CatmullRomCurve3([[mast,30],[mast,500],[mast,880],[mast+2,940],[mast+20,996],[mast+62,1030],[mast+130,1049],[mast+280,1086]]
    .map(([x,y])=>new Vector3(x,y,0)),false,'catmullrom',.5)
  s.tube(curve.getPoints(60).map(p=>p.toArray()),r,metal,{steps:90,sides:14})
  const tip=[mast+280,1086], head=[mast+270,1047]
  s.rod([tip[0]-60,tip[1]-15.6,0],[tip[0]+8,tip[1]+2,0],9,metal,{segments:20,round:1})
  s.rod([head[0],head[1]+6,0],[head[0],tip[1]-6,0],4,metal,{segments:12})
  const tilt=new Matrix4().makeTranslation(head[0],head[1],0)
  s.lathe([[0,10],[10,10],[12,7],[45,3],[50,0],[51,-4],[51,-12],[49,-13]].toReversed(),metal,{matrix:tilt,segments:56})
  s.lathe([[49,-12.5],[0,-12.5]].toReversed(),glow,{matrix:tilt,segments:40,lamp:1})
  // Two knobs on a box between the masts.
  s.box([0,822,3],[2*mast-2*r+3,81,18],metal,{bevel:1})
  for (const y of [841,803]) s.rod([0,y,12],[0,y,29],11,metal,{segments:28,round:1})
  s.tube([[-60,9,-100],[-90,5,-130],[-180,2.6,-170],[-300,2.6,-190]].map(([x,y,z])=>[x*.35,y,z*.62]),2.4,cord,{steps:24})
  s.lamps.push({at:[-mast,top+4,0],aim:[0,1,0],lumens:1850,kelvin:2700,inner:46,outer:73,near:14})
  s.lamps.push({at:[head[0],head[1]-17,0],aim:[0,-1,0],lumens:350,kelvin:2700,inner:30,outer:58,near:10})
  s.solid([0,15,0],[180,30,180])
  s.block(0,0,220,220)
}
