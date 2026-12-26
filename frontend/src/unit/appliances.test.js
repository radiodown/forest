import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { getPlan } from '../plan/catalog.js'
import { applianceView } from './applianceViews.js'
import { batch } from './geometry.js'
import { electricCooktop } from './installedKitchen.js'
import { airCassette } from './installedClimate.js'
import { finish } from './materials.js'
import { buildModel } from './model.js'
import { clearAt, roomAt, planViews, viewObstacles } from './movement.js'
import { modelTypes } from './types.js'

test('전기쿡탑 3종 모두 오븐이 남고, 하이브리드의 원형 화구는 정면 왼쪽 뒤에 있다',()=>{
  for (const id of ['84A','84B','63','113']) for (const mirrored of [false,true]) {
    for (const [cooktop,code] of [['hybrid','BEY3GSBIE'],['black','BEI3ASB4BIE'],['white','BEI3ANHLBIE']]) {
      const plan=getPlan(id,true,mirrored,[],{cooktop})
      const {hob,vertical,x,z,side,face}=plan.installation.cooking
      assert.equal(hob.model,code)
      const base=batch()
      electricCooktop(base,plan)
      const mesh=base.mesh()
      const forward=new Vector3(vertical?-side:0,0,vertical?0:-side)
      const right=forward.clone().cross(new Vector3(0,1,0)).multiplyScalar(mirrored?-1:1)
      const at=(u,v)=>new Vector3(x,1000,z).addScaledVector(right,u).addScaledVector(forward,v)
      const surface=(origin,direction)=>{
        const hit=new Raycaster(origin,direction).intersectObject(mesh)[0]
        return hit?.object.geometry.attributes.surface.getX(hit.face.a)
      }
      const down=new Vector3(0,-1,0)
      // Sample a diagonal point on the ring, away from either crosshair.
      const r=79/Math.sqrt(2)
      assert.equal(surface(at(-150+r,134+r),down),cooktop==='hybrid'?finish.plain:finish.applianceGlass)
      assert.equal(surface(at(150-r,134+r),down),finish.applianceGlass)
      assert.equal(surface(at(0,-190),down),cooktop==='white'?finish.plain:finish.applianceGlass)
      const door=vertical?new Vector3(face,470,z):new Vector3(x,470,face)
      assert.equal(surface(door.addScaledVector(forward,-200),forward),finish.deviceGlass)
      mesh.geometry.dispose()
    }
  }
})

test('식기세척기 두 모델이 같은 하부장 칸에 들어가며 DIE6PT에 열풍건조가 추가된다',()=>{
  for (const id of modelTypes) for (const kitchen of [false,true]) {
    const [a,b]=['die5','die6'].map(dishwasher=>
      getPlan(id,true,false,[],{kitchen,cooktop:'white',dishwasher}).installation.dishwasher)
    assert.deepEqual([a.model,b.model],['DIE5PT','DIE6PT'])
    assert.doesNotMatch(a.dry,/열풍/)
    assert.match(b.dry,/열풍/)
    assert.deepEqual(a.rect,b.rect)
    assert.deepEqual(a.rect.slice(2).sort((x,y)=>x-y),[573,600])
  }
})

test('휘센 실내기 크기는 모델군을 따르고 공기청정 표시와 고급형 날개는 독립적으로 바뀐다',()=>{
  const units=[0,1,2,3].map(grade=>getPlan('84A',true,false,[],{air:grade+'-0'}).installation.air)
  for (const [grade,list] of units.entries()) {
    const living=list.find(a=>a.room==='거실'), small=list.find(a=>a.room==='침실 2')
    assert.equal(living.model,grade<2?'RNQ0520C2WP':'RNQ0521C2UP')
    assert.equal(small.model,grade<2?'RNQ0160K2WP':'RNQ0161K2UP')
    assert.ok(living.w>small.w)
    for (const unit of list) {
      assert.equal(unit.purifier,grade%2===1)
      assert.equal(unit.premium,grade>=2)
    }
    const part=batch()
    airCassette(part,living,2400,false)
    const mesh=part.mesh()
    const depth=(u,v)=>new Raycaster(new Vector3(living.x+u,1900,living.z+v),new Vector3(0,1,0))
      .intersectObject(mesh)[0].distance
    assert.equal(depth(50,-103),grade>=2?458:465)
    assert.equal(depth(living.w/2-57,-83),grade%2?465:468)
    mesh.geometry.dispose()
  }
})

test('전 타입에서 각 실내기와 주방·욕실 가전 보기의 중심에 해당 설비가 보인다',()=>{
  for (const [i,id] of modelTypes.entries()) {
    const plan=getPlan(id,true,i%2===1,[],{kitchen:true,cooktop:'hybrid',dishwasher:'die6',
      hood:true,fridge:'objectPair',air:'3-0',fan:true,ventilation:true,bidet:true,curtains:'full',closer:true})
    const model=buildModel(plan)
    try {
      model.show({inside:true})
      model.root.updateMatrixWorld(true)
      const boxes=viewObstacles(model), rooms=planViews(plan,boxes)
      const visible=model.root.children.filter(m=>m.visible)
      const world=(x,y,z)=>new Vector3(plan.mirrored?plan.width-x:x,y,z)
      const check=(key,group,room)=>{
        const tag=[id,key,room].join(' ')
        const pose=applianceView(plan,boxes,key,room)
        assert.ok(pose,tag)
        const [x,z,u,v,y,h]=pose
        assert.ok(rooms[roomAt(plan,x,z)] && clearAt(x,z,boxes),tag)
        const eye=world(x,y,z)
        const hit=new Raycaster(eye,world(u,h,v).sub(eye).normalize()).intersectObjects(visible)[0]
        assert.equal(hit?.object.name.split('/')[0],group,tag)
      }
      for (const key of ['cooktop','oven','dishwasher']) check(key,'kitchen')
      if (plan.installation.cooking.hood) check('hood','overhead')
      for (const a of plan.installation.air) check('air','air',a.room)
      for (const fan of plan.installation.ceiling.filter(c=>c.kind==='fan'))
        assert.deepEqual([fan.w,fan.d].sort((a,b)=>a-b),[314,477])
      check('fan','shell')
      check('ventilation','shell')
      check('curtains','shell')
      check('closer','shell')
      check('bidet','bath')
    } finally { model.dispose() }
  }
})
