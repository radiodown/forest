import assert from 'node:assert/strict'
import test from 'node:test'
import { Mesh, ShapeGeometry, Raycaster, Vector3 } from 'three'
import first from '../cad/B1.json' with {type:'json'}
import second from '../cad/B2.json' with {type:'json'}
import ground from '../cad/G.json' with {type:'json'}
import amenities from '../cad/amenities.json' with {type:'json'}
import fixtures from '../cad/fixtures.json' with {type:'json'}
import envelopes from '../cad/envelopes.json' with {type:'json'}
import { basementShape, entryPoint, garage, ramps, structure } from './basement.js'
import { zones } from './clubhouse.js'
import { contains, toWorld } from './geometry.js'
import { bayKinds, parking, paths } from './parking.js'
import { reserves } from './fixtures.js'
import { plays, workouts } from '../facilityData.js'

test('지상 시설 도형의 수량과 기준점이 지상층 도면 표기와 맞는다',()=>{
  assert.equal(fixtures.inlet.length,20)
  assert.equal(fixtures.outlet.length,20)
  assert.equal(fixtures.bins.length,25)
  assert.equal(fixtures.lift.length,6)
  assert.equal(reserves.length,80)
  for (const kind of ['inlet','outlet','lift']) {
    fixtures[kind].forEach(([x,z,r=x,b=z],i)=>{
      const [,u,v] = amenities.G[kind][i]
      assert.ok(Math.hypot((x+r)/2-u,(z+b)/2-v)<12)
    })
  }
  assert.equal(workouts.length,3)
  assert.equal(plays.length,4)
})

test('지상 4면, B1 2,267면, B2 2,684면의 주차 도형이 각각 단 하나의 면을 만든다',()=>{
  assert.deepEqual(fixtures.outdoor,{accessible:ground.accessible,wide:ground.wide})
  for (const [level,cad,count] of [['G',ground,4],['B1',first,2267],['B2',second,2684]]) {
    const faces = []
    parking({face:ring=>faces.push(ring)},cad,0)
    assert.equal(faces.length,count)
    assert.equal(bayKinds.reduce((n,k)=>n+(cad[k]?.match(/M/g)?.length ?? 0),0),count)
    for (const ring of faces) {
      assert.equal(ring.length,4)
      assert.equal(new Set(ring.map(p=>p.join())).size,4)
      if (level==='G') continue
      for (const point of ring) assert.ok(contains(fixtures[level],point),level+point)
    }
  }
})

test('지하층 주차장 바닥의 단차, 이중 높이 체육관과 경사로 6곳의 개구부가 유효하다',()=>{
  assert.equal(ramps.length,6)
  for (const level of ['B1','B2']) {
    const geometry = new ShapeGeometry(basementShape(level))
    const slab = new Mesh(geometry)
    const ray = new Raycaster()
    function paved(x,z) {
      const [u,v] = toWorld([x,z])
      ray.set(new Vector3(u,-v,1),new Vector3(0,0,-1))
      return ray.intersectObject(slab).length>0
    }
    assert.ok(paved(386,448))
    assert.equal(paved(419,395),level==='B2')
    assert.equal(paved(507,394),false)
    assert.ok(zones(level).every(s=>s.y<garage[level]))
    for (const [x,r,start,end] of ramps) {
      assert.ok(paved(x-2,(start+end)/2))
      assert.equal(paved((x+r)/2,(start+end)/2),level==='B2')
    }
    for (const id of Object.keys(envelopes)) {
      const p = entryPoint(level,id,{x:0,z:0})
      assert.ok(amenities[level].door.some(([n,x,z])=>String(n)===id && String(toWorld([x,z]))===String(p)))
    }
    geometry.dispose()
    slab.material.dispose()
  }
})

test('지하 2층 원도 창고 3,241칸의 몸체와 덮개가 모두 단면 모델에 포함된다',()=>{
  const storage = [...paths(second.storage)]
  assert.equal(storage.length,3241)
  assert.ok(storage.every(ring=>ring.every(p=>contains(fixtures.B2,p))))
  const mesh = structure(second,'B2')
  const empty = structure({...second,storage:''},'B2')
  assert.equal(mesh.count-empty.count,storage.length*2)
  for (const m of [mesh,empty]) {
    assert.ok(m.instanceMatrix.array.every(Number.isFinite))
    m.dispose()
    m.geometry.dispose()
    m.material.dispose()
  }
})
