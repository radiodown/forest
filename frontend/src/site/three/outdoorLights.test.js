import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, MeshLambertMaterial, ShaderLib } from 'three'
import { sunAt } from '../siteMetrics.js'
import { toWorld } from './geometry.js'
import { nightAt } from './night.js'
import { bakeLights, outdoorLights } from './outdoorLights.js'
import { doorways, towerGeometry } from './towers.js'

test('계절에 관계없이 낮과 야경 버튼은 소등과 점등을 선택하며 해 질 무렵 밝기가 연속해서 바뀐다',()=>{
  for (const date of ['2026-06-21','2026-12-21']) {
    const at = minutes=>nightAt(sunAt(date,minutes).altitude,minutes)
    assert.equal(at(660).strength,0)
    assert.equal(at(1260).strength,1)
    assert.equal(at(1260).darkness,1)
    assert.equal(at(0).strength,at(1260).strength)
    assert.ok(at(0).share<at(1260).share)
  }
  assert.deepEqual([3,-1,-5].map(h=>nightAt(h,1080).strength),[0,.5,1])
})

test('조명은 거리에 따라 약해지고 수경시설과 산책로의 색 채널과 높이 범위가 구분된다',()=>{
  const source = {x:.5,y:0,z:.5,radius:5,height:2,power:1}
  const map = bakeLights([source,{...source,y:-4,cool:true}])
  const {width,height,data} = map.image
  function at(level,dx=0) {
    const x = (level%4+.5)*width/4+dx
    const z = (Math.floor(level/4)+.5)*height/4
    const i = (z*width+x)*2
    return [data[i],data[i+1]]
  }
  // The lowest slice is at -6 m. The two fixtures share a plan position.
  assert.deepEqual(at(2),[0,128])
  assert.deepEqual(at(4),[0,0])
  assert.deepEqual(at(6),[128,0])
  assert.ok(at(6,2)[0]<128 && at(6,2)[0]>0)
  assert.deepEqual(at(6,5),[0,0])
  assert.deepEqual(at(8),[0,0])
  map.dispose()
})

test('현관 조명의 기준점은 각 동의 출입구 차양 아래에 있다',()=>{
  const points = []
  const {geometry} = towerGeometry('224',{pool:point=>points.push(toWorld(point))})
  const entries = doorways('224').filter(entry=>entry.distance<11)
  assert.ok(entries.length)
  assert.equal(points.length,entries.length)
  for (const [i,[x,z]] of points.entries()) {
    const [u,v] = entries[i].at(0,0)
    assert.ok(Math.hypot(x-u,z-v)<2.8)
  }
  geometry.dispose()
})

test('야간에 처음 만든 조명 텍스처를 재사용하고 낮에는 가로등과 불빛을 숨긴다',()=>{
  const lights = outdoorLights(), root = new Group()
  const material = lights.receive(new MeshLambertMaterial())
  const shader = {...ShaderLib.lambert,uniforms:{}}
  material.onBeforeCompile(shader)
  const {pools,outdoor} = shader.uniforms
  lights.post([452,449],[450,449],true)
  lights.finish(root)
  assert.equal(pools.value,null)
  assert.equal(root.children[0].visible,false)
  lights.update(nightAt(-16,1260))
  assert.equal(root.children[0].visible,true)
  assert.equal(lights.windows.night.value,1)
  const map = pools.value
  assert.ok(map.isDataTexture)
  lights.update(nightAt(30,660))
  assert.equal(root.children[0].visible,false)
  assert.equal(outdoor.value,0)
  lights.update(nightAt(-1,1080))
  assert.equal(outdoor.value,.5)
  assert.equal(pools.value,map)
  let disposed = false
  map.addEventListener('dispose',()=>{disposed=true})
  lights.dispose()
  assert.ok(disposed)
})
