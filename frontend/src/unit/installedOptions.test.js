import assert from 'node:assert/strict'
import test from 'node:test'
import { getPlan } from '../plan/catalog.js'
import { optionSections } from '../plan/optionsCatalog.js'
import { roomAt } from '../plan/pointInRoom.js'
import { wallPanel } from '../plan/optionLayout.js'
import { buildModel } from './model.js'
import { roomFaces } from './roomSurfaces.js'
import { modelTypes } from './types.js'
import { preset, shownForPlan } from './options.js'
import { bathroomSpec } from './bathroom.js'

const full={
  kitchen:true,fridge:'collectionTrio',dishwasher:'die6',cooktop:'white',tap:true,bowl:true,hood:true,
  ventilation:true,fan:true,bidet:true,closer:true,curtains:'full',windows:'full',air:'2-0',
  lightBedroom:true,lightBath:true,downlight:true,entryFinish:true,floor:'kencha',living:true,hall:true,
}
const select=(id,s)=>getPlan(id,true,false,[],s)
const lampCount=(plan,kind)=>plan.installation.ceiling.filter(a=>a.kind===kind).length

for (const id of modelTypes) {
  test(id+' 설치 품목, 가전 조합, 비확장 복원과 도면 위치',()=>{
    const groups=optionSections(id).flatMap(s=>s.groups)
    const options={...full,lightLiving:groups.find(f=>f.id==='lightLiving').choices.at(-1).id}
    const base=select(id,{kitchen:true})
    const plan=select(id,options)
    const a=plan.installation
    const baths=plan.rooms.filter(r=>r.room.startsWith('욕실')).length
    assert.ok(groups.every(f=>f.preview==='2D·3D'))
    assert.equal(lampCount(plan,'sensor'),baths)
    assert.equal(lampCount(plan,'fan'),baths)
    assert.equal(lampCount(plan,'cove'),options.lightLiving==='living'?1:2)
    assert.ok(a.ceiling.every(c=>roomAt(plan,c.x,c.z)===c.room))
    assert.ok(a.glazing.some(g=>g.upgrade && g.room==='거실'))
    assert.ok(a.glazing.some(g=>g.track && g.room==='침실 1'))
    assert.ok(a.glazing.filter(g=>g.upgrade).every(g=>g.opening.exterior))
    assert.ok(a.entries.every(o=>o.exterior && o.kind==='door'))
    const walls=roomFaces(plan).map(face=>wallPanel(plan,face))
    for (const part of ['entrySheet','hall','living']) assert.ok(walls.includes(part))
    assert.deepEqual(plan.floorAreas,base.floorAreas)
    const toilets=plan.fittings.filter(f=>f.item[0]==='wc')
    assert.equal(toilets.length,baths)
    assert.ok(toilets.every(f=>bathroomSpec(plan,f.item).integrated))
    assert.equal(a.dishwasher.width,600)
    assert.deepEqual(a.fridge.map(m=>m.name),['BC1L4AA','BC1F4AA','BC1K4AA'])
    for (const [fridge,count] of [['object',1],['objectPair',2],['collection',2],['collectionTrio',3]]) {
      const p=select(id,{fridge,dishwasher:'die5'})
      const {vertical,opening}=p.fittings.find(f=>f.bay).bay
      const parts=p.installation.fridge
      const axis=vertical?3:2
      assert.equal(parts.filter(m=>!m.storage).length,count)
      assert.ok(Math.abs(parts.reduce((s,m)=>s+m.rect[axis],0)-opening[axis])<1e-6)
      assert.equal(parts.some(m=>m.scaled),id==='63' && fridge==='collectionTrio' ||
        id==='152-P' && ['objectPair','collectionTrio'].includes(fridge))
      assert.equal(p.installation.dishwasher.width,600)
    }
    const empty=shownForPlan(plan,preset('empty'))
    assert.ok(empty.fridge && empty.kitchen && empty.bath && empty.air)
    assert.deepEqual(getPlan(id,false,false,[],options),getPlan(id,false,false,[]))
    assert.deepEqual(select(id,{}).installation,getPlan(id,true).installation)
  })
}

test('도면의 방 전환과 함께 변하는 전동커튼, 침실등과 아일랜드',()=>{
  const before=select('99',{curtains:'full',lightBedroom:true})
  const after=select('99',{curtains:'full',lightBedroom:true,kitchen:true})
  assert.equal(before.installation.glazing.length-after.installation.glazing.length,1)
  assert.equal(lampCount(before,'amber')-lampCount(after,'amber'),1)
  assert.equal(after.fittings.filter(f=>f.item[5]==='island').length,1)
  for (const dress of ['multi','wrap','split']) {
    const p=select('113',{...full,dress})
    assert.equal(lampCount(p,'amber'),dress==='multi'?4:3)
    assert.equal(p.fittings.some(f=>f.dressCase),dress==='split')
    assert.equal(p.installation.glazing.filter(g=>g.track).length,dress==='multi'?5:4)
  }
  const tower=select('84B',{curtains:'basic',windows:'living'})
  assert.equal(tower.installation.glazing.filter(g=>g.track).length,3)
  assert.equal(tower.installation.glazing.filter(g=>g.upgrade).length,2)
})

test('152-P 두 드레스룸 옵션은 독립적이고 가구를 모두 꺼도 설치 품목은 유지된다',()=>{
  for (const opts of [{dress4:true},{dress:true},{dress:true,dress4:true}]) {
    const p=select('152-P',opts)
    assert.equal(p.rooms.some(r=>r.room==='파우더룸'),!opts.dress)
    assert.equal(p.fittings.some(f=>f.item[5]==='dress3' && f.option==='dress4'),!!opts.dress4)
    const m=buildModel(p)
    try {
      m.show({inside:true,layout:{shown:preset('empty'),sizes:{}}})
      assert.equal(m.root.getObjectByName('dress3/base').visible,!!opts.dress4)
      assert.equal(m.root.getObjectByName('dress2/base').visible,!!opts.dress)
    } finally { m.dispose() }
  }
})
