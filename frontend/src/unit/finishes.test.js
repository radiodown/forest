import assert from 'node:assert/strict'
import test from 'node:test'
import { getPlan } from '../plan/catalog.js'
import { finishes, tileSize } from './finishes.js'
import { kitchenTiles, roomFaces } from './roomSurfaces.js'
import { finish } from './materials.js'
import { buildModel } from './model.js'
import { preset } from './options.js'
import { modelTypes } from './types.js'
import { bathroomSpec } from './bathroom.js'

test('기본시공의 규격과 타입별 품번',()=>{
  assert.deepEqual(tileSize.entryTile,[600,600])
  assert.deepEqual(tileSize.bathTile,[300,300])
  assert.deepEqual(tileSize.balconyTile,[200,200])
  assert.deepEqual(tileSize.artWall,[1200,600])
  for (const [key,entry,top,wall,trim] of [
    ['63','IR BOLD WHITE','ST-012','BC6322-2','YQ2906-G3'],
    ['84B','IR VILLY WHITE','LV562','360-2','P1MK5T'],
    ['113','IR CROBA WHITE','LV562','4240-3','YQ4801-L8'],
  ]) {
    const f=finishes({key})
    assert.equal(f.room('현관').floor[3],entry)
    assert.equal(f.top[3],top)
    assert.equal(f.room('거실').wall[3],wall)
    assert.equal(f.trim[3],trim)
  }
  assert.equal(finishes({key:'99'}).room('알파룸').wall[3],'BC6327-2')
  assert.equal(finishes({key:'171'}).room('알파룸').wall[3],'10450-5')
  assert.equal(finishes({key:'171'}).room('침실 4').wall[3],'BC6327-2')
  assert.equal(finishes({key:'192'}).room('침실 4').wall[3],'10450-5')
  assert.equal(finishes({key:'84B'}).room('침실 1 발코니').wall[3],'YA541')
  assert.equal(finishes({key:'113'}).tall[3],'KAEA2-SR')
  assert.equal(finishes({key:'171'}).upper[3],'KAEA2-SR')
  assert.equal(finishes({key:'152'}).upper[3],'멜라민 상부장')
})

test('기본시공은 전시 가구·유상 옵션과 도면 표기를 분리한다',()=>{
  const basic=preset('basic','84A')
  for (const id of ['entry','overhead','kitchen','bath','closet','equipment']) assert.ok(basic[id],id)
  for (const id of ['washer','ceiling','air','appliances','sofa','bathDecor','partition'])
    assert.equal(basic[id],false,id)
  assert.ok(!preset('plan').closet && !preset('plan').equipment)
  assert.ok(!preset('basic','74').closet3 && preset('basic','99').closet3)
})

test('63 주방은 조리대 옆면까지 타일이 이어지고 창을 가리지 않는다',()=>{
  const plan=getPlan('63',true,false)
  const tiles=[]
  const upper={box:(...args)=>tiles.push(args)}
  kitchenTiles({upper,slice:{box(){}}},plan,roomFaces(plan),finishes(plan).splash,1050,()=>1050)
  const covers=(x,z,y)=>tiles.some(([a,b,c,w,d,h])=>
    x>=a && x<=a+w && z>=b && z<=b+d && y>=c && y<=c+h)
  assert.ok(covers(9150,660,1100) && covers(9150,1400,1100))
  assert.ok(covers(7770,210,970) && !covers(7770,210,1100))
})

// Verify the actual GPU buffers for both expansion states. An enabled
// surface needs the correct shader branch AND its own atlas coordinates.
for (const id of modelTypes) test(id+' 기본시공의 벽 양면과 실별 바닥, 주방 및 욕실 마감',()=>{
  for (const expanded of [true,false]) {
    const plan=getPlan(id,expanded,!expanded)
    const f=finishes(plan)
    const faces=roomFaces(plan)
    assert.ok(faces.some(face=>face.art && face.room==='거실'))
    assert.ok(faces.some(face=>face.threshold && face.room==='현관'))
    const model=buildModel(plan)
    const shown=preset('basic',plan.key)
    try {
      model.show({inside:true,layout:{shown,sizes:{}}})
      const has=(name,[,kind,index=-1,code])=>{
        const mesh=model.root.getObjectByName(name)
        assert.ok(mesh?.visible,name)
        const {surface,swatch}=mesh.geometry.attributes
        assert.equal(surface.count,swatch.count)
        assert.ok(surface.array.some((v,i)=>v===finish[kind] && swatch.array[i]===index),
          [id,expanded,name,kind,code].join(' '))
      }
      has('shell/base',f.wood)
      has('shell/base',f.natural)
      has('shell/upper',f.art)
      const ceiling=id==='84A'?'flat/roof':'shell/roof'
      has(ceiling,f.ceiling)
      has('kitchen/base',f.top)
      has('kitchen/base',f.lower)
      has('shell/upper',f.splash)
      has('overhead/upper',f.upper)
      if (plan.fittings.some(({item})=>item[5]==='tall')) has('tall/upper',f.tall)
      assert.ok(model.root.getObjectByName('equipment/upper').visible)
      assert.equal(!!model.root.getObjectByName('equipment/roof')?.visible,expanded || !id.endsWith('-P'))
      for (const {room} of plan.rooms) {
        const m=f.room(room)
        has('shell/base',m.floor)
        has('shell/upper',m.wall)
        has(m.ceiling===f.ceiling?ceiling:'shell/roof',m.ceiling)
        if (room.startsWith('욕실')) {
          const wide=['192','197'].includes(plan.key)?3:['113','152','171'].includes(plan.key)?2:1
          assert.equal(m.wall[1],room==='욕실 '+wide?'bathWide':'bathTall')
        }
      }
      const toilets=plan.fittings.filter(({item})=>item[0]==='wc')
      assert.equal(toilets.filter(({item})=>bathroomSpec(plan,item).bidet).length,
        ['192','197'].includes(plan.key)?2:1)
      model.show({layout:{shown:preset('empty'),sizes:{}}})
      has('shell/slice',f.art)
      has('shell/slice',f.splash)
      assert.ok(!model.root.getObjectByName('kitchen/base').visible)
      assert.ok(!model.root.getObjectByName('equipment/upper').visible)
    } finally { model.dispose() }
  }
})
