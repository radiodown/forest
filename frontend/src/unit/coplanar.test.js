import assert from 'node:assert/strict'
import test from 'node:test'
import { DoubleSide, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { getPlan } from '../plan/catalog.js'
import { buildModel } from './model.js'
import { roomAt } from './movement.js'
import { modelTypes } from './types.js'

// Two finishes on the same plane flicker as the camera moves, because the
// depth buffer cannot order them. Collect the overlapping triangles that
// face the same way, then keep those that a visitor can see from a room.
const minArea=1500, minWidth=4

function planes(meshes) {
  const found=new Map()
  for (const mesh of meshes) {
    mesh.updateMatrix()
    const {position,color,surface,swatch}=mesh.geometry.attributes, {index}=mesh.geometry
    const at=new Float32Array(position.count*3), point=new Vector3()
    for (let i=0;i<position.count;i++) point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrix).toArray(at,3*i)
    const flip=mesh.matrix.determinant()<0?-1:1
    for (let i=0;i<index.count;i+=3) {
      const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)]
      const axis=[0,1,2].find(k=>Math.abs(at[3*ids[0]+k]-at[3*ids[1]+k])<.002 && Math.abs(at[3*ids[0]+k]-at[3*ids[2]+k])<.002)
      if (axis===undefined) continue
      // In cyclic order, so the sign of the area gives the direction.
      const points=ids.map(j=>[at[3*j+(axis+1)%3],at[3*j+(axis+2)%3]])
      const area=cross(...points)/2
      if (Math.abs(area)<minArea/2) continue
      const side=Math.sign(area)*flip, level=at[3*ids[0]+axis]
      const paint=[color.getX(ids[0]),color.getY(ids[0]),color.getZ(ids[0]),surface.getX(ids[0]),swatch.getX(ids[0])].join()
      const key=[axis,side,Math.round(level*20)].join()
      if (!found.has(key)) found.set(key,[])
      const us=points.map(p=>p[0]), vs=points.map(p=>p[1])
      found.get(key).push({axis,side,level,paint,name:mesh.name,points:area<0?points.reverse():points,
        left:Math.min(...us),right:Math.max(...us),low:Math.min(...vs),high:Math.max(...vs)})
    }
  }
  return found.values()
}
const cross=([a,b],[c,d],[e,f])=>(c-a)*(f-b)-(d-b)*(e-a)

// Sutherland-Hodgman. Both triangles run counterclockwise.
function overlap(a,b) {
  let shape=a.points
  for (let i=0;i<3 && shape.length;i++) {
    const [p,q]=[b.points[i],b.points[(i+1)%3]], input=shape
    shape=[]
    input.forEach((c,k)=>{
      const d=input[(k+1)%input.length], u=cross(p,q,c), v=cross(p,q,d)
      if (u>=0) shape.push(c)
      if (u*v<0) shape.push([0,1].map(n=>c[n]+(d[n]-c[n])*u/(u-v)))
    })
  }
  return shape
}

function overlaps(plan,model) {
  const meshes=model.root.children.filter(m=>m.visible && !m.material.transparent)
  const candidates=[]
  for (const list of planes(meshes)) {
    list.sort((a,b)=>a.left-b.left)
    for (let i=0;i<list.length;i++) for (let j=i+1;j<list.length && list[j].left<list[i].right-minWidth;j++) {
      const [a,b]=[list[i],list[j]]
      if (a.paint===b.paint || Math.min(a.high,b.high)-Math.max(a.low,b.low)<minWidth ||
          Math.min(a.right,b.right)-Math.max(a.left,b.left)<minWidth) continue
      const shape=overlap(a,b)
      let area=0
      for (let k=1;k<shape.length-1;k++) area+=cross(shape[0],shape[k],shape[k+1])/2
      if (area<minArea) continue
      const middle=[0,1].map(n=>shape.reduce((sum,p)=>sum+p[n],0)/shape.length)
      candidates.push({...a,names:a.name+' ~ '+b.name,area:Math.round(area),middle})
    }
  }
  const materials=meshes.map(m=>m.material), solid=new MeshBasicMaterial({side:DoubleSide})
  for (const mesh of meshes) mesh.material=solid
  const shown=[], checked=new Set()
  for (const {axis,side,level,middle,names,area} of candidates) {
    const origin=new Vector3(), direction=new Vector3().setComponent(axis,side)
    origin.setComponent(axis,level+side*.3)
    origin.setComponent((axis+1)%3,middle[0])
    origin.setComponent((axis+2)%3,middle[1])
    const id=origin.toArray().map(Math.round).join()
    if (checked.has(id)) continue
    checked.add(id)
    const open=origin.clone().addScaledVector(direction,axis===1?0:40)
    if (!roomAt(plan,open.x,open.z)) continue
    if (plan.geometry.solids.some(({box:[x,z,w,d]})=>open.x>x && open.x<x+w && open.z>z && open.z<z+d)) continue
    // A face that touches another solid is covered. Inside a solid the
    // ray leaves more surfaces than it enters.
    const hits=new Raycaster(origin,direction).intersectObjects(meshes,false)
    if (hits[0]?.distance<25) continue
    const depth=hits.reduce((n,h)=>n+Math.sign(h.face.normal.dot(direction)*h.object.matrix.determinant()),0)
    if (depth>0) continue
    shown.push('xyz'[axis]+(side>0?'+':'-')+' '+names+' '+area+'㎟ @'+id)
  }
  meshes.forEach((mesh,i)=>{ mesh.material=materials[i] })
  solid.dispose()
  return shown
}

const packages={entry:true,kitchen:true,bedroom:true,dress:true,lightLiving:true}
for (const id of modelTypes) for (const options of [{},packages])
  test(id+(options.entry?' 옵션 적용':' 기본시공')+' 같은 평면에 겹쳐 깜빡이는 마감 없음',()=>{
    const plan=getPlan(id,true,false,[],options)
    const model=buildModel(plan)
    try {
      model.show({inside:true})
      model.root.scale.x=1
      model.root.updateMatrixWorld(true)
      assert.deepEqual(overlaps(plan,model),[])
    } finally { model.dispose() }
  })
