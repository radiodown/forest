import assert from 'node:assert/strict'
import test from 'node:test'
import { OrthographicCamera, PerspectiveCamera, Vector3 } from 'three'
import { pacing, sampleOffsets, shiftProjection } from './refine.js'

test('표본은 한 픽셀 안에 고르게 퍼지고 마지막은 원래 시점이다',()=>{
  for (const count of [4,12,16]) {
    const offsets=sampleOffsets(count)
    assert.equal(offsets.length,count)
    assert.deepEqual(offsets.at(-1),[0,0])
    assert.equal(new Set(offsets.map(String)).size,count)
    for (const axis of [0,1]) {
      assert.ok(offsets.every(o=>Math.abs(o[axis])<=.5))
      assert.ok(Math.abs(offsets.reduce((sum,o)=>sum+o[axis],0)/count)<.13)
    }
  }
})

test('원근과 직교 투영을 거리와 관계없이 같은 픽셀만큼 옮기고 되돌린다',()=>{
  for (const camera of [new PerspectiveCamera(63,1.6,28,35000),new OrthographicCamera(-800,800,500,-500,50,80000)]) {
    camera.position.set(100,200,300)
    camera.updateMatrixWorld()
    const original=camera.projectionMatrix.clone()
    const points=[new Vector3(0,0,-900),new Vector3(400,-150,-9000)]
    const before=points.map(p=>p.clone().project(camera))
    shiftProjection(camera,.25,-.5,1600,1000)
    points.forEach((p,i)=>{
      const at=p.clone().project(camera)
      assert.ok(Math.abs((at.x-before[i].x)*800-.25)<1e-6)
      assert.ok(Math.abs((at.y-before[i].y)*500+.5)<1e-6)
      assert.ok(Math.abs(at.z-before[i].z)<1e-9)
      assert.ok(at.unproject(camera).distanceTo(p)<.1)
    })
    camera.updateProjectionMatrix()
    assert.deepEqual(camera.projectionMatrix.elements,original.elements)
  }
})

const walk=(pace,interval,frames=20)=>{ for (let i=0;i<frames;i++) pace.note(interval) }

test('느린 화면만 이동 중 해상도를 낮추고, 효과가 없으면 원래대로 고정한다',()=>{
  const fast=pacing()
  walk(fast,16.7,100)
  assert.equal(fast.scale,1)
  // One long pause while a model is rebuilt is not a slow display.
  fast.note(320)
  walk(fast,16.7)
  assert.equal(fast.scale,1)

  assert.equal(fast.samples(12),12)

  const gpu=pacing()
  walk(gpu,60,5)
  assert.ok(gpu.scale<1)
  walk(gpu,30,60)
  assert.ok(gpu.scale<1)
  gpu.rest()
  assert.ok(gpu.scale<1)

  // Far too slow for either size, but still faster with fewer pixels.
  const software=pacing()
  walk(software,500,5)
  walk(software,220)
  assert.ok(software.scale<1)
  assert.equal(software.samples(12),1)

  // A browser that saves power offers 30 frames per second at any size.
  const saving=pacing()
  walk(saving,33.3,60)
  assert.equal(saving.scale,1)
  walk(saving,33.3,60)
  assert.equal(saving.scale,1)
})
