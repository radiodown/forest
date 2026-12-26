import assert from 'node:assert/strict'
import test from 'node:test'
import { getPlan } from '../plan/catalog.js'
import { daylightVolume } from './daylight.js'
import { surfaceMaterial, finishSheets } from './materials.js'
import { modelTypes } from './types.js'

function sample({texture},x,y,z) {
  const {data,width,height}=texture.image
  const p=((z*height+y)*width+x)*4
  return Array.from(data.subarray(p,p+4))
}

test('외창의 방향과 높이, 가림에 따라 방으로 들어오는 빛이 바뀐다',()=>{
  const window={kind:'glass',exterior:true,axis:4000,start:1000,end:3000,height:2100}
  for (const vertical of [true,false]) {
    const plan={width:4000,height:4000,geometry:{openings:[{...window,vertical}]}}
    const volume=daylightVolume(plan)
    volume.bake(()=>false)
    const floor=sample(volume,10,0,10), ceiling=sample(volume,10,5,10)
    assert.ok(floor[vertical?0:2]>128)
    assert.ok(floor[1]>128 && ceiling[1]<128)
    assert.ok(floor[3]>sample(volume,0,0,0)[3])
    volume.bake(()=>true)
    assert.ok(sample(volume,10,0,10)[3]<floor[3]/4)
    volume.texture.dispose()
  }
  const openings=[{...window,exterior:false},{...window,kind:'door'}]
  const dark=daylightVolume({width:4000,height:4000,geometry:{openings}})
  dark.bake(()=>false)
  assert.deepEqual(sample(dark,10,0,10),[128,128,128,0])
  dark.texture.dispose()
})

test('기본 모드와 평면도에서 생략하고 이동하는 동안 같은 조명 지도를 쓰며 햇빛이 바뀌면 새로 만든다',()=>{
  const sheets=finishSheets()
  const surface=surfaceMaterial(getPlan('84A',true,false),sheets)
  const {daylightField,lampField,skyAmount}=surface.material.uniforms
  const noon=()=>[], evening=()=>[]
  try {
    surface.update([])
    surface.lighting(false,true,40,noon)
    surface.lighting(true,false,40,noon)
    assert.equal(daylightField.value,null)
    assert.equal(lampField.value,null)
    surface.lighting(true,true,45,noon)
    const map=daylightField.value
    const lamps=lampField.value, lampVersion=lamps.version
    const {version}=map
    assert.ok(skyAmount.value>0)
    surface.lighting(true,true,-10,noon)
    assert.equal(skyAmount.value,0)
    assert.equal(daylightField.value,map)
    assert.equal(map.version,version)
    assert.equal(lampField.value,lamps)
    assert.equal(lamps.version,lampVersion)
    surface.update([])
    surface.lighting(true,true,45,noon)
    assert.equal(map.version,version+1)
    assert.equal(lamps.version,lampVersion+1)
    let released=0
    for (const field of [daylightField,lampField]) field.value.addEventListener('dispose',()=>{ released++ })
    surface.lighting(true,true,10,evening)
    assert.notEqual(daylightField.value,map)
    assert.notEqual(lampField.value,lamps)
    assert.equal(released,2)
    for (const field of [daylightField,lampField]) field.value.addEventListener('dispose',()=>{ released++ })
    surface.lighting(false,true,10,evening)
    assert.equal(daylightField.value,null)
    assert.equal(lampField.value,null)
    assert.equal(released,4)
  } finally {
    surface.dispose()
    sheets.dispose()
  }
})

test('고품질 계산은 고품질 모드에서만 컴파일하고 방에 들어갈 때 다시 컴파일하지 않는다',()=>{
  const sheets=finishSheets()
  const surface=surfaceMaterial(getPlan('84A',true,false),sheets)
  const {material}=surface, {version}=material
  try {
    surface.update([])
    surface.lighting(false,true,40)
    assert.ok(!material.defines.HIGH_QUALITY)
    assert.equal(material.version,version)
    surface.lighting(true,false,40)
    assert.ok(material.defines.HIGH_QUALITY)
    assert.equal(material.version,version+1)
    surface.lighting(true,true,40)
    assert.equal(material.version,version+1)
    surface.lighting(false,true,40)
    assert.ok(!material.defines.HIGH_QUALITY)
    assert.equal(material.version,version+2)
  } finally {
    surface.dispose()
    sheets.dispose()
  }
})

test('모든 세대 타입에서 외창이 빛을 내고 조명 지도는 128 KiB 안에 들어간다',()=>{
  for (const id of modelTypes) {
    const plan=getPlan(id,true,false)
    const volume=daylightVolume(plan)
    volume.bake(()=>false)
    const {data}=volume.texture.image
    assert.ok(data.byteLength<=128*1024,id)
    assert.ok(data.some((n,i)=>i%4===3 && n>100),id)
    volume.texture.dispose()
  }
})
