import {
  BufferGeometry, Color, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh,
  MeshLambertMaterial, ShapeUtils, Vector2,
} from 'three'

// Heights are stored in steps of 20 cm above the ground level of the site,
// row by row from the top left corner of a square around the plan's origin.
export function heightAt({size,posts,heights},x,z) {
  const u = Math.min(posts-1,Math.max(0,(x/size+.5)*(posts-1)))
  const v = Math.min(posts-1,Math.max(0,(z/size+.5)*(posts-1)))
  const i = Math.min(posts-2,Math.floor(u)), j = Math.min(posts-2,Math.floor(v))
  const s = u-i, t = v-j, at = (a,b)=>heights[b*posts+a]
  return ((at(i,j)*(1-s)+at(i+1,j)*s)*(1-t)+(at(i,j+1)*(1-s)+at(i+1,j+1)*s)*t)/5
}

export const patchNames = ['inner','near','far']
export const patchAt = (data,x,z) =>
  data[patchNames.find(name=>Math.max(Math.abs(x),Math.abs(z))<=data[name].size/2) ?? 'far']

// A square of terrain, leaving out the part that a finer patch covers.
export function terrain({size,posts,heights},hole=0) {
  const position = new Float32Array(posts*posts*3), uv = new Float32Array(posts*posts*2), index = []
  const step = size/(posts-1)
  for (let j=0;j<posts;j++) for (let i=0;i<posts;i++) {
    const k = j*posts+i
    position.set([i*step-size/2,heights[k]/5,j*step-size/2],k*3)
    uv.set([i/(posts-1),1-j/(posts-1)],k*2)
    if (i===posts-1 || j===posts-1) continue
    const x = (i+.5)*step-size/2, z = (j+.5)*step-size/2
    if (Math.max(Math.abs(x),Math.abs(z))<hole/2) continue
    index.push(k,k+posts,k+1, k+1,k+posts,k+posts+1)
  }
  const geometry = new BufferGeometry().setIndex(index)
    .setAttribute('position',new Float32BufferAttribute(position,3))
    .setAttribute('uv',new Float32BufferAttribute(uv,2))
  geometry.computeVertexNormals()
  return geometry
}

const flats = ['#efece4','#e3e1da','#ebe4d6','#d9dcdd','#e6ddd0'].map(c=>new Color(c))
const houses = ['#d2cbbd','#c4a690','#dcd7cb','#b4b0a6','#c09a80'].map(c=>new Color(c))
const roofs = ['#a9aaa6','#8f9a91','#9c9488'].map(c=>new Color(c))
const storey = 2.9, bay = 3.4

// Each building is [height, x, z, dx, dz, ...] in half metres, clockwise.
export function blocks(data) {
  const position = [], normal = [], color = [], uv = [], index = []
  data.buildings.forEach(([height,...path],id)=>{
    const ring = []
    let x = 0, z = 0
    for (let i=0;i<path.length;i+=2) ring.push([x+=path[i]/2,z+=path[i+1]/2])
    const ground = Math.min(...ring.map(([x,z])=>heightAt(patchAt(data,x,z),x,z)))
    const low = ground-2, high = ground+height/2
    const wall = (height>50 ? flats : houses)[id%5], roof = roofs[id%3]
    ring.forEach(([x,z],i)=>{
      const [r,b] = ring[(i+1)%ring.length]
      const length = Math.hypot(r-x,b-z)
      if (length<.1) return
      const k = position.length/3, u = Math.max(1,Math.round(length/bay))
      position.push(x,low,z, r,low,b, r,high,b, x,high,z)
      for (let n=0;n<4;n++) {
        normal.push((z-b)/length,0,(r-x)/length)
        color.push(wall.r,wall.g,wall.b)
      }
      const base = -2/storey, top = (high-ground)/storey
      uv.push(0,base, u,base, u,top, 0,top)
      index.push(k,k+1,k+2, k,k+2,k+3)
    })
    const k = position.length/3
    for (const [x,z] of ring) {
      position.push(x,high,z)
      normal.push(0,1,0)
      color.push(roof.r,roof.g,roof.b)
      uv.push(0,0)
    }
    for (const [a,b,c] of ShapeUtils.triangulateShape(ring.map(p=>new Vector2(...p)),[])) index.push(k+a,k+c,k+b)
  })
  return new BufferGeometry().setIndex(index)
    .setAttribute('position',new Float32BufferAttribute(position,3))
    .setAttribute('normal',new Float32BufferAttribute(normal,3))
    .setAttribute('color',new Float32BufferAttribute(color,3))
    .setAttribute('uv',new Float32BufferAttribute(uv,2))
}

// Crowns on the wooded slopes, so that the nearest hill does not look mown.
// wooded(x,z) reads the ground picture. Further away its grain is enough.
export function crowns(data,wooded,reach=1900) {
  const places = []
  let seed = 4177
  function random() {
    seed = (Math.imul(1664525,seed)+1013904223)>>>0
    return seed/4294967296
  }
  for (let z=-reach;z<reach;z+=11) for (let x=-reach;x<reach;x+=11) {
    const u = x+random()*9, v = z+random()*9, size = 5+random()*3.6
    const r = Math.hypot(u,v)
    if (r>reach || r<230 || (r>1100 && random()<.35) || !wooded(u,v)) continue
    places.push([u,v,r>1100 ? size*1.25 : size])
  }
  const mesh = new InstancedMesh(new IcosahedronGeometry(1,1),new MeshLambertMaterial(),places.length)
  const matrix = new Matrix4(), color = new Color()
  places.forEach(([x,z,size],i)=>{
    matrix.makeScale(size,size*1.08,size).setPosition(x,heightAt(patchAt(data,x,z),x,z)+size*.35,z)
    mesh.setMatrixAt(i,matrix)
    mesh.setColorAt(i,color.setHSL(.235+random()*.06,.27+random()*.13,.22+random()*.11))
  })
  mesh.frustumCulled = false
  return mesh
}

// Everything beyond the site boundary, in the coordinates of the site model.
export function surroundings(data,pictures,facade,wooded) {
  const group = new Group()
  patchNames.forEach((name,i)=>{
    const hole = i ? data[patchNames[i-1]].size : 0
    group.add(new Mesh(terrain(data[name],hole),new MeshLambertMaterial({map:pictures[name]})))
  })
  group.add(new Mesh(blocks(data),new MeshLambertMaterial({map:facade,vertexColors:true})))
  group.add(crowns(data,wooded))
  return group
}
