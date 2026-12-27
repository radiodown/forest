import { Matrix4 } from 'three'

// RÅSKOG, 450 x 350 x 770. The drawing gives 90 for each basket and
// 190 clear between them. Bend radii, mesh pitch and castors follow the photos.
const steel=['#bfc0c2','satin']

// Plan of a basket. The centres of the four bends stay put as the steel
// folds out over the rim at the top and in under the mesh at the bottom.
function ring(y,inset) {
  const points=[], r=38-inset
  for (const [k,u,v] of [[0,1,1],[1,-1,1],[2,-1,-1],[3,1,-1]]) {
    for (let i=0;i<=6;i++) {
      const a=(k+i/6)*Math.PI/2
      points.push([162*u+r*Math.cos(a),y,112*v+r*Math.sin(a)])
    }
    points.push(k%2 ? [u*(162+r),y,0] : [0,y,v*(112+r)])
  }
  return points
}

// Cut diagonal wires to the rounded outline. One set runs just above
// the other, so the gaps show through even when viewed from underneath.
function mesh(s,y,metal) {
  const edge=ring(0,9)
  for (const side of [-1,1]) {
    const matrix=new Matrix4().makeRotationX(side*Math.PI/2).setPosition(0,y+side*.55,0)
    for (let d=-319;d<=319;d+=11) {
      const ends=[]
      for (let i=0;i<edge.length;i++) {
        const [x,,z]=edge[i], [u,,v]=edge[(i+1)%edge.length]
        const a=x+z-d, b=u+v-d
        if ((a>0)===(b>0)) continue
        const t=a/(a-b)
        ends.push([x+t*(u-x),z+t*(v-z)])
      }
      if (ends.length!==2) continue
      const [[x,z],[u,v]]=ends
      s.plate([[x-.5,z-.5],[x+.5,z+.5],[u+.5,v+.5],[u-.5,v-.5]],1.1,metal,{matrix})
    }
  }
}

function basket(s,y,metal) {
  s.loft([[0,12],[0,2],[2,0],[83,0],[84,-2],[86,-3],[88,-2.8],[89.5,-1.5],[90,.5],
    [89,2],[4,2],[2,4],[2,12]].map(([h,inset])=>ring(y+h,inset)),metal,{closed:true,crease:48})
  mesh(s,y+2,metal)
  for (const u of [-1,1]) {
    // A clamp around both tubes with a single fastening between them.
    s.box([u*211,y+42,0],[22,82,51],metal,{bevel:3})
    for (const z of [-23,23]) s.rod([u*212,y+1,z],[u*212,y+84,z],13,metal,{segments:14})
    s.rod([u*220,y+42,0],[u*224,y+42,0],6.2,steel,{segments:14,round:1.5})
    s.rod([u*223.8,y+42,0],[u*224.2,y+42,0],2.8,['#535250','matte'],{segments:6})
  }
  s.solid([0,y+3,0],[390,10,290])
  for (const u of [-1,1]) {
    s.solid([u*196,y+46,0],[12,88,260]); s.solid([0,y+46,u*146],[360,88,12])
  }
}

function castor(s,x,side,wheel,brake) {
  const pivot=side*123, z=side*146
  // Recessed hub and a rounded tread, turned about the axle.
  s.lathe([[0,-7],[17,-7],[21,-9],[26,-9],[29,-6],[29,6],[26,9],[21,9],[17,7],[0,7]],wheel,
    {matrix:new Matrix4().makeRotationZ(-Math.PI/2).setPosition(x,29,z),segments:20})
  s.rod([x,65,pivot],[x,76,pivot],16,steel,{segments:16})
  s.rod([x,76,pivot],[x,90,pivot],10,steel)
  for (const u of [-1,1]) {
    s.plate([[112,66],[135,66],[135,55],[153,34],[153,26],[148,21],[141,21],[122,40],[115,51]]
      .map(([p,h])=>[-side*p,h]),4,steel,{matrix:new Matrix4().makeRotationY(Math.PI/2).setPosition(x+u*12,0,0)})
  }
  s.rod([x-16,29,z],[x+16,29,z],5,steel,{segments:12,round:1})
  if (brake) {
    s.box([x+16,46,side*154],[4,42,8],steel,{matrix:new Matrix4().makeRotationX(side*.43)})
    s.box([x+4,65,side*165],[28,5,14],steel,{bevel:2})
  }
  s.solid([x,30,z],[24,60,48])
}

export function raskog(s,{metal,wheel}) {
  for (const y of [120,400,680]) basket(s,y,metal)
  for (const side of [-1,1]) {
    // Each U runs down the side, around two wheels and up the other side.
    const half=u=>[[212,172,23],[212,129,23],[212,105,33],[212,94,55],[212,94,89],
      [202,94,113],[178,94,123],[120,94,123]].map(([x,y,z])=>[u*x,y,side*z])
    s.tube([...half(-1),[0,94,side*123],...half(1).toReversed()],11,metal,{steps:58,sides:10})
    for (const u of [-1,1]) {
      s.rod([u*212,148,side*23],[u*212,770,side*23],11,metal,{segments:14,round:1.8})
      s.solid([u*212,446,side*23],[24,648,24])
      castor(s,u*182,side,wheel,u>0)
    }
    s.solid([0,94,side*123],[366,23,24])
  }
  s.block(0,0,450,350)
}
