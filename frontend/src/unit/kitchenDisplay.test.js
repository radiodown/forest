import assert from 'node:assert/strict'
import test from 'node:test'
import { getPlan } from '../plan/catalog.js'
import { furnishedOpening } from '../plan/paidOptions.js'
import { buildModel } from './model.js'
import { clearAt, kitchenView, planViews } from './movement.js'
import { fixtureOptions, preset } from './options.js'

const selected={kitchen:true}
const styles={'74':'glass','84A':'open','84C':'open','99':null,'113':'flap',
  '152-P':'glass','171-P':'flap','192-P':'flap','197-P':'flap'}
const fronts=plan=>plan.geometry.openings.map(o=>furnishedOpening(plan,o)).filter(o=>o.pantry)
const decor=plan=>fixtureOptions(plan).some(f=>f.id==='displayDecor')

test('기본형과 주방특화로 팬트리가 바뀌지 않는 세대는 원래 수납을 유지한다',()=>{
  for (const id of [...Object.keys(styles),'63','84B']) {
    for (const plan of [getPlan(id,true),getPlan(id,false,false,[],selected),
      ...(['63','84B'].includes(id)?[getPlan(id,true,false,[],selected)]:[])]) {
      assert.equal(kitchenView(plan),undefined,id)
      assert.deepEqual(fronts(plan).map(o=>o.pantry.shelf),id==='84A' && plan.expanded?['pantry3']:[],id)
      assert.equal(decor(plan),false,id)
    }
  }
})

test('84A 주방특화 장식장과 키큰장의 앞면이 복도 벽 끝에 맞는다',()=>{
  const plan=getPlan('84A',true,false,[],selected)
  const {rings,display}=plan.fittings.find(f=>f.display)
  const wall=plan.geometry.solids.find(s=>!s.vertical && s.axis===5250 && s.start===4190)
  const edge=wall.box[0]+wall.box[2]
  assert.equal(Math.max(...rings[0].map(([x])=>x)),edge)
  assert.equal(display.front,edge)
  const [opening]=fronts(plan)
  assert.equal(opening.pantry.ends[0],edge)
  assert.ok(edge<=opening.start)
  const model=buildModel(plan)
  try {
    model.show({inside:true,layout:{shown:preset('basic',plan.key)}})
    for (const level of ['base','upper']) {
      const {geometry}=model.root.getObjectByName('tall/'+level)
      geometry.computeBoundingBox()
      assert.equal(geometry.boundingBox.max.x,edge)
    }
    assert.ok(!clearAt(5000,4250,model.obstacles))
    const [x,z]=kitchenView(plan).pose
    assert.ok(clearAt(x,z,model.obstacles))
  } finally { model.dispose() }
})

for (const [id,style] of Object.entries(styles)) {
  test(id+' 주방특화 장식장과 팬트리의 반전, 조명, 문과 실내 시점',()=>{
    const plan=getPlan(id,true,true,[],selected)
    const displays=plan.fittings.filter(f=>f.display).map(f=>f.display)
    assert.deepEqual(displays.map(d=>d.style),style?[style]:[])
    assert.deepEqual(displays,getPlan(id,true,false,[],selected).fittings.filter(f=>f.display).map(f=>f.display))
    if (style) assert.equal(displays[0].vertical,id!=='171-P')
    if (id==='84A'||id==='84C') assert.ok(!plan.rooms.some(r=>r.room==='팬트리 2'))
    if (id==='84C') assert.equal(plan.geometry.openings.filter(o=>furnishedOpening(plan,o).kind==='cabinet').length,1)
    if (id==='99') {
      const area=p=>p.rooms.find(r=>r.room==='팬트리 2').area
      assert.ok(area(plan)>area(getPlan(id,true)))
    }
    assert.ok(decor(plan))
    const model=buildModel(plan)
    try {
      const part=name=>model.root.getObjectByName(name)
      const show=(inside,mode)=>model.show({inside,layout:{shown:preset(mode,plan.key)}})
      show(true,'basic')
      const {name,pose:[x,z]}=kitchenView(plan)
      assert.equal(name,style?'주방 장식장':'팬트리 2')
      assert.ok(clearAt(x,z,model.obstacles))
      assert.ok(part('displayDecor/upper').visible)
      const light=part('displayDecor/upper').material.uniforms.displayOn
      assert.equal(light.value,!!style)
      if (style && style!=='open') assert.ok(part('tall/glass').visible)
      const views=planViews(plan,model.obstacles)
      for (const [room,[a,b]] of Object.entries(views)) {
        if (room.includes('팬트리')) assert.ok(clearAt(a,b,model.obstacles),room)
      }
      const openings=fronts(plan)
      assert.equal(openings.length,id==='152-P'?0:1)
      for (const {axis,start,end,vertical,paired} of openings) {
        assert.ok(paired)
        const mid=(start+end)/2
        const [x,z]=vertical?[axis,mid]:[mid,axis]
        const door=model.doors.find(d=>d.at[0]===x && d.at[1]===z)
        assert.ok(door.isOpen && clearAt(x,z,model.obstacles))
        assert.ok(!model.toggleDoor(door,{x,z}))
        assert.ok(model.toggleDoor(door,{x:-1000,z:-1000}))
        assert.ok(!clearAt(x,z,model.obstacles))
      }
      show(true,'empty')
      assert.ok(!part('displayDecor/upper').visible)
      assert.ok(part(style?'tall/base':'pantry2/base').visible)
      show(false,'basic')
      assert.ok(!light.value && !part('displayDecor/upper').visible)
    } finally { model.dispose() }
  })
}
