import assert from 'node:assert/strict'
import test from 'node:test'
import { Mesh, Raycaster, Vector3 } from 'three'
import { getPlan } from '../plan/catalog.js'
import { halton } from '../render/refine.js'
import { buildModel } from './model.js'
import { preset } from './options.js'

const summary=hits=>hits.map(h=>[h.object.name,h.faceIndex,h.distance,...h.point.toArray()])

for (const [id,mirrored] of [['84A',false],['84A',true],['197-P',false]])
  test(id+(mirrored?' 반전':'')+' 구간별 광선 검사는 three의 전체 검사와 같은 면을 찾는다',()=>{
    const plan=getPlan(id,true,mirrored)
    const model=buildModel(plan)
    try {
      model.show({layout:{shown:preset('basic',plan.key),sizes:{}},inside:true})
      model.root.updateMatrixWorld()
      const meshes=model.root.children.filter(m=>m.visible)
      let found=0
      for (let i=1;i<=60;i++) {
        const eye=new Vector3(plan.width*halton(i,2),2300*halton(i,3),plan.height*halton(i,5))
        // Every tenth ray runs exactly along an axis.
        const direction=i%10 ? new Vector3(halton(i,7)-.5,halton(i,11)-.5,halton(i,13)-.5).normalize()
          : new Vector3(i%20?1:0,0,i%20?0:1)
        const ray=new Raycaster(eye,direction)
        const hits=summary(ray.intersectObjects(meshes,false))
        const all=[]
        for (const mesh of meshes) Mesh.prototype.raycast.call(mesh,ray,all)
        assert.deepEqual(hits,summary(all.sort((a,b)=>a.distance-b.distance)))
        found+=hits.length
      }
      assert.ok(found>100)
      for (const mesh of meshes) assert.deepEqual(mesh.geometry.drawRange,{start:0,count:Infinity})
    } finally { model.dispose() }
  })
