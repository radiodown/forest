import test from 'node:test'
import assert from 'node:assert/strict'
import complex from '../../../../backend/src/complex.json' with {type:'json'}
import { placements } from '../../../../backend/src/placements.js'
import { heights } from '../amenities.js'
import envelopes from '../cad/envelopes.json' with {type:'json'}
import towers from '../cad/towers.json' with {type:'json'}
import { edge, toWorld } from './geometry.js'
import { floorBase, homeWindow, towerGeometry } from './towers.js'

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
      assert.equal(position.y,floorBase(floor)+1.5)
      assert.ok(position.y<heights[row.buildingId])
      homes.add(position.toArray().join())
    }
  }
  assert.equal(homes.size,3250)
})

test('동별 3D 모델에 유효한 면과 지붕이 있고 동 번호는 최상층 위에 놓인다',()=>{
  for (const {id} of complex.buildings) {
    const {geometry,anchor} = towerGeometry(id)
    const {position,normal,uv,color} = geometry.attributes
    assert.equal(geometry.boundingBox.min.y,0)
    assert.ok(geometry.boundingBox.max.y>heights[id] && geometry.boundingBox.max.y<anchor.y)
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
