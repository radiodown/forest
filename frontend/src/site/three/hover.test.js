import assert from 'node:assert/strict'
import test from 'node:test'
import { Raycaster, Vector3 } from 'three'
import { structure } from './basement.js'
import { details } from './details.js'
import { toPlan, toWorld } from './geometry.js'
import { facilityAt, hoverTargets, tintFacility } from './hover.js'
import { gardenArea } from './parks.js'

test('같은 재질을 공유하는 시설에서도 가장 앞의 시설만 강조하고 원래 색을 복원한다',()=>{
  const m = details()
  m.box(0,0,2,2,0,1,'white')
  m.facility('광장',()=>{
    m.box(2,0,8,2,0,1,'white')
    m.facility('승강기',()=>m.box(4,0,6,2,1,3,'gray'))
    m.box(8,0,10,2,0,1,'white')
  })
  m.box(10,0,12,2,0,1,'white')
  const meshes = hoverTargets(m.build())
  assert.equal(meshes.length,1)
  function pick(x) {
    const [u,v] = toWorld([x,1])
    const ray = new Raycaster(new Vector3(u,10,v),new Vector3(0,-1,0))
    return facilityAt(ray.intersectObjects(meshes,false)[0])
  }
  const plaza = pick(3), lift = pick(5)
  assert.equal(pick(1),undefined)
  assert.equal(plaza.name,'광장')
  assert.equal(pick(9),plaza)
  assert.equal(lift.name,'승강기')
  assert.equal(pick(11),undefined)
  const colors = meshes[0].geometry.attributes.color.array
  const before = colors.slice()
  const restore = tintFacility(plaza)
  for (const {start,end} of plaza.parts)
    assert.notDeepEqual(colors.slice(start*3,end*3),before.slice(start*3,end*3))
  const [{start,end}] = lift.parts
  assert.deepEqual(colors.slice(start*3,end*3),before.slice(start*3,end*3))
  restore()
  assert.deepEqual(colors,before)
})

test('놀이터 바닥, 운동시설과 잔디마당은 기구 사이에서도 해당 시설을 가리킨다',()=>{
  for (const [x,z,name] of [[305,538,'어린이놀이터 1'],[581,405,'유아놀이터'],
    [344,350,'주민운동시설 1'],[250,421,'아트필드'],[435,406,'시그니처필드'],
    [576,483,'커뮤니티필드'],[720,475,'네이처필드'],[849,425,'포레스트필드'],[100,100,undefined]]) {
    const [u,v] = toWorld([x,z])
    assert.equal(gardenArea(...toPlan({x:u,z:v})),name)
  }
})

test('세대창고 본체와 덮개는 한 칸씩만 강조하며 옆 칸과 벽은 제외한다',()=>{
  const object = structure({walls:'M100 100h500',stairs:'',columns:'',
    storage:'M100 200h200v200h-200ZM300 200h200v200h-200Z'},'B2')
  const pick = instanceId=>facilityAt({object,instanceId})
  assert.equal(pick(0),undefined)
  const locker = pick(1)
  assert.equal(locker.name,'세대창고')
  assert.equal(pick(2),locker)
  assert.notEqual(pick(3),locker)
  const colors = object.instanceColor.array
  const before = colors.slice()
  const restore = tintFacility(locker)
  assert.deepEqual(colors.slice(0,3),before.slice(0,3))
  assert.notDeepEqual(colors.slice(3,9),before.slice(3,9))
  assert.deepEqual(colors.slice(9),before.slice(9))
  restore()
  assert.deepEqual(colors,before)
})
