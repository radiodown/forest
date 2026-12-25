import assert from 'node:assert/strict'
import test from 'node:test'
import { Mesh, Raycaster, ShapeGeometry, ShapeUtils, Vector3 } from 'three'
import cad from '../cad/amenities.json' with {type:'json'}
import envelopes from '../cad/envelopes.json' with {type:'json'}
import { toWorld } from './geometry.js'
import { gardenShape, places, planFacility } from './places.js'
import { doorways } from './towers.js'

test('지상 슬래브가 두 선큰, 진입광장, 상가 전면과 외부계단을 가리지 않는다',()=>{
  const shape = gardenShape()
  const geometry = new ShapeGeometry(shape)
  const surface = new Mesh(geometry)
  const ray = new Raycaster()
  function paved(x,z) {
    const [u,v] = toWorld([x,z])
    ray.set(new Vector3(u,-v,1),new Vector3(0,0,-1))
    return ray.intersectObject(surface).length>0
  }
  for (const [x,z] of [[475,391],[419,360],[176,465],[440,530],[435,600],
    [921,491],[914,456],[564,335],[545,343],[477,310],[255,593],[291,585],
    [692,596],[815,594],[620,602]]) assert.ok(!paved(x,z),[x,z].join())
  for (const [x,z] of [[456,391],[475,412],[419,383],[250,420],[440,504],[814,410],
    [564,352],[892,491]]) assert.ok(paved(x,z),[x,z].join())

  // Earcut must cover all of the remaining podium, even at narrow
  // corners between an emergency ramp and the main driveway.
  const {shape:outline,holes} = shape.extractPoints()
  const area = Math.abs(ShapeUtils.area(outline))-holes.reduce((sum,h)=>sum+Math.abs(ShapeUtils.area(h)),0)
  const points = geometry.attributes.position, indices = geometry.index
  const get = i=>new Vector3().fromBufferAttribute(points,indices.getX(i))
  let total = 0
  for (let i=0;i<indices.count;i+=3) {
    const a = get(i)
    total+=get(i+1).sub(a).cross(get(i+2).sub(a)).length()/2
  }
  assert.ok(Math.abs(area-total)<.05,area+' vs '+total)
  geometry.dispose()
  surface.material.dispose()
})

test('동 현관 90곳의 기준점이 해당 동의 외벽에 개별적으로 연결된다',()=>{
  const entries = Object.keys(envelopes).flatMap(id=>doorways(id))
  assert.equal(entries.length,cad.G.door.length)
  assert.equal(entries.length,90)
  assert.ok(entries.every(entry=>entry && entry.distance<11))
  assert.equal(new Set(entries.map(entry=>entry.at(0,0).join())).size,entries.length)
})

test('공간별 카메라는 서로 다른 주소와 유효한 확대 범위를 갖는다',()=>{
  assert.equal(new Set(places.map(p=>p.id)).size,places.length)
  for (const {id,point,w,h,yaw,polar} of places) {
    assert.ok(point.length===2 && point.every(Number.isFinite) && Number.isFinite(yaw),id)
    assert.ok(w>0 && h>=400/42 && polar>0 && polar<=82,id)
  }
  for (const id of ['sunken','signature','west','gate1','gate2','gate3','parking1','parking2','parking3',
    'daycare2','library','cafe','arcade','bikes','recycle','fitness','play','b1','b2','ramp','pool','court','storage'])
    assert.ok(places.some(p=>p.id===id),id)
})

test('3D 주요 공간마다 시설 설명이 있고 지하층 전체 보기에서는 동 정보를 표시한다',()=>{
  for (const place of places) {
    const facility = planFacility(place)
    if (place.id==='b1' || place.id==='b2') assert.equal(facility,null)
    else {
      assert.equal(facility?.name,place.name)
      assert.ok(facility.note && facility.category,place.id)
      if (place.level) assert.equal(facility.floor,place.level)
    }
  }
})
