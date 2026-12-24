import assert from 'node:assert/strict'
import test from 'node:test'
import complex from '../../../backend/src/complex.json' with { type:'json' }
import { indoorUnits } from './airPositions.js'
import { getPlan } from './catalog.js'
import { airInstallation, normalizeOptions, optionSections, optionSource } from './optionsCatalog.js'

const groups=(id,selection)=>optionSections(id,selection).flatMap(section=>section.groups)
const price=(id,group,choice,selection)=>groups(id,selection).find(g=>g.id===group).choices
  .find(item=>item.id===choice).price

test('11개 타입의 옵션 카달로그 페이지와 시스템 에어컨 설치 수량·모델',()=>{
  const ids=complex.unitTypes.map(({id})=>id)
  assert.deepEqual(ids.map(id=>optionSource(id).page),[5,6,7,8,9,10,11,12,13,14,15])
  const counts=[4,4,5,5,5,6,6,6,8,7,7]
  for (const [index,id] of ids.entries()) {
    const selection={air:'2-0',unknown:true}
    const plan=getPlan(id,true,false,[],selection)
    assert.deepEqual(plan.selection,{air:'2-0'})
    assert.deepEqual(getPlan(id,false,false,[],selection).selection,{})
    assert.equal(indoorUnits(plan).length,counts[index],id)
    assert.ok(airInstallation(id,plan.selection).indoor.every(({model})=>model.endsWith('UP')),id)
    assert.equal(plan.rooms.length,getPlan(id,true,false).rooms.length,id)
    const expected=id==='192-P'||id==='197-P'?2:1
    assert.equal(getPlan(id,true,false,[],{entry:true}).geometry.openings.filter(o=>o.kind==='screen').length,expected,id)
  }
})

test('평면 조합별 판매가와 카달로그에 없는 조합',()=>{
  assert.equal(price('63','kitchen',true,{}),1690)
  assert.equal(price('74','hall',true,{bedroom:'storage',kitchen:true}),2950)
  assert.equal(price('74','hall',true,{kitchen:true,entry:true}),null)
  assert.equal(price('84A','worktop','stone',{kitchen:true}),1950)
  assert.equal(price('113','lightBedroom',true,{kitchen:true}),1810)
  assert.equal(price('113','curtains','full',{dress:'wrap'}),2430)
  assert.equal(price('152-P','dress4',true,{}),4920)
  assert.equal(price('192-P','hall',true,{entry:true}),19110)
  assert.equal(price('197-P','windows','full',{}),87730)
  assert.ok(!groups('197-P').some(({id})=>['tap','bowl','bedroom'].includes(id)))
})

test('배치에 맞게 에어컨 대수를 조정하고 무상 파우더장 선택 조건을 처리한다',()=>{
  const kitchen=normalizeOptions('99',true,{kitchen:true,air:'3-0'})
  assert.equal(kitchen.air,'3-1')
  assert.ok(!airInstallation('99',kitchen).indoor.some(({room})=>room==='알파룸'))
  const dress=normalizeOptions('113',true,{air:'2-0',dress:'split',powder:'standing',wardrobeMove:true})
  assert.equal(dress.air,'2-1')
  assert.equal(dress.powder,'standing')
  assert.equal(dress.wardrobeMove,true)
  assert.deepEqual(airInstallation('113',dress).indoor.map(({room})=>room),
    ['거실','주방','침실 1','침실 3','침실 4'])
  assert.deepEqual(normalizeOptions('84A',true,{dress:true,powder:'standing',wardrobeMove:true}),{dress:true})
  assert.deepEqual(normalizeOptions('152-P',true,{dress4:true,powder:'standing'}),{dress4:true})
})
