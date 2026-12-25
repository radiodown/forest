import assert from 'node:assert/strict'
import test from 'node:test'
import { Raycaster, Vector3 } from 'three'
import { getPlan } from '../plan/catalog.js'
import { ceilingHeightFor, isTray, trayHeightFor } from '../plan/ceilingLayout.js'
import { buildModel } from './model.js'
import { clearAt, planViews, roomAt, trayView } from './movement.js'
import { preset, presets } from './options.js'
import { modelTypes } from './types.js'

const diningTypes=['113','152-P','171-P','192-P','197-P']
const pairedTypes=['74','84A','84B','84C']
const inside=(lamp,t)=>Math.abs(lamp.x-t.x)+lamp.w/2<t.w/2 && Math.abs(lamp.z-t.z)+lamp.d/2<t.d/2

// Test the visible geometry, including mirrored homes. A full ceiling
// across the opening or a light left at the old height will intercept the ray.
function heightAt(model,plan,x,z) {
  const origin=new Vector3(plan.mirrored?plan.width-x:x,2200,z)
  const hit=new Raycaster(origin,new Vector3(0,1,0)).intersectObjects(
    model.root.children.filter(m=>m.visible && m.name.endsWith('/roof')))[0]
  return hit?.point.y
}

for (const id of modelTypes) test(id+' 거실 우물 단차, 조명 교체와 천장 설비 간격',()=>{
  const dining=diningTypes.includes(id)
  const options={lightLiving:dining?'livingKitchen':'living',air:'3-0',ventilation:true,downlight:true}
  const base=getPlan(id,true,false)
  const compact=getPlan(id,false,true,[],options)
  const paid=getPlan(id,true,true,[],options)
  const living=base.installation.ceiling.find(isTray)
  assert.equal(living.kind,'tray')
  assert.ok(compact.installation.ceiling.find(isTray).d<living.d)
  assert.deepEqual(paid.installation.ceiling.find(isTray),{...living,kind:'cove'})
  assert.deepEqual(base.floorAreas,paid.floorAreas)
  if (dining) {
    const single=getPlan(id,true,false,[],{lightLiving:'living'})
    assert.deepEqual(single.installation.ceiling.filter(isTray).map(t=>t.room),['거실'])
  }
  for (const plan of [base,compact,paid]) {
    const ceilingHeight=ceilingHeightFor(plan), trayHeight=trayHeightFor(plan)
    assert.equal(ceilingHeight,id.endsWith('-P')?2700:2400)
    assert.equal(trayHeight,ceilingHeight+100)
    const {ceiling,air}=plan.installation
    const trays=ceiling.filter(isTray)
    const table=plan===paid && dining
    assert.deepEqual(trays.map(t=>t.room),table?['거실','주방']:['거실'])
    const surface=ceiling.filter(c=>c.kind==='surface')
    assert.equal(surface.length,table?(id==='171-P'?5:3):0)
    assert.ok(surface.every(s=>inside(s,trays[1])))
    const model=buildModel(plan)
    try {
      model.show({inside:true,layout:{shown:preset('empty')}})
      model.root.updateMatrixWorld(true)
      const uniforms=model.root.getObjectByName('shell/roof').material.uniforms
      assert.equal(uniforms.coveLight.value,plan===paid)
      if (plan===paid) {
        const strips=uniforms.boxStrip.value.filter(v=>v.z || v.w)
        const cassette=air.find(a=>a.space==='거실')
        assert.equal(cassette.x,living.x)
        assert.ok(cassette.z-cassette.d/2>living.z+living.d/2)
        assert.ok(strips.some(v=>v.x<living.x*.001 && v.z>living.x*.001 &&
          v.y===v.w && v.y>(cassette.z+cassette.d/2)*.001),'창가 커튼박스')
        assert.ok(strips.some(v=>v.x===v.z && v.x<(living.x-living.w/2)*.001))
        assert.ok(strips.some(v=>v.x===v.z && v.x>(living.x+living.w/2)*.001))
        if (id==='84B') assert.ok(strips.some(v=>v.x===v.z && Math.round((v.w-v.y)*1000)===1800),'측창')
      }
      const origin=planViews(plan,model.obstacles)['거실']
      for (const [i,t] of trays.entries()) {
        const {x,z,w,d}=t
        const pose=trayView(plan,t,model.obstacles,origin)
        assert.ok(clearAt(pose[0],pose[1],model.obstacles))
        assert.equal(pose[5],trayHeight)
        assert.ok(w>1500 && d>1000)
        for (const dx of [-w/2,w/2]) for (const dz of [-d/2,d/2])
          assert.equal(roomAt(plan,x+dx,z+dz),t.room)
        for (const fixture of [...air,...ceiling.filter(c=>['diffuser','spot'].includes(c.kind))])
          assert.ok(Math.abs(x-fixture.x)>(w+fixture.w)/2 || Math.abs(z-fixture.z)>(d+fixture.d)/2)
        assert.deepEqual(uniforms.recess.value[i].toArray(),[x,z,w/2,d/2].map(n=>n*.001))
        assert.equal(heightAt(model,plan,x+w*.32,z+d*.32),trayHeight)
        assert.equal(heightAt(model,plan,x+w/2+85,z),ceilingHeight)
        if (t.room==='거실') {
          const panelHeight=t.kind==='tray'?trayHeight-42:trayHeight
          if (pairedTypes.includes(id)) {
            // Both panels cross the middle, but only one reaches each end.
            assert.equal(heightAt(model,plan,x,z),trayHeight)
            for (const side of [-1,1]) {
              const cx=x+side*270
              assert.equal(heightAt(model,plan,cx,z),panelHeight)
              assert.equal(heightAt(model,plan,cx,z-side*320),panelHeight)
              assert.equal(heightAt(model,plan,cx,z+side*320),trayHeight)
            }
          } else assert.equal(heightAt(model,plan,x,z),panelHeight)
        }
      }
      for (const s of surface) assert.equal(heightAt(model,plan,s.x,s.z),trayHeight-104)
      model.show({inside:false})
      assert.ok(!model.root.children.some(m=>m.visible && m.name.endsWith('/roof')))
    } finally { model.dispose() }
  }
})

test('84A 가구 표시 방식과 관계없이 기본등과 우물천장을 유지한다',()=>{
  const plan=getPlan('84A',true,false)
  const trayHeight=trayHeightFor(plan)
  const {x,z}=plan.installation.ceiling.find(isTray)
  const model=buildModel(plan)
  try {
    for (const [mode] of presets) {
      model.show({inside:true,layout:{shown:preset(mode,plan.key)}})
      model.root.updateMatrixWorld(true)
      assert.equal(model.root.getObjectByName('shell/roof').material.uniforms.coveLight.value,false)
      for (const side of [-1,1])
        assert.equal(heightAt(model,plan,x+side*270,z-side*150),trayHeight-42)
      assert.equal(heightAt(model,plan,x,z+800),trayHeight)
    }
  } finally { model.dispose() }
})
