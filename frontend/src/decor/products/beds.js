import { Matrix4 } from 'three'

// MALM: 2090 long, head 1000 and foot 380 high, 210 of room underneath.
// The mattress is VESTERÖY, 2000 long and 200 thick. How deep it lies in the
// frame, and the bedding, are estimated from the photographs.
export const malmBed=(w,mattress)=>(s,{board,linen,sheet=['#edebe7','fabric']})=>{
  const long=2090, back=-long/2, front=long/2, lie=262, top=lie+200
  s.box([0,650,back+14],[w,700,28],board,{grain:0,cuts:[10,5,1]})
  s.box([0,150,back+24],[w,300,48],board,{grain:0})
  s.box([0,190,front-14],[w,380,28],board,{grain:0,cuts:[10,3,1]})
  for (const x of [-1,1]) {
    s.box([x*(w/2-14),268,0],[28,116,long-56],board,{grain:2,cuts:[1,1,10]})
    s.box([x*(w/2-34),318,0],[66,16,long-56],board,{grain:2,cuts:[1,1,10]})
  }
  s.box([0,236,0],[80,44,long-60],['#b9b9b6','satin'],{grain:2})
  for (let i=0;i<13;i++) s.box([0,lie-6,back+110+i*156],[mattress,12,66],['#d9c4a0','timber'],{grain:0})
  const middle=front-34-1000
  s.soft([0,(lie+top)/2,middle],[mattress,200,2000],sheet,{r:34,arc:3,inner:[4,1,6],puff:[0,2,0]})
  // A duvet that hangs over both sides, folded back below the pillows.
  const dw=mattress+118, dl=1420, cz=front-38-dl/2
  const fold=(p,half)=>{
    const over=Math.max(0,Math.abs(p.x)-mattress/2-4)
    const soft=1-Math.min(1,Math.min(half[0]-Math.abs(p.x),half[2]-Math.abs(p.z))/60)
    // Along the hem both sides of the cloth move together.
    p.y+=(p.y>0 ? 1 : soft)*(9*Math.sin(p.x*.0071+p.z*.0052)*Math.sin(p.z*.0093+1.2)+6*Math.sin(p.x*.019-p.z*.013)-8*soft)
    p.y-=over*2.1
    p.x-=Math.sign(p.x)*over*.62
    p.z+=6*Math.sin(p.x*.012+.6)*(p.z<0 ? 1 : 0)
  }
  s.soft([0,top+30,cz],[dw,62,dl],linen,{r:26,arc:2,inner:[26,1,22],puff:[0,12,0],shape:fold})
  s.soft([0,top+66,cz-dl/2+130],[dw-6,40,290],sheet,{r:18,arc:2,inner:[24,1,5],puff:[0,6,0],shape:fold})
  const count=mattress>1300 ? 2 : 1, each=Math.min(700,mattress/count-30)
  for (let i=0;i<count;i++) {
    const x=(i-(count-1)/2)*(each+26), seed=i*2.1+.4
    const plump=(p,half)=>{
      const u=p.x/half[0], v=p.y/half[1]
      // Thin along the seam, and drawn in between the corners.
      p.z*=.16+.84*Math.sqrt(Math.max(0,1-u*u)**.8*Math.max(0,1-v*v)**.8+.02)
      p.y*=1-.05*(1-u*u); p.x*=1-.035*(1-v*v)
      p.z+=6*Math.sin(p.x*.016+seed)*Math.sin(p.y*.019+seed*2)
    }
    s.soft([x,top+176,back+146],[each,440,180],sheet,{r:12,arc:2,inner:[14,10,1],shape:plump,matrix:new Matrix4().makeRotationX(-.42)})
  }
  s.solid([0,650,back+25],[w,700,50]); s.solid([0,350,middle],[mattress,240,2000]); s.solid([0,190,front-25],[w,380,50])
  for (const x of [-1,1]) s.solid([x*(w/2-25),270,0],[50,120,long])
  s.solid([0,top+45,cz],[mattress+60,80,dl])
  s.solid([0,top+140,back+150],[mattress-60,200,150])
  s.block(0,0,w,long)
}

// Pile of 18 mm all over. The edge is slightly uneven, as it is woven.
export const stoense=(w,d)=>(s,{pile})=>{
  const round=!d, h=18
  const outline=(inset,fray)=>{
    const out=[]
    if (round) for (let i=0;i<96;i++) {
      const a=i/96*Math.PI*2, r=w/2-inset-fray*Math.abs(Math.sin(i*2.7))
      out.push([Math.cos(a)*r,Math.sin(a)*r])
    } else {
      const corners=[[1,1],[-1,1],[-1,-1],[1,-1]], r=24
      corners.forEach(([sx,sz],c)=>{
        for (let i=0;i<4;i++) {
          const a=(c+i/4)*Math.PI/2
          out.push([sx*(w/2-inset-r)+r*Math.cos(a),sz*(d/2-inset-r)+r*Math.sin(a)])
        }
        const [nx,nz]=corners[(c+1)%4], along=c%2
        for (let i=1;i<20;i++) {
          const k=i/20, wob=fray*Math.sin(i*2.7+c)
          const a=[sx*(w/2-inset-(along ? 0 : r)),sz*(d/2-inset-(along ? r : 0))], b=[nx*(w/2-inset-(along ? 0 : r)),nz*(d/2-inset-(along ? r : 0))]
          out.push([a[0]+(b[0]-a[0])*k-(along ? sx*Math.abs(wob) : 0),a[1]+(b[1]-a[1])*k-(along ? 0 : sz*Math.abs(wob))])
        }
      })
    }
    return out
  }
  s.loft([[1,.4],[0,h*.55],[2.5,h*.86],[8,h]].map(([inset,y])=>outline(inset,.8).map(([x,z])=>[x,y,z])),pile,{crease:80})
  s.solid([0,4,0],round ? [w*.7,8,w*.7] : [w,8,d])
}
