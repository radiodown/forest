import assert from 'node:assert/strict'
import test from 'node:test'
import { getPlan } from '../plan/catalog.js'
import { lampMap } from './lampMap.js'
import { buildModel } from './model.js'
import { preset } from './options.js'
import { modelTypes } from './types.js'

function sample(texture,plan,x,z) {
  const {data,width,height}=texture.image
  const i=4*(Math.floor(z*height/plan.height)*width+Math.floor(x*width/plan.width))
  return Array.from(data.subarray(i,i+4))
}

test('천장등의 조명은 발광판에서 멀어질수록 약해지고 가림에 따라 바뀐다',()=>{
  const plan={width:5400,height:5400}
  const lamp={x:2700,y:2358,z:2700,w:900,d:120}
  const map=lampMap(plan,[lamp])
  try {
    const at=(x,z)=>sample(map.texture,plan,x,z)
    map.bake(()=>false)
    const center=at(2700,2700)
    assert.ok(center[2]>at(1800,2700)[2] && at(1800,2700)[2]>at(450,2700)[2])
    assert.ok(at(1800,2700)[0]>128 && at(3600,2700)[0]<128)
    assert.ok(at(2700,1800)[1]>128 && at(2700,3600)[1]<128)
    // The long edge has a wider wash. A cabinet affects the light below,
    // without moving the fixture on the ceiling.
    assert.ok(at(2300,2700)[3]>at(2700,2300)[3])
    map.bake(()=>true)
    assert.deepEqual(at(2700,2700),[128,128,0,center[3]])
    assert.deepEqual(at(20,20).slice(0,3),[128,128,0])
  } finally {
    map.texture.dispose()
  }
})

test('기본등과 우물 간접등은 중복되지 않고 상부장을 숨기면 작업등도 사라진다',()=>{
  for (const cove of [false,true]) {
    const plan=getPlan('84A',true,false,[],cove?{lightLiving:'living'}:{})
    const model=buildModel(plan)
    try {
      const {uniforms:u}=model.root.getObjectByName('shell/roof').material
      model.show({inside:true,layout:{shown:preset('basic',plan.key)}})
      model.lighting(true,true,40)
      const tray=plan.installation.ceiling.find(item=>item.room==='거실')
      const glow=sample(u.lampField.value,plan,tray.x,tray.z)[3]
      assert.equal(u.coveLight.value,cove)
      assert.ok(cove?glow===0:glow>160)
      assert.ok(u.taskLightsOn.value && u.taskStrip.value.length>0)
      assert.ok(u.taskHeight.value.some(y=>y>1.5))
      model.show({inside:true,layout:{shown:preset('empty',plan.key)}})
      assert.equal(u.taskLightsOn.value,false)
    } finally {
      model.dispose()
    }
  }
})

test('모든 타입의 천장 조명 지도는 128 KiB 안에 들어간다',()=>{
  for (const id of modelTypes) {
    const {texture}=lampMap(getPlan(id,true,false),[])
    assert.ok(texture.image.data.byteLength<=128*1024,id)
    texture.dispose()
  }
})
