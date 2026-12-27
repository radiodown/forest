import { Matrix4 } from 'three'

// 2280 or 1900 x 950 x 830 mm, seat 600 deep and 450 high, armrests 240, as
// in the drawings of IKEA Korea. (The table for the leather version says
// 2270, but its drawing is the same.) The frame and the swelling of the
// cushions are estimated from the product photographs.
const depth=950, arm=240

// Slow irregular waves, so that no two cushions are pressed the same way.
const wave=(x,y,z,seed)=>Math.sin(x*.0113+seed)*Math.sin(z*.0141+seed*2.3)+.6*Math.sin(x*.023+y*.017+seed*4.1)*Math.sin(z*.019+seed)

export const kivik=width=>(s,{fabric,seam})=>{
  const back=-depth/2, front=depth/2, seat=width-2*arm
  for (const x of [-1,1]) for (const z of [-1,1])
    s.soft([x*(width/2-90),22,z*(depth/2-90)],[70,44,70],['#1d1b1a','matte'],{r:4,arc:1,inner:[1,1,1]})
  // The rail under the cushions, and the frame behind them.
  s.soft([0,160,20],[seat+20,236,depth-60],fabric,{r:18,arc:2,inner:[6,1,1]})
  s.soft([0,362,back+92],[seat+8,640,184],fabric,{r:34,arc:2,inner:[6,2,1],puff:[0,3,5]})
  for (const side of [-1,1]) {
    const x=side*(width-arm)/2
    s.soft([x,302,0],[arm-6,530,depth-14],fabric,{r:36,arc:3,inner:[2,3,6],puff:[3,8,7]})
    // Piping along both edges of the front panel and over the top.
    for (const edge of [-1,1]) {
      const u=x+edge*(arm/2-13.5)
      s.tube([[u,60,front-17],[u,300,front-14],[u,526,front-17],[u,555,front-40],[u,558.5,front-90],[u,560,0],[u,558.5,back+90],[u,552,back+36]],3.4,seam,{steps:32,sides:4})
    }
  }
  for (const side of [-1,1]) {
    const w=seat/2-5, x=side*seat/4
    const press=(p,half)=>{
      const top=Math.max(0,p.y/half[1])
      const u=p.x/half[0], v=p.z/half[2]
      // Softer in the middle, and folds that run out from the corners.
      p.y+=top*(4.6*wave(p.x,p.y,p.z,side*1.7+.4)-5*Math.exp(-3*(u*u+v*v)))
      if (p.z>0) p.z+=2.8*wave(p.x,p.y*3,0,side+3)
    }
    s.soft([x,361,65+30],[w,188,front*2-335],fabric,{r:46,arc:3,inner:[9,2,7],puff:[4,30,17],shape:press})
    // Seams around the top and the bottom of the front edge.
    const cz=95, hd=(depth-335)/2
    for (const [y,inset] of [[361+88,15],[361-86,16]]) {
      const [a,b]=[w/2-inset,hd-inset+(y>361?4:2)], c=34
      s.tube([[x-a,y,cz-b+c],[x-a,y,cz],[x-a,y,cz+b-c],[x-a+c*.3,y,cz+b-c*.3],[x-a+c,y,cz+b],[x-w*.2,y+3,cz+b+9],[x+w*.2,y+3,cz+b+9],[x+a-c,y,cz+b],[x+a-c*.3,y,cz+b-c*.3],[x+a,y,cz+b-c],[x+a,y,cz],[x+a,y,cz-b+c]],3.6,seam,{steps:46,sides:4})
    }
    // The back cushions lean on the frame and rise above it.
    const lean=new Matrix4().makeRotationX(-.20)
    const slump=(p,half)=>{
      const v=p.y/half[1]
      // Thick at the bottom, slim at the top.
      p.z*=1.06-.24*v
      p.z+=4.4*wave(p.x,p.y*1.4,p.y,side*2.2)*(p.z>0 ? 1 : 0)
      p.x*=1-.012*Math.max(0,v)
    }
    s.soft([x,618,back+218],[w-4,392,196],fabric,{r:44,arc:3,inner:[9,5,1],puff:[4,14,36],shape:slump,matrix:lean})
  }
  s.solid([0,170,20],[seat,250,depth-80])
  s.solid([0,370,65+30],[seat,150,depth-345])
  s.solid([0,350,back+90],[seat,620,170])
  s.solid([0,620,back+215],[seat-30,330,170])
  for (const side of [-1,1]) s.solid([side*(width-arm)/2,304,0],[arm-10,520,depth-10])
  s.block(0,0,width,depth)
}
