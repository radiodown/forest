import assert from 'node:assert/strict'
import test from 'node:test'
import { getPlan } from '../plan/catalog.js'
import { buildModel } from './model.js'
import { clearAt } from './movement.js'
import { finish } from './materials.js'
import { extras, fixtures, preset, toggleItems } from './options.js'
import { openingProfile } from './structure.js'

// Inspect actual glazing vertices as well as the schedule. A rotated side
// window must preserve the vertical dimension and the sill above the floor.
for (const [type,axis,start,basicAxis,basicStart] of [
  ['84A',100,7680,2090,7700],['84B',10550,8350,8750,8350],
]) {
  test(type+' 싱크대 앞 창의 폭·높이, 기준층 마감 바닥 기준 창턱, 비확장 발코니 출입창',()=>{
    const plan=getPlan(type,true,false)
    const opening=plan.geometry.openings.find(o=>o.axis===axis && o.start===start)
    assert.deepEqual([opening.end-start,opening.height],[1200,1250])
    assert.deepEqual(openingProfile(opening),[1110,2360])
    const model=buildModel(plan)
    try {
      model.show({inside:true})
      const along=[],heights=[]
      for (const level of ['base','upper']) {
        const {position,surface}=model.root.getObjectByName('shell/'+level).geometry.attributes
        for (let i=0;i<position.count;i++) {
          if (surface.getX(i)!==finish.frosted) continue
          const x=position.getX(i),z=position.getZ(i)
          const [u,v]=opening.vertical?[z,x]:[x,z]
          if (Math.abs(v-axis)>12 || u<start || u>opening.end) continue
          along.push(u)
          heights.push(position.getY(i))
        }
      }
      assert.deepEqual([Math.min(...along),Math.max(...along)],[start,start+1200])
      assert.deepEqual([Math.min(...heights),Math.max(...heights)],[1110,2360])
    } finally { model.dispose() }
    const basic=getPlan(type,false,false).geometry.openings.find(o=>o.axis===basicAxis && o.start===basicStart)
    assert.deepEqual([basic.end-basic.start,basic.height],[1200,2500])
    assert.deepEqual(openingProfile(basic,false),[0,2400])
  })
}

test('냉장고장 양옆과 상부만 고정하고 기본 화면에서 설치 자리는 비운다',()=>{
  for (const [key,expanded,width] of [['84A',true,1970],['84A',false,1070],['84B',true,2030]]) {
    const plan=getPlan(key,expanded,true)
    const {bay}=plan.fittings.find(f=>f.bay)
    const [x,z,w,d]=bay.opening
    assert.equal(bay.vertical?d:w,width)
    const model=buildModel(plan)
    try {
      model.show()
      const base=model.root.getObjectByName('fridge/base')
      const top=model.root.getObjectByName('fridge/upper')
      assert.ok(base.visible && !top.visible)
      assert.deepEqual(base.userData.obstacles,bay.sides)
      const clear=()=>clearAt(x+w/2,z+d/2,model.obstacles)
      assert.ok(clear())
      model.show({inside:true})
      assert.ok(top.visible && clear())
      assert.ok(top.userData.occluders.some(([lo,hi])=>
        lo[1]>1800 && lo[0]<=x+w/2 && hi[0]>=x+w/2 && lo[2]<=z+d/2 && hi[2]>=z+d/2))
      model.show({inside:true,layout:{shown:preset('showroom'),sizes:{}}})
      assert.equal(clear(),key==='84B'||!expanded)
      if (key==='84B') assert.equal(model.root.getObjectByName('appliances/base'),undefined)
    } finally { model.dispose() }
  }
  assert.ok(!getPlan('84B',false,false).fittings.some(f=>f.bay))
})

test('84A 냉장고장을 끄면 가전도 숨기고 주방 칸막이는 별도로 유지한다',()=>{
  const cabinet=fixtures.filter(f=>f.id==='fridge')
  const appliance=extras.filter(f=>f.id==='appliances')
  const empty=toggleItems(preset('showroom'),cabinet,false)
  assert.ok(empty.partition && !empty.fridge && !empty.appliances)
  const filled=toggleItems(empty,appliance,true)
  assert.ok(filled.fridge && filled.appliances)
  assert.ok(preset('plan').fridge && !preset('plan').appliances)
})
