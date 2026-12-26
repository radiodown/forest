import assert from 'node:assert/strict'
import test from 'node:test'
import { getPlan } from '../plan/catalog.js'
import { facade, homeSun, sunAt } from '../site/siteMetrics.js'
import { sunPools, sunVector } from './sunlight.js'

const home=(siteRotation,line)=>({buildingId:'216',line,floor:20,orientation:{siteRotation}})

test('태양은 거실 창이 +Z를 향하는 세대의 축으로 옮겨도 같은 각도로 비춘다',()=>{
  for (const [rotation,line] of [[0,1],[-90,4]]) {
    const row=home(rotation,line), {direction:out}=facade(row)
    for (const minutes of [540,720,960]) {
      const {direction,altitude}=sunAt('2026-05-15',minutes), sun=homeSun(row,'2026-05-15',minutes)
      assert.equal(sun.altitude,altitude)
      assert.ok(Math.abs(sun.direction[1]-(direction[0]*out[0]+direction[1]*out[1]))<1e-12)
      assert.ok(Math.abs(Math.hypot(...sun.direction)-1)<1e-9)
    }
  }
})

test('밤이거나 다른 동이 가리면 직사광이 없다',()=>{
  assert.equal(homeSun(home(0,1),'2026-05-15',0).clear,false)
  assert.equal(sunVector({altitude:30,direction:[0,1],clear:false}),undefined)
  assert.equal(sunVector(undefined),undefined)
  const up=sunVector({altitude:30,direction:[0,1],clear:true})
  assert.ok(Math.abs(up.y-.5)<1e-9 && up.z>0 && Math.abs(up.length()-1)<1e-9)
})

test('해를 향한 창의 빛만 바닥에 떨어지고 좌우 반전 세대는 거울상이 된다',()=>{
  const plan=getPlan('84A',true,false), mirrored={...plan,mirrored:true}
  assert.deepEqual(sunPools(plan,undefined),[])
  const pools=sunPools(plan,sunVector({altitude:50,direction:[.3,.954],clear:true}))
  assert.ok(pools.length>0)
  for (const {x,z,strength} of pools) {
    assert.ok(x>=0 && x<=plan.width && z>=0 && z<=plan.height && strength>0)
    assert.ok(z>plan.height/2)
  }
  assert.deepEqual(sunPools(mirrored,sunVector({altitude:50,direction:[-.3,.954],clear:true})),pools)
  assert.deepEqual(sunPools(plan,sunVector({altitude:50,direction:[0,-1],clear:true})).filter(p=>p.z>plan.height/2),[])
})
