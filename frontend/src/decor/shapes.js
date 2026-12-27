import {
  BufferGeometry, CatmullRomCurve3, Color, ExtrudeGeometry, Float32BufferAttribute, Matrix4, Path, Quaternion, Shape,
  ShapeGeometry, TubeGeometry, Vector2, Vector3,
} from 'three'
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { contactShade } from './contactShade.js'
import { cover } from './cover.js'

const up = new Vector3(0,1,0)

// Coordinates along one axis of a rounded box. The steps over the edge
// have equal angles, so a few of them already look round.
function spread(half,r,arc,inner) {
  const flat=half-r, steps=[]
  for (let i=arc;i>0;i--) steps.push(-flat-r*Math.tan(i/arc*Math.PI/4))
  if (Array.isArray(inner)) steps.push(-flat,...inner.filter(n=>Math.abs(n)<flat-1),flat)
  else for (let i=0;i<=inner;i++) steps.push(-flat+2*flat*i/inner)
  for (let i=1;i<=arc;i++) steps.push(flat+r*Math.tan(i/arc*Math.PI/4))
  return steps
}

// The faces of a closed skin, turned to the outside.
function outward(index,points) {
  let volume=0
  for (let i=0;i<index.length;i+=3) {
    const [a,b,c]=[index[i]*3,index[i+1]*3,index[i+2]*3]
    volume+=points[a]*(points[b+1]*points[c+2]-points[b+2]*points[c+1])
      +points[a+1]*(points[b+2]*points[c]-points[b]*points[c+2])
      +points[a+2]*(points[b]*points[c+1]-points[b+1]*points[c])
  }
  if (volume<0) for (let i=0;i<index.length;i+=3) [index[i+1],index[i+2]]=[index[i+2],index[i+1]]
  return index
}

// A piece of furniture is authored in mm around the middle of its
// footprint: x to the right, z to the front and y up from the floor.
export function sculpt() {
  const pieces=[], panes=[], occluders=[], obstacles=[], lamps=[]

  // uv: [across, along] in metres for wood, whose grain has to follow each
  // board wherever the furniture is moved.
  function add(geometry,[hex,kind],{uv,lamp=0,matrix}={}) {
    const geo=geometry.index ? geometry : mergeVertices(geometry)
    const {count}=geo.attributes.position
    const at=geo.attributes.position, uvs=uv===true ? geo.attributes.uv.array : new Float32Array(count*2)
    if (uv && uv!==true) for (let i=0;i<count;i++) uvs.set(uv(at.getX(i),at.getY(i),at.getZ(i)),2*i)
    if (matrix) geo.applyMatrix4(matrix)
    const color=new Color(hex), rgb=new Float32Array(count*3), extra=new Float32Array(count*2)
    for (let i=0;i<count;i++) {
      color.toArray(rgb,3*i)
      extra[2*i]=1
      extra[2*i+1]=lamp
    }
    const next=new BufferGeometry().setIndex(Array.from(geo.index.array))
    next.setAttribute('position',geo.attributes.position)
    next.setAttribute('normal',geo.attributes.normal)
    next.setAttribute('color',new Float32BufferAttribute(rgb,3))
    next.setAttribute('surface',new Float32BufferAttribute(new Float32Array(count).fill(cover[kind]),1))
    next.setAttribute('swatch',new Float32BufferAttribute(new Float32Array(count).fill(-1),1))
    next.setAttribute('uv',new Float32BufferAttribute(uvs,2))
    next.setAttribute('uv1',new Float32BufferAttribute(extra,2))
    pieces.push(next)
  }

  // An upholstered block around [x,y,z]. puff: how far the middle of each
  // side swells, [sides, top, front]. shape: a last change to each point.
  // inner: how many steps between the edges, or where they are. skip: a face
  // that nobody sees, as [axis, side].
  function soft([x,y,z],[w,h,d],paint,{r=20,arc=3,inner=[6,3,6],puff=[0,0,0],shape,matrix,uv,skip}={}) {
    const half=[w/2,h/2,d/2], flat=half.map(n=>n-r)
    const steps=half.map((n,i)=>spread(n,r,arc,inner[i]))
    const points=[], index=[], known=new Map()
    const p=new Vector3(), dir=new Vector3()
    function vertex(raw) {
      const key=raw.map(n=>Math.round(n*50)).join()
      if (known.has(key)) return known.get(key)
      const core=raw.map((n,i)=>Math.min(flat[i],Math.max(-flat[i],n)))
      dir.set(raw[0]-core[0],raw[1]-core[1],raw[2]-core[2]).normalize()
      p.set(core[0],core[1],core[2]).addScaledVector(dir,r)
      const [u,v,t]=[p.x/half[0],p.y/half[1],p.z/half[2]].map(n=>1-Math.min(1,n*n))
      p.x+=dir.x*puff[0]*Math.sqrt(v*t)
      p.y+=dir.y*puff[1]*Math.sqrt(u*t)
      p.z+=dir.z*puff[2]*Math.sqrt(u*v)
      shape?.(p,half)
      known.set(key,points.length/3)
      points.push(p.x,p.y,p.z)
      return known.get(key)
    }
    for (const axis of [0,1,2]) for (const side of [-1,1]) {
      if (skip && skip[0]===axis && skip[1]===side) continue
      const [a,b]=[(axis+1)%3,(axis+2)%3]
      const grid=steps[a].map(s=>steps[b].map(t=>{
        const raw=[0,0,0]
        raw[axis]=side*half[axis]
        raw[a]=s
        raw[b]=t
        return vertex(raw)
      }))
      for (let i=1;i<grid.length;i++) for (let j=1;j<grid[0].length;j++) {
        const [q,s,t,o]=[grid[i-1][j-1],grid[i][j-1],grid[i][j],grid[i-1][j]]
        if (side>0) index.push(q,s,t, q,t,o)
        else index.push(q,t,s, q,o,t)
      }
    }
    const geo=new BufferGeometry().setIndex(index)
      .setAttribute('position',new Float32BufferAttribute(points,3))
    geo.computeVertexNormals()
    const place=new Matrix4().makeTranslation(x,y,z)
    if (matrix) place.multiply(matrix)
    add(geo,paint,{matrix:place,uv})
  }

  // A board with slightly broken edges. grain: the axis the wood runs along.
  // `cuts` divides large faces, so that they can show a gradual shade.
  function box([x,y,z],[w,h,d],paint,{bevel=1.2,grain=w>=d && w>=h ? 0 : d>=h ? 2 : 1,cuts=[1,1,1],shape,matrix,skip}={}) {
    const shift=(x*.37+y*.61+z*.83)*.001, [p,q]=[(grain+1)%3,(grain+2)%3], size=[w,h,d]
    // A narrow part is cut from a single board.
    const narrow=Math.max(size[p],size[q])<112, middle=.112*Math.floor(shift*40)+.056
    soft([x,y,z],size,paint,{r:bevel,arc:1,inner:cuts,shape,matrix,skip,uv:(...at)=>
      [narrow ? middle+(at[p]+at[q])*.0008 : shift+(at[p]+at[q])*.001,shift*3+at[grain]*.001]})
  }

  // Join rings of equally many points. Corners sharper than `crease` degrees
  // stay sharp. Ring points are [x,y,z]; u and v follow the skin in metres.
  function loft(rings,paint,{crease=38,caps=true,closed=false,matrix}={}) {
    const n=rings[0].length, points=[], uvs=[], index=[]
    const span=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])*.001
    const girth=[0]
    for (let k=0;k<n;k++) girth.push(girth[k]+span(rings[0][k],rings[0][(k+1)%n]))
    const total=girth.at(-1), lie=total<.40 ? .7/Math.max(1,total/.1) : 1
    let along=0
    rings.forEach((ring,i)=>{
      if (i) along+=ring.reduce((sum,p,k)=>sum+span(p,rings[i-1][k]),0)/n
      for (let k=0;k<=n;k++) { points.push(...ring[k%n]); uvs.push(.02+girth[k]*lie,along) }
    })
    const m=n+1, rows=closed ? rings.length : rings.length-1
    for (let i=0;i<rows;i++) for (let k=0;k<n;k++) {
      const a=i*m+k, b=((i+1)%rings.length)*m+k
      index.push(a,a+1,b+1, a,b+1,b)
    }
    if (caps && !closed) for (const [ring,flip,v] of [[rings[0],true,0],[rings.at(-1),false,along]]) {
      const start=points.length/3, mid=[0,1,2].map(q=>ring.reduce((sum,p)=>sum+p[q],0)/n)
      points.push(...mid)
      uvs.push(.05,v)
      ring.forEach(p=>{ points.push(...p); uvs.push(.05+(p[0]-mid[0])*.001,v+(p[2]-mid[2])*.001) })
      for (let k=0;k<n;k++) {
        const a=start+1+k, b=start+1+(k+1)%n
        index.push(...flip ? [start,b,a] : [start,a,b])
      }
    }
    const geo=new BufferGeometry().setIndex(outward(index,points))
      .setAttribute('position',new Float32BufferAttribute(points,3)).setAttribute('uv',new Float32BufferAttribute(uvs,2))
    add(mergeVertices(toCreasedNormals(geo,crease*Math.PI/180)),paint,{matrix,uv:true})
  }

  // A bent board: `path` lies in the plane of z and y, `wide` runs along x.
  // Points are rounded by a curve; thick may change along the way (0 to 1).
  function bent(path,x,wide,thick,paint,{steps=path.length*5,edge=2,smooth=.5,matrix}={}) {
    const curve=new CatmullRomCurve3(path.map(([z,y])=>new Vector3(0,y,z)),false,'catmullrom',smooth)
    const rings=Array.from({length:steps+1},(_,i)=>{
      const t=i/steps, p=curve.getPointAt(t), d=curve.getTangentAt(t)
      const h=(typeof thick==='function' ? thick(t) : thick)/2, w=(typeof wide==='function' ? wide(t) : wide)/2
      // Across the board, in the plane of the path.
      const [ny,nz]=[d.z,-d.y]
      return [[w-edge,h],[w,h-edge],[w,-h+edge],[w-edge,-h],[-w+edge,-h],[-w,-h+edge],[-w,h-edge],[-w+edge,h]]
        .map(([u,v])=>[x+u,p.y+ny*v,p.z+nz*v])
    })
    loft(rings,paint,{matrix})
  }

  // A thin board with round corners, bent by `bend(x,y)`, standing in the
  // plane of x and y around the origin of `matrix`.
  function panel(w,h,corner,thick,paint,{bend=()=>0,cuts=[14,4],matrix,grain=0}={}) {
    const xs=[], a=w/2, b=h/2
    for (let i=0;i<=4;i++) xs.push(-a+corner*(1-Math.cos(i/4*Math.PI/2)))
    for (let i=1;i<cuts[0];i++) xs.push(-a+corner+(w-2*corner)*i/cuts[0])
    for (let i=4;i>=0;i--) xs.push(a-corner*(1-Math.cos(i/4*Math.PI/2)))
    const tall=x=>{ const e=Math.max(0,Math.abs(x)-a+corner); return b-corner+Math.sqrt(Math.max(0,corner*corner-e*e)) }
    const t=thick/2, round=Math.min(t*.5,3)
    // Each ring goes once around the board at one x: front, top, back, bottom.
    const rings=xs.map(x=>{
      const top=tall(x), ring=[]
      const at=(y,z,inset)=>ring.push([x,y,z*(1-inset)+bend(x,y)])
      for (let j=0;j<=cuts[1];j++) at((-1+2*j/cuts[1])*(top-round),t,0)
      at(top,t-round,0); at(top,-t+round,0)
      for (let j=0;j<=cuts[1];j++) at((1-2*j/cuts[1])*(top-round),-t,0)
      at(-top,-t+round,0); at(-top,t-round,0)
      return ring
    })
    const n=rings[0].length, points=rings.flat(2), index=[]
    for (let i=0;i<rings.length-1;i++) for (let k=0;k<n;k++) {
      const p=i*n+k, q=i*n+(k+1)%n
      index.push(p,p+n,q+n, p,q+n,q)
    }
    for (const [i,flip] of [[0,true],[rings.length-1,false]]) for (let k=1;k<n-1;k++)
      index.push(...flip ? [i*n,i*n+k+1,i*n+k].toReversed() : [i*n,i*n+k,i*n+k+1].toReversed())
    const geo=new BufferGeometry().setIndex(outward(index,points)).setAttribute('position',new Float32BufferAttribute(points,3))
    add(mergeVertices(toCreasedNormals(geo,.7)),paint,{matrix,uv:(x,y,z)=>
      grain ? [.3+(x+z)*.001,y*.001] : [.3+(y+z)*.001,x*.001]})
  }

  // Turn a profile of [radius, height] around the y axis. A corner sharper
  // than about 35 degrees stays sharp.
  function lathe(profile,paint,{matrix,segments=32,uv,lamp}={}) {
    const points=[], normals=[], index=[]
    const slope=i=>{
      const [r0,y0]=profile[i], [r1,y1]=profile[i+1], n=Math.hypot(r1-r0,y1-y0) || 1
      return [(y1-y0)/n,(r0-r1)/n]
    }
    for (let i=0;i<profile.length-1;i++) {
      const own=slope(i)
      const blend=j=>{
        if (j<0 || j>=profile.length-1) return own
        const other=slope(j)
        return own[0]*other[0]+own[1]*other[1]>.82 ? [(own[0]+other[0])/2,(own[1]+other[1])/2] : own
      }
      const start=points.length/3
      for (const [[r,y],[nr,ny]] of [[profile[i],blend(i-1)],[profile[i+1],blend(i+1)]])
        for (let k=0;k<=segments;k++) {
          const angle=k/segments*Math.PI*2
          points.push(r*Math.cos(angle),y,r*Math.sin(angle))
          normals.push(nr*Math.cos(angle),ny,nr*Math.sin(angle))
        }
      for (let k=0;k<segments;k++) {
        const a=start+k, b=a+segments+1
        index.push(a,b,b+1, a,b+1,a+1)
      }
    }
    add(new BufferGeometry().setIndex(index)
      .setAttribute('position',new Float32BufferAttribute(points,3))
      .setAttribute('normal',new Float32BufferAttribute(normals,3)),paint,{matrix,uv,lamp})
  }

  // From one point to another, with the y axis of a profile along the way.
  function between(from,to) {
    const a=new Vector3(...from), dir=new Vector3(...to).sub(a)
    return {length:dir.length(),
      matrix:new Matrix4().compose(a,new Quaternion().setFromUnitVectors(up,dir.normalize()),new Vector3(1,1,1))}
  }
  function rod(from,to,r,paint,{end=r,segments=12,round=0,wood=false,lamp}={}) {
    const {length,matrix}=between(from,to)
    const profile=round ? [[0,0],[r-round,0],[r-round*.3,round*.3],[r,round],[end,length-round],[end-round*.3,length-round*.3],[end-round,length],[0,length]]
      : [[0,0],[r,0],[end,length],[0,length]]
    lathe(profile,paint,{matrix,segments,lamp,
      uv:wood && ((x,y,z)=>[wood+.056+x*.0009+z*.0004,y*.001])})
  }
  function tube(points,r,paint,{steps=points.length*6,sides=6,closed=false}={}) {
    const curve=new CatmullRomCurve3(points.map(p=>new Vector3(...p)),closed)
    add(new TubeGeometry(curve,steps,r,sides,closed),paint)
  }
  // An outline in the plane of x and y, as deep as `depth` around z.
  // holes: round ones, as [x, y, radius].
  function plate(outline,depth,paint,{z=0,matrix,uv,holes=[]}={}) {
    const shape=new Shape()
    outline.forEach(([x,y],i)=>i ? shape.lineTo(x,y) : shape.moveTo(x,y))
    for (const [x,y,r] of holes) shape.holes.push(new Path(Array.from({length:40},(_,i)=>
      new Vector2(x+r*Math.cos(i/20*Math.PI),y+r*Math.sin(i/20*Math.PI)))))
    const geo=new ExtrudeGeometry(shape,{depth,bevelEnabled:false}).translate(0,0,z-depth/2)
    add(geo,paint,{matrix,uv})
  }
  // A round sheet of clear glass, lying at this height. See clearTop in
  // furnish.js.
  function pane(y,r) {
    panes.push(new ShapeGeometry(new Shape().absarc(0,0,r,0,Math.PI*2),32).rotateX(-Math.PI/2).translate(0,y,0))
  }
  // Rounded rectangles stacked from top to bottom: [y, inset].
  function slab(w,d,corner,sections,paint) {
    const steps=6
    const outline=inset=>{
      const r=Math.max(1,corner-inset), ring=[]
      for (let c=0;c<4;c++) {
        const [sx,sz]=[[1,1],[-1,1],[-1,-1],[1,-1]][c]
        for (let i=0;i<=steps;i++) {
          const angle=(c+i/steps)*Math.PI/2
          ring.push([sx*(w/2-inset-r)+r*Math.cos(angle),sz*(d/2-inset-r)+r*Math.sin(angle)])
        }
      }
      return ring
    }
    const points=[], normals=[], index=[]
    const uv=(x,y,z)=>[z*.001,x*.001]
    for (let i=0;i<sections.length-1;i++) {
      const [[y0,a],[y1,b]]=[sections[i],sections[i+1]]
      const [top,low]=[outline(a),outline(b)], n=top.length, start=points.length/3
      const lift=(b-a)/Math.hypot(y0-y1,b-a), out=(y0-y1)/Math.hypot(y0-y1,b-a)
      for (const [ring,y] of [[top,y0],[low,y1]]) ring.forEach(([x,z],k)=>{
        const c=Math.floor(k/(steps+1)), angle=(c+(k%(steps+1))/steps)*Math.PI/2
        points.push(x,y,z)
        normals.push(out*Math.cos(angle),-lift,out*Math.sin(angle))
      })
      for (let k=0;k<n;k++) {
        const next=(k+1)%n
        index.push(start+k,start+next,start+n+next, start+k,start+n+next,start+n+k)
      }
    }
    for (const [[y,inset],facing] of [[sections[0],1],[sections.at(-1),-1]]) {
      const ring=outline(inset), start=points.length/3
      points.push(0,y,0)
      normals.push(0,facing,0)
      for (const [x,z] of ring) {
        points.push(x,y,z)
        normals.push(0,facing,0)
      }
      for (let k=0;k<ring.length;k++) {
        const a=start+1+k, b=start+1+(k+1)%ring.length
        index.push(...facing>0 ? [start,b,a] : [start,a,b])
      }
    }
    add(new BufferGeometry().setIndex(index)
      .setAttribute('position',new Float32BufferAttribute(points,3))
      .setAttribute('normal',new Float32BufferAttribute(normals,3)),paint,{uv})
  }

  // Volumes for the shading of the room, and what a visitor walks around.
  function solid([x,y,z],[w,h,d]) { occluders.push([[x-w/2,y-h/2,z-d/2],[x+w/2,y+h/2,z+d/2]]) }
  function block(x,z,w,d) { obstacles.push([x-w/2,z-d/2,w,d]) }

  // Everything so far in another size.
  function grow(k) {
    for (const piece of [...pieces,...panes]) piece.scale(k,k,k)
    for (const list of [occluders,obstacles]) for (const box of list) for (const [i,n] of box.entries())
      box[i]=Array.isArray(n) ? n.map(v=>v*k) : n*k
    for (const lamp of lamps) { lamp.at=lamp.at.map(v=>v*k); lamp.near*=k }
  }
  // Left and right swapped.
  function flip() {
    for (const piece of pieces) {
      const {position,normal}=piece.attributes, index=piece.index.array
      for (const list of [position,normal]) for (let i=0;i<list.count;i++) list.setX(i,-list.getX(i))
      for (let i=0;i<index.length;i+=3) [index[i+1],index[i+2]]=[index[i+2],index[i+1]]
    }
    for (const [low,high] of occluders) [low[0],high[0]]=[-high[0],-low[0]]
    for (const box of obstacles) box[0]=-box[0]-box[2]
    for (const lamp of lamps) { lamp.at[0]*=-1; lamp.aim[0]*=-1 }
  }
  // size: the published [width, depth, height]. Upholstery swells by a few
  // millimetres, which this takes back. pinned: the middle is that of the
  // foot, not of the whole.
  function finish(size,pinned) {
    const geometry=mergeGeometries(pieces), glass=panes.length ? mergeGeometries(panes) : null
    if (size) {
      geometry.computeBoundingBox()
      const {min,max}=geometry.boundingBox
      for (const part of glass ? [geometry,glass] : [geometry]) {
        part.translate(pinned ? 0 : -(min.x+max.x)/2,-min.y,pinned ? 0 : -(min.z+max.z)/2)
        part.scale(size[0]/(max.x-min.x),size[2]/(max.y-min.y),size[1]/(max.z-min.z))
      }
    }
    // A rug has no gaps of its own.
    if (!size || size[2]>60) contactShade(geometry)
    else geometry.computeBoundingBox()
    return {geometry,glass,occluders,obstacles,lamps}
  }
  return {soft,box,loft,bent,panel,lathe,rod,tube,plate,pane,slab,solid,block,grow,flip,lamps,finish}
}
