import test from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, MeshLambertMaterial } from 'three'
import complex from '../../../../backend/src/complex.json' with {type:'json'}
import { placements } from '../../../../backend/src/placements.js'
import { heights } from '../amenities.js'
import envelopes from '../cad/envelopes.json' with {type:'json'}
import towers from '../cad/towers.json' with {type:'json'}
import { contains, edge, toWorld } from './geometry.js'
import { attachLifts, floorBase, homeWindow, liftShafts, passages, towerGeometry } from './towers.js'

test('25개 동의 외벽 58개 구간이 호 라인별 최고 입주층 및 단지 도면 위치와 맞는다',()=>{
  assert.deepEqual(Object.keys(envelopes),complex.buildings.map(b=>b.id))
  assert.equal(Object.values(envelopes).flat().length,58)
  for (const {id,floors} of complex.buildings) {
    const steps = envelopes[id]
    const tops = placements.filter(p=>p.buildingId===id).map(p=>p.lastFloor)
    assert.deepEqual(steps.map(s=>s.top),[...new Set(tops)].sort((a,b)=>a-b),id)
    assert.equal(steps.at(-1).top,floors)
    const [x,y,r,b] = towers[id].bounds
    for (const {ring,windows} of steps) {
      assert.ok(windows.length && ring.length>=4)
      for (const [u,v] of ring) {
        assert.ok(u>x-5 && u<r+5 && v>y-5 && v<b+5,id)
      }
      for (const [i,offset,width] of windows) {
        assert.ok(offset>=0 && width>0 && offset+width<=edge(ring,i).length,id)
      }
    }
  }
})

test('3,250세대의 창 표시가 거실 방향과 입주층에 맞고 한 동에서 중복되지 않는다',()=>{
  const homes = new Set()
  for (const row of placements) {
    for (let floor=row.firstFloor;floor<=row.lastFloor;floor++) {
      const window = homeWindow({...row,floor})
      assert.ok(window && window.distance<12,row.buildingId+'동 '+floor+'층 '+row.line+'호')
      const {position,normal} = window
      assert.equal(normal[row.orientation.siteRotation===-90 ? 0 : 1],1)
      assert.equal(position.y,floorBase(floor,row.buildingId)+1.5)
      assert.ok(position.y<heights[row.buildingId])
      homes.add(position.toArray().join())
    }
  }
  assert.equal(homes.size,3250)
})

test('종횡단면도 기단, 기준층과 최상부 두 층의 높이 합이 각 동의 지붕 SL과 같다',()=>{
  for (const [id,steps] of Object.entries(envelopes)) {
    const top = steps.at(-1).top
    const penthouse = [210,211,212,213,214,221,224].includes(Number(id))
    assert.equal(floorBase(1,id),.65)
    assert.equal(floorBase(2,id),4.2)
    for (let floor=2;floor<=top;floor++) {
      const height = penthouse && floor>=top-1 ? 3.2 : 2.8
      assert.ok(Math.abs(floorBase(floor+1,id)-floorBase(floor,id)-height)<.001)
    }
    assert.ok(Math.abs(floorBase(top+1,id)-heights[id])<.001,id)
  }
})

test('25개 동의 승강로 68곳이 1층부터 각 날개의 지붕까지 한 번씩 이어진다',()=>{
  const centers = new Set()
  for (const {id} of complex.buildings) {
    const shafts = liftShafts(id)
    const count = id==='201' ? 1 : ['213','218','220','221','225'].includes(id) ? 2 : 3
    assert.equal(shafts.length,count,id)
    for (const {ring,floors} of shafts) {
      const [[x,z],,[r,b]] = ring
      const center = [(x+r)/2,(z+b)/2]
      centers.add(center.join())
      assert.equal(floors[0],.65)
      for (const {ring,top} of envelopes[id]) {
        assert.equal(contains(ring.map(toWorld),center),floorBase(top+1,id)<=floors.at(-1),id)
      }
    }
  }
  assert.equal(centers.size,68)
  assert.deepEqual(liftShafts('203').map(s=>s.floors.length-1),[20,28,29])
})

test('승강로 투시를 해제하면 외벽은 그대로 남고 추가한 도형과 재질만 해제된다',()=>{
  const {geometry} = towerGeometry('216')
  const tower = new Mesh(geometry,new MeshLambertMaterial())
  const remove = attachLifts(tower,liftShafts('216'))
  assert.ok(tower.material.transparent && tower.material.opacity<1)
  const shafts = tower.children.find(m=>m.geometry!==geometry).geometry
  assert.ok(shafts.attributes.position.array.every(Number.isFinite))
  assert.ok(Math.abs(shafts.boundingBox.min.y-.65)<.001)
  assert.ok(Math.abs(shafts.boundingBox.max.y-heights['216'])<.001)
  const materials = tower.children.map(m=>m.material)
  const disposed = new Set()
  for (const resource of [geometry,tower.material,shafts,...materials]) {
    resource.addEventListener('dispose',()=>disposed.add(resource))
  }
  remove()
  assert.deepEqual(disposed,new Set([shafts,...materials]))
  assert.equal(tower.children.length,0)
  assert.equal(tower.material.transparent,false)
  assert.equal(tower.material.opacity,1)
  assert.equal(tower.renderOrder,0)
  geometry.dispose()
  tower.material.dispose()
})

test('필로티 표기 64곳에 지상부 개구부가 있고 양쪽 또는 한쪽 외벽과 만난다',()=>{
  const all = Object.keys(envelopes).flatMap(passages)
  assert.equal(all.length,64)
  assert.equal(all.filter(p=>p.ends.length===2).length,61)
  for (const {ends,half,depth} of all) {
    assert.ok(depth>3 && depth<17)
    assert.ok(half>.6 && ends.every(e=>e.margin>half))
  }
})

test('동별 3D 모델에 유효한 면과 지붕이 있고 동 번호는 최상층 위에 놓인다',()=>{
  for (const {id} of complex.buildings) {
    const {geometry,anchor} = towerGeometry(id)
    const {position,normal,uv,color} = geometry.attributes
    assert.equal(geometry.boundingBox.min.y,0)
    assert.ok(Math.abs(geometry.boundingBox.max.y-heights[id]-6.1)<.001 && geometry.boundingBox.max.y<anchor.y)
    assert.ok(geometry.index.count>0 && geometry.index.array.every(i=>i<position.count))
    for (const attr of [position,normal,uv,color]) {
      assert.equal(attr.count,position.count)
      assert.ok(attr.array.every(Number.isFinite))
    }
    assert.ok(normal.array.some((value,i)=>i%3===1 && value===1))
    const [x,y,r,b] = envelopes[id].at(-1).lifts[0]
    assert.deepEqual([anchor.x,anchor.z],toWorld([(x+r)/2,(y+b)/2]))
    geometry.dispose()
  }
})
