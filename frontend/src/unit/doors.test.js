import assert from 'node:assert/strict'
import test from 'node:test'
import { getPlan } from '../plan/catalog.js'
import { doorClosed, openingSides } from '../plan/doors.js'
import { furnishedOpening } from '../plan/paidOptions.js'
import { openingCenter } from '../plan/wallGeometry.js'
import { buildModel } from './model.js'
import { clearAt, nearbyDoor, planViews, viewObstacles } from './movement.js'

const types=['63','74','84A','84B','84C','99','113','152-P','171-P','192-P','197-P']

function initialModel(plan) {
  const model=buildModel(plan)
  for (const door of model.doors) door.isOpen=!doorClosed(door.rooms,door.at.join())
  model.show({inside:true})
  return model
}

test('팬트리, 실외기실과 주방 쪽 다용도실·발코니 문만 닫힌 상태로 시작한다',()=>{
  for (const [id,expanded,expected] of [
    ['84B',true,['다용도실/주방','복도/팬트리 2','실외기실/침실 1 발코니','팬트리 1/현관']],
    ['84A',true,['다용도실/주방','발코니/실외기실','주방/팬트리 2','주방/팬트리 3']],
    ['84C',false,['발코니 1/실외기실','발코니 2/주방']],
    ['99',true,['다용도실/주방','발코니/실외기실']],
  ]) {
    const model=initialModel(getPlan(id,expanded,false))
    try {
      const names=open=>model.doors.filter(d=>d.isOpen===open).map(d=>[...d.rooms].sort().join('/'))
      for (const name of expected) assert.ok(names(false).includes(name),id+' '+name)
      assert.ok(names(false).every(name=>/팬트리|실외기실|다용도실|발코니/.test(name)))
      assert.ok(names(true).some(name=>name.includes('침실')) && names(true).some(name=>name.includes('욕실')))
      assert.ok(names(true).every(name=>!/팬트리|실외기실|다용도실/.test(name)))
    } finally { model.dispose() }
  }
})

test('문을 누르면 기본 상태에서 바뀌고 다시 누르면 돌아온다',()=>{
  const id='1,2'
  assert.equal(doorClosed(['현관','팬트리 1'],id),true)
  assert.equal(doorClosed(['현관','팬트리 1'],id,new Set([id])),false)
  assert.equal(doorClosed(['복도','침실 2'],id),false)
  assert.equal(doorClosed(['복도','침실 2'],id,new Set([id])),true)
})

for (const id of types) test(id+' 2D와 3D의 문 상태가 같고 공간별 시점이 문과 겹치지 않는다',()=>{
  for (const expanded of [true,false]) for (const options of [{},{entry:true,kitchen:true,dress:id==='113'?'multi':true}]) {
    const plan=getPlan(id,expanded,true,[],options)
    const model=initialModel(plan)
    try {
      const drawn=new Map(plan.geometry.openings.map(o=>furnishedOpening(plan,o))
        .map(o=>[openingCenter(o).join(),openingSides(plan,o).map(s=>s.room)]))
      for (const door of model.doors) {
        const at=door.at.join()
        assert.equal(doorClosed(drawn.get(at),at),!door.isOpen,at)
      }
      const poses=planViews(plan,viewObstacles(model))
      const initial=model.doors.filter(d=>!d.isOpen)
      for (const open of [false,true]) {
        for (const door of initial) door.isOpen=open
        model.show({inside:true,cutaway:open})
        for (const [room,[x,z]] of Object.entries(poses))
          assert.ok(clearAt(x,z,model.obstacles),[id,expanded,room,open].join(' '))
      }
    } finally { model.dispose() }
  }
})

test('문 밖에서 보는 팬트리 시점에서 그 팬트리의 문을 바로 연다',()=>{
  for (const [id,expanded,room] of [['84A',true,'팬트리 2'],['84A',false,'팬트리 2'],
    ['84B',true,'팬트리 1'],['84B',true,'팬트리 2'],['84B',false,'팬트리 1']]) {
    const plan=getPlan(id,expanded,false)
    const model=initialModel(plan)
    try {
      const [x,z,tx,tz]=planViews(plan,viewObstacles(model))[room]
      const eye={x,z,yaw:Math.atan2(tx-x,z-tz)}
      const door=nearbyDoor(model.doors,eye,room)
      assert.ok(door.rooms.includes(room) && !door.isOpen,id+' '+room)
      assert.ok(model.toggleDoor(door,eye) && clearAt(x,z,model.obstacles))
    } finally { model.dispose() }
  }
})
