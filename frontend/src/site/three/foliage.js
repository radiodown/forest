import {
  BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, InstancedMesh, Matrix4,
  MeshLambertMaterial, SRGBColorSpace,
} from 'three'
import { noise } from './materials.js'

// A single cutout of small leaves shared by all the plants. The opaque
// crown underneath still casts the shadow, including in the overview.
function leafMaterial() {
  const random = noise(46421)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  for (let j=0;j<23;j++) {
    const phi = j*2.399, r = 18+random()*72
    const x = 128+r*Math.cos(phi), y = 128+r*Math.sin(phi)
    for (let i=0;i<29;i++) {
      const k = random()*Math.PI*2, d = random()*34
      const u = x+Math.cos(k)*d, v = y+Math.sin(k)*d, size = 3.2+random()*8
      const gray = Math.round(102+random()*92+55*(1-v/250)+j*.55)
      ctx.fillStyle = 'rgb('+gray+','+(gray+5)+','+Math.round(gray*.93)+')'
      ctx.beginPath()
      ctx.ellipse(u,v,size,size*(.4+random()*.45),k,0,Math.PI*2)
      ctx.fill()
    }
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const material = new MeshLambertMaterial({map,vertexColors:true,alphaTest:.37})
  // Mipmaps average the leaves with transparent black. Recover the colour
  // of the covered part, so the cutout has no dark fringe when zoomed out.
  material.onBeforeCompile = shader=>{
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',`
      vec4 leaf = texture2D(map,vMapUv);
      diffuseColor.rgb *= leaf.rgb/max(leaf.a,.37);
      diffuseColor.a *= leaf.a;
    `)
  }
  return material
}

// Distribute small planes over a sphere or a cone in a spiral. Their
// orientation stays fixed as the observer turns or the cube face changes.
function cluster(name,count) {
  const random = noise(count)
  const fir = name==='fir'
  const positions = [], normals = [], colors = [], uv = [], indices = []
  const corners = [[-1,-1],[1,-1],[1,1],[-1,1]]
  for (let i=0;i<count;i++) {
    const theta = i*2.399+random()*.46, y = 2*(i+.5)/count-1
    const radius = .82+.29*random()
    const r = (fir ? .54-.43*y : Math.sqrt(1-y*y))*radius
    const x = Math.cos(theta)*r, z = Math.sin(theta)*r, v = fir ? y*.42 : y*radius
    const az = theta+random()*1.7-.85
    const elev = fir ? .14+random()*.38 : Math.asin(y)*.86+random()*1.25-.625
    const ca = Math.cos(az), sa = Math.sin(az), cb = Math.cos(elev), sb = Math.sin(elev)
    const scale = (name==='shrub' ? .46 : .30)*(.79+.64*random())
    const stretch = fir ? .78 : .83+random()*.47
    const tint = (1.28+.54*y)*(.98+.44*random())
    for (const [du,dv] of corners) {
      const u = du*scale, h = dv*scale*stretch
      positions.push(x+sa*u-ca*sb*h,v+cb*h,z-ca*u-sa*sb*h)
      normals.push(ca*cb,sb,sa*cb)
      uv.push(.5+du*.5,.5+dv*.5)
      const t = tint*(1+dv*.18)
      colors.push(t,t,t*.97)
    }
    const b = i*4
    indices.push(b,b+1,b+2,b+2,b+3,b)
  }
  return new BufferGeometry().setIndex(indices)
    .setAttribute('position',new Float32BufferAttribute(positions,3))
    .setAttribute('color',new Float32BufferAttribute(colors,3))
    .setAttribute('uv',new Float32BufferAttribute(uv,2))
    .setAttribute('normal',new Float32BufferAttribute(normals,3))
}

// Compact only nearby instances into at most three additional draw calls.
// No leaf texture or extra geometry is created for the distant view.
export function foliage(root,receive=material=>material) {
  const beds = Object.entries({crown:80,fir:22,shrub:12}).map(([name,count])=>({
    name,count,sources:root.children.filter(m=>m.isInstancedMesh && m.name===name),
  }))
  const matrix = new Matrix4(), color = new Color()
  let lastX=0, lastZ=0, reach=0, material
  return (x,z,radius)=>{
    if (radius===0 && !reach) return
    if (radius && reach && Math.hypot(x-lastX,z-lastZ)+Math.abs(radius-reach)<reach*.12) return
    lastX=x
    lastZ=z
    reach=radius
    for (const bed of beds) {
      let count = 0
      if (radius>0) for (const source of bed.sources) {
        const a = source.instanceMatrix.array
        for (let i=0;i<source.count;i++) {
          const p = 16*i
          if ((a[p+12]-x)**2+(a[p+14]-z)**2>radius*radius) continue
          if (bed.name==='shrub' && a[p+5]<.5) continue
          if (!bed.mesh) {
            material ??= receive(leafMaterial())
            const capacity = bed.sources.reduce((n,m)=>n+m.count,0)
            bed.mesh = new InstancedMesh(cluster(bed.name,bed.count),material,capacity)
            bed.mesh.receiveShadow = true
            root.add(bed.mesh)
          }
          source.getMatrixAt(i,matrix)
          source.getColorAt(i,color)
          bed.mesh.setMatrixAt(count,matrix)
          bed.mesh.setColorAt(count++,color)
        }
      }
      if (!bed.mesh) continue
      bed.mesh.visible = count>0
      bed.mesh.count = count
      if (!count) continue
      for (const attribute of [bed.mesh.instanceMatrix,bed.mesh.instanceColor]) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0,count*attribute.itemSize)
        attribute.needsUpdate = true
      }
      bed.mesh.computeBoundingSphere()
    }
  }
}
