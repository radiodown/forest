import assert from 'node:assert/strict'
import test from 'node:test'
import { Raycaster, Vector3 } from 'three'
import { getPlan } from '../plan/catalog.js'
import { optionSections } from '../plan/optionsCatalog.js'
import { roomAt } from '../plan/pointInRoom.js'
import { cabinetRun, wallPanel } from '../plan/optionLayout.js'
import { buildModel } from './model.js'
import { finish } from './materials.js'
import { finishes } from './finishes.js'
import { clearAt, planViews } from './movement.js'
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

test('드레스룸특화 시 전 타입의 화장대와 거울이 남고 113은 세 배치 모두 좌식·입식이 가능하다',()=>{
  for (const id of modelTypes) {
    const base=select(id,{}).fittings.filter(f=>f.powderStyle)
    const modes=id==='113'?['multi','wrap','split']:[true]
    for (const dress of modes) {
      const p=select(id,{dress,dress4:true,powder:'standing'})
      const tables=p.fittings.filter(f=>f.powderStyle)
      assert.equal(tables.length,id==='152-P'?2:1,id)
      if (id==='113') {
        assert.equal(tables[0].powderStyle,'standing')
        assert.equal(select(id,{dress}).fittings.find(f=>f.powderStyle).powderStyle,'seated')
      } else {
        assert.deepEqual(tables.map(f=>f.item),base.map(f=>f.item),id)
        assert.ok(tables.every(f=>f.powderStyle==='integrated'),id)
      }
      const model=buildModel(p)
      try {
        model.show({inside:true,layout:{shown:preset('empty'),sizes:{}}})
        model.root.updateMatrixWorld(true)
        const views=planViews(p,model.obstacles)
        for (const {item,rings,option} of tables) {
          const name=item[5]
          assert.equal(option,name==='powder4'?'dress4':'dress',id)
          assert.ok(model.root.getObjectByName(name+'/base').visible,id)
          const {vertical,back,start,length,face}=cabinetRun(rings[0],item[6])
          const mid=start+length/2, center=(back+face)/2
          const room=vertical?roomAt(p,center,mid):roomAt(p,mid,center)
          assert.match(room,/^(드레스룸|파우더룸)/,id)
          // A shelf across the vanity or a hidden mirror fails the sight line.
          const [a,b,,,height=1490]=views[room]
          const eye=new Vector3(a,height,b)
          const target=vertical?new Vector3(back,height,mid):new Vector3(mid,height,back)
          const ray=new Raycaster(eye,target.sub(eye).normalize())
          const hit=ray.intersectObjects(model.root.children.filter(m=>m.visible))[0]
          assert.equal(hit?.object.name,name+'/upper',id)
          assert.equal(hit.object.geometry.attributes.surface.getX(hit.face.a),finish.mirror,id)
        }
      } finally { model.dispose() }
    }
  }
})

test('113 화장대 천연석·PET와 파우더형 유리 장식장, 두 출입구의 동선을 구분한다',()=>{
  for (const dress of [undefined,'multi','wrap','split']) {
    const p=select('113',{dress,powder:'standing',kitchen:true,worktop:'ceramic'})
    const f=finishes(p)
    const table=p.fittings.find(f=>f.powderStyle)
    const run=cabinetRun(table.rings[0],table.item[6])
    assert.equal(run.front,'left')
    assert.equal(f.vanityFront[3],'NCAC1-SR')
    assert.equal(f.vanityTop[3],'지정 천연석')
    assert.equal(f.natural[1],'stone')
    assert.equal(f.top[3],'ALASKA WHITE')
    const model=buildModel(p)
    try {
      model.show({inside:true,layout:{shown:preset('basic',p.key),sizes:{}}})
      const base=model.root.getObjectByName('powder/base')
      const materialAt=(origin,direction)=>{
        const ray=new Raycaster(new Vector3(...origin),new Vector3(...direction))
        const hit=ray.intersectObject(base)[0]
        const {surface,swatch}=base.geometry.attributes
        return [surface.getX(hit.face.a),swatch.getX(hit.face.a)]
      }
      const z=run.start+run.length*.4
      assert.deepEqual(materialAt([run.face+160,1150,z],[0,-1,0]),[finish.vanityStone,f.vanityTop[2]])
      assert.deepEqual(materialAt([run.face-180,710,z],[1,0,0]),[finish.smoothPET,f.vanityFront[2]])
      if (dress==='multi' || dress==='wrap') {
        for (let y=run.start+40;y<5550;y+=80) assert.ok(clearAt(15400,y,model.obstacles),dress)
      }
      if (dress==='split') {
        const c=p.fittings.find(f=>f.dressCase)
        const display=cabinetRun(c.rings[0],c.item[6])
        assert.equal(display.front,'down')
        assert.ok(display.start+display.length<run.face)
        assert.deepEqual(materialAt([display.start+250,980,display.face-80],[0,-1,0]),[finish.sheet,f.shelf[2]])
      }
    } finally { model.dispose() }
  }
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
      assert.equal(m.root.getObjectByName('powder4/upper').visible,!!opts.dress4)
      assert.equal(m.root.getObjectByName('powder/upper').visible,!!opts.dress)
    } finally { m.dispose() }
  }
})
