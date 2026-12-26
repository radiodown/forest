import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { getPlan } from '../plan/catalog.js'
import { finishes } from './finishes.js'
import { builtInFridge } from './fridge.js'
import { batch } from './geometry.js'
import { finish } from './materials.js'
import { buildModel } from './model.js'
import { clearAt, fridgeView, viewObstacles } from './movement.js'
import { reflectiveGroups, reflectivePanes } from './reflections.js'
import { modelTypes } from './types.js'

function cabinet(plan) {
  const layers={base:batch(),upper:batch()}
  const {bay}=plan.fittings.find(f=>f.bay)
  builtInFridge(layers,bay,plan,finishes(plan))
  return [layers.base.mesh(),layers.upper.mesh()]
}

test('84A 전시 조합은 다용도실 쪽 김치냉장고와 4도어의 손잡이가 이어진다',()=>{
  const plan=getPlan('84A',true,false,[],{fridge:'objectPair'})
  const [four,three]=plan.installation.fridge
  assert.deepEqual([four.name,four.width,four.depth],['M62BAAA332',914,698])
  assert.deepEqual([three.name,three.width,three.depth],['Z334AAA151',666,685])
  const [x,z]=three.rect
  assert.equal(z+666,four.rect[1])
  const meshes=cabinet(plan)
  const face=(u,y)=>{
    const ray=new Raycaster(new Vector3(x-300,y,z+u),new Vector3(1,0,0))
    const hit=ray.intersectObjects(meshes)[0]
    return [hit.distance,hit.object.geometry.attributes.surface.getX(hit.face.a)]
  }
  for (const u of [330,890,1350]) {
    assert.deepEqual(face(u,825),[324,finish.plain])
    assert.deepEqual(face(u,260),[300,finish.applianceGlass])
  }
  assert.deepEqual(face(330,464),[324,finish.plain])
  assert.deepEqual(face(890,464),[300,finish.applianceGlass])
  assert.deepEqual(face(890,1450),[300,finish.applianceGlass])
  assert.deepEqual(face(1350,1450),[300,finish.blackGlass])
  assert.ok(face(666,2050)[0]>face(330,2050)[0])
})

test('좌우 반전 시에도 블랙글라스는 4도어 우측 상단에만 한 장으로 보인다',()=>{
  for (const id of ['84A','84B','84C']) for (const mirrored of [false,true]) {
    const plan=getPlan(id,true,mirrored,[],{fridge:'object'})
    const [four,panel]=plan.installation.fridge
    assert.equal(panel.name,'판넬')
    const axis=id==='84B'?0:1
    const rightFirst=(id==='84C')!==mirrored
    const panes=reflectivePanes(cabinet(plan)).filter(p=>p.kind==='blackGlass')
    assert.equal(reflectiveGroups(panes).length,1)
    for (const pane of panes) {
      assert.equal(pane.start,four.rect[axis]+(rightFirst?0:457)+4)
      assert.equal(pane.end-pane.start,449)
    }
    assert.deepEqual(panes.map(p=>[p.bottom,p.top]),[[849,1050],[1050,1858]])
  }
})

test('1도어 조합은 냉동·냉장·김치 순으로 전면이 이어지고 상부장 문선과 맞는다',()=>{
  for (const id of ['74','113']) for (const mirrored of [false,true]) {
    for (const fridge of ['collection','collectionTrio']) {
      const plan=getPlan(id,true,mirrored,[],{fridge})
      const units=plan.installation.fridge.toSorted((a,b)=>(mirrored?-1:1)*(a.rect[1]-b.rect[1]))
      assert.deepEqual(units.map(m=>m.name),['BC1F4AA','BC1L4AA','BC1K4AA'].slice(0,fridge==='collection'?2:3))
      const meshes=cabinet(plan)
      assert.equal(reflectivePanes(meshes).length,0)
      for (const {rect:[x,z,w,d]} of units) {
        assert.deepEqual([w,d],[670,598])
        const ray=(u,y)=>new Raycaster(new Vector3(x-100,y,z+u),new Vector3(1,0,0))
          .intersectObjects(meshes)[0]
        for (const y of [464,825,1049,1051,1780]) {
          const hit=ray(270,y)
          assert.equal(hit.object.geometry.attributes.surface.getX(hit.face.a),finish.applianceGlass)
        }
        assert.equal(ray(270,2050).distance,100)
        assert.ok(ray(1,2050).distance>100)
      }
    }
  }
})

test('모든 타입의 냉장고장 시점에서 각 냉장고 하단까지 볼 수 있다',()=>{
  for (const id of modelTypes) {
    const plan=getPlan(id,true,false,[],{kitchen:true,fridge:'objectPair'})
    const model=buildModel(plan)
    try {
      model.show({inside:true})
      model.root.updateMatrixWorld(true)
      const boxes=viewObstacles(model)
      const [x,z,,,y]=fridgeView(plan,boxes)
      assert.ok(clearAt(x,z,boxes),id)
      const eye=new Vector3(x,y,z)
      const {vertical,reverse}=plan.fittings.find(f=>f.bay).bay
      for (const {rect:[a,b,w,d]} of plan.installation.fridge) {
        const front=vertical?new Vector3(reverse?a+w:a,240,b+d*.35):new Vector3(a+w*.35,240,reverse?b:b+d)
        const ray=new Raycaster(eye,front.sub(eye).normalize())
        const hit=ray.intersectObjects(model.root.children.filter(m=>m.visible))[0]
        assert.equal(hit?.object.name,'fridge/base',id)
        assert.equal(hit.object.geometry.attributes.surface.getX(hit.face.a),finish.applianceGlass,id)
      }
    } finally { model.dispose() }
  }
})
