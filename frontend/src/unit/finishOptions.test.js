import assert from 'node:assert/strict'
import test from 'node:test'
import { Raycaster, Vector3 } from 'three'
import { getPlan } from '../plan/catalog.js'
import { finishes, tileSize } from './finishes.js'
import { sinkSpec } from './appliances.js'
import { bathroomSpec } from './bathroom.js'
import { finish } from './materials.js'
import { buildModel } from './model.js'
import { preset } from './options.js'
import { modelTypes } from './types.js'

const upgrades={floor:'wide',living:'ceramic',kitchen:'ceramic',doors:'special',hall:'sheet'}

function checkDevices(model,plan) {
  const mesh=model.root.getObjectByName('equipment/upper')
  const {surface,swatch,uv}=mesh.geometry.attributes
  assert.ok(swatch.array.every(index=>index===-1))
  assert.equal(uv,undefined)
  assert.equal(mesh.material.uniforms.controlCenter.value.length,model.controls.length)
  assert.ok(mesh.material.uniforms.controlsOn.value)
  const count=code=>model.controls.filter(c=>c.device.code===code).length
  assert.equal(count('IHN-1300D'),1)
  assert.equal(count('muPAD 10H'),1)
  assert.equal(count('ISS-501'),plan.rooms.filter(r=>r.room.endsWith('현관')).length)
  assert.equal(count('IEM-501D'),plan.rooms.filter(r=>/^침실 \d+$/.test(r.room)).length)

  // Probe the actual glass and dial in world space, including reflected homes.
  model.root.updateMatrixWorld(true)
  for (const {face:{vertical,axis,side},device,u,offset} of model.controls) {
    const n=axis+side*offset
    const wall=new Vector3(vertical?n:u,device.elevation,vertical?u:n).applyMatrix4(mesh.matrixWorld)
    const front=new Vector3(vertical?side:0,0,vertical?0:side).transformDirection(mesh.matrixWorld)
    const right=new Vector3(front.z,0,-front.x)
    function hit(x,y) {
      const from=wall.clone().addScaledVector(front,100).addScaledVector(right,x)
      from.y+=y
      return new Raycaster(from,front.clone().negate(),0,100).intersectObject(mesh,false)[0]
    }
    const screen=hit(0,device.chin/2)
    assert.equal(surface.getX(screen.face.a),finish.deviceGlass,device.code)
    if (!device.dial) continue
    const x=device.width*.34,y=(device.chin-device.height)/2
    assert.ok(hit(x,y).distance+4<hit(-x,y).distance,device.code+' 오른쪽 다이얼')
  }
}

test('마감재 리스트의 타입별 선택 품목과 세라믹 판 규격',()=>{
  for (const [keys,art,ceramic,wall,top,upper] of [
    [['63','74'],'BIANCO LASA','BIANCO LASA',[3000,1000],[3240,1620],'지정 프로스트 유리'],
    [['84A','84B','84C'],'MAXFINE LAVICA PEARL','LAMINAM CALCE BIANCO',[3240,1620],[3240,1620],'PN54001PUK'],
    [['99','113'],'UNIQUE TRAVERTINE MINIMAL WHITE','ALASKA WHITE',[3000,1500],[3200,1600],'지정 브론즈 유리'],
    [['152','171','192','197'],'UNIQUE TRAVERTINE MINIMAL WHITE','SLATE ALASKA',[3000,1200],[3200,1600],'CLEAR REFLECTIVE GLASS'],
  ]) for (const key of keys) {
    const plain=finishes({key})
    const f=finishes({key},upgrades)
    assert.equal(f.wood[1],'wideOak')
    assert.notEqual(f.wood[2],plain.wood[2])
    assert.equal(f.art[3],art)
    assert.equal(f.top[3],ceramic)
    assert.equal(f.splash[3],ceramic)
    assert.deepEqual(tileSize[f.splash[1]],wall)
    assert.deepEqual(tileSize[f.top[1]],top)
    assert.equal(f.upperDoor[3],key==='171'?'KAEA2-SR':upper)
    assert.equal(f.groups.some(g=>g.id==='doors'),key!=='171')
    assert.equal(f.lowerDoor[3],['99','113'].includes(key)?'PN2003PUK':plain.lower[3])
    const small=['63','74'].includes(key)
    const stone=finishes({key},{kitchen:'stone'})
    assert.equal(stone.top[3],small?'LV563':'LV562')
    assert.equal(stone.splash[3],stone.top[3])
    assert.equal(f.sofaWall[3],small?plain.trim[3]:art)
    assert.equal(finishes({key},{living:'ceramic'}).sofaWall[3],small?plain.sofaWall[3]:art)
    assert.equal(f.room('복도').wall[1],'wallPanel')
    for (const room of ['욕실 1','침실 1 발코니','현관'])
      assert.deepEqual(f.room(room).floor,plain.room(room).floor)
    for (const fixed of ['cabinet','window','pantry','trim','tall']) assert.deepEqual(f[fixed],plain[fixed])
  }
})

test('확장 도면의 주방·드레스룸 특화는 해당 타입의 견본과 연동',()=>{
  for (const [key,upper,shelf,panel] of [
    ['74','지정 프로스트 유리','A9YA3T','2470SCL'],
    ['84A','PN54001PUK','P1MK5T','A35-328'],
    ['99','지정 브론즈 유리','YQ1807-J3','SM1-TNG405'],
  ]) {
    const plan=getPlan(key,true,false,undefined,{kitchen:true,dress:true})
    const f=finishes(plan,{floor:'wide'})
    assert.equal(f.upperDoor[3],upper)
    assert.equal(f.shelf[3],shelf)
    assert.equal(f.backing[3],panel)
    assert.equal(f.groups.find(g=>g.id==='doors').installed,true)
    const model=buildModel(plan)
    try {
      model.show({inside:true,layout:{shown:preset('basic',key),sizes:{},finishes:{floor:'wide'}}})
      for (const [mesh,paint] of [['dress/base',f.shelf],['dress/upper',f.backing],['overhead/upper',f.upperDoor]]) {
        assert.ok(model.root.getObjectByName(mesh).geometry.attributes.swatch.array.includes(paint[2]),key+' '+mesh)
      }
    } finally { model.dispose() }
  }
})

test('도면의 싱크별 수전과 공용 욕조·샤워 공간의 설비 구분',()=>{
  const plan=getPlan('171-P',true,false)
  const sinks=plan.fittings.filter(f=>f.item[0]==='sink')
  assert.deepEqual(sinks.map(f=>sinkSpec(plan.key,f.item).bowl),['GD940','CANOVA 540'])
  assert.equal(sinkSpec('192',['sink']).bowl,'CANOVA 940')
  const bath=getPlan('84A',true,false)
  for (const [p,kind,expected] of [[plan,'bath',true],[bath,'bath',false],[bath,'shower',true]])
    assert.equal(bathroomSpec(p,p.fittings.find(f=>f.item[0]===kind).item).rain,expected)
})

for (const id of modelTypes) test(id+' 마감 전환·복원과 홈네트워크',()=>{
  for (const expanded of [true,false]) {
    const plan=getPlan(id,expanded,!expanded)
    const model=buildModel(plan)
    const layout={shown:preset('basic',plan.key),sizes:{}}
    try {
      model.show({layout,inside:true})
      checkDevices(model,plan)
      const door=model.doors[0]
      assert.ok(model.toggleDoor(door,{x:-1000,z:-1000}))
      const obstacles=structuredClone(model.obstacles)
      const shell=model.root.getObjectByName('shell/base').geometry
      for (const selection of [upgrades,{floor:'misty'},{floor:'kencha'},{kitchen:'stone'},undefined]) {
        const f=finishes(plan,selection)
        model.show({inside:true,layout:{...layout,finishes:selection}})
        // Include invisible cutaways in the check. A change of viewpoint
        // alone must never bring back the previous selection.
        const slots=new Set()
        for (const mesh of model.root.children) {
          const {surface,swatch}=mesh.geometry.attributes
          for (const {slot,start,end} of mesh.userData.ranges) {
            const [,kind,index]=f[slot]
            slots.add(slot)
            assert.ok(surface.array.subarray(start,end).every(v=>v===finish[kind]),slot)
            assert.ok(swatch.array.subarray(start,end).every(v=>v===index),slot)
          }
        }
        for (const key of ['wood','art','sofaWall','splash','top','upperDoor','lowerDoor','hallWall'])
          assert.ok(slots.has(key),key)
        assert.equal(model.root.getObjectByName('shell/base').geometry,shell)
        assert.deepEqual(model.obstacles,obstacles)
        assert.equal(door.isOpen,false)
      }
      model.show({layout,cutaway:true})
      assert.equal(model.root.getObjectByName('equipment/upper').material.uniforms.controlsOn.value,false)
    } finally { model.dispose() }
  }
})
