import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { getPlan } from '../plan/catalog.js'
import { sashDividers, windowProfile } from '../plan/windowLayout.js'
import { modelTypes } from './types.js'
import { buildModel } from './model.js'
import { clearAt, handleViews, nearbySash, roomAt } from './movement.js'
import { finish } from './materials.js'

test('11개 타입에서 이중창의 내외 핸들과 분합창 손잡이를 구분하고 고정창과 그릴에는 달지 않는다',()=>{
  for (const id of modelTypes) {
    const plan=getPlan(id,true,false)
    const model=buildModel(plan)
    try {
      const {windows}=model
      assert.deepEqual(windows.map(b=>b.opening),plan.geometry.openings.filter(o=>
        o.kind==='glass' && sashDividers(o).length),id)
      for (const {opening,side,room,inner,outer,positions,sashes,y} of windows) {
        const {start,end,axis,vertical,depth}=opening
        const [sill,head]=windowProfile(opening,plan)
        assert.ok(y>sill+150 && y<head-150,id)
        const u=(start+end)/2,n=axis+side*(depth/2+4)
        assert.equal(roomAt(plan,...(vertical?[n,u]:[u,n])),room,id)
        if (!opening.exterior) {
          assert.equal(inner,'pull')
          assert.equal(positions.length,1)
          assert.ok(!room.includes('발코니'))
        } else if (room==='거실') assert.deepEqual([inner,outer],['HL','HM'],id)
        else if (/^침실 \d$/.test(room)) assert.deepEqual([inner,outer],['HM','frame'],id)
        else if (room.includes('발코니')) assert.equal(outer,undefined,id)
        assert.equal(sashes.length,outer?2:0,id)
        for (const sash of sashes) {
          assert.ok(Math.abs(sash.shift)>150)
          assert.ok(sash.u+sash.shift>start && sash.u+sash.shift<end)
          assert.ok(sash.frame.geometry.attributes.uv1.array.every(Number.isFinite))
        }
      }
      model.show({inside:true})
      const views=handleViews(plan,windows,model.obstacles)
      for (const name of ['거실 창 손잡이','침실 2 창 손잡이']) {
        const [x,z,tx,tz]=views[name]
        assert.ok(clearAt(x,z,model.obstacles),id)
        const eye={x,z,yaw:Math.atan2(tx-x,z-tz)}
        const room=roomAt(plan,x,z)
        const sash=nearbySash(model.sashes,eye,room)
        assert.ok(sash && name.startsWith(sash.room),id)
        model.toggleSash(sash)
        assert.equal(nearbySash(model.sashes,eye,room),sash,id)
      }
    } finally { model.dispose() }
  }
})

// Cast perpendicular to the actual grips in world coordinates, including
// a rotated sash and both handednesses. A ray through the vacated strip
// must reach the fixed outer handle without selecting another panel.
for (const [id,room,vertical,mirror] of [
  ['84A','거실',false,false],['84B','침실 2',true,true],['63','주방',false,true],
]) test(id+' '+room+' 손잡이와 유리의 선택, 슬라이딩, 외창 고정과 보행 경계',()=>{
  const plan=getPlan(id,true,mirror)
  const model=buildModel(plan)
  try {
    model.show({inside:true})
    const bay=model.windows.find(w=>w.room===room && w.opening.vertical===vertical)
    const {opening,side,sashes,y}=bay
    const at=u=>{
      const n=opening.axis+side*310
      const [x,z]=vertical?[n,u]:[u,n]
      const ray=new Raycaster(new Vector3(mirror?plan.width-x:x,y,z),
        new Vector3(vertical?(mirror?side:-side):0,0,vertical?0:-side))
      model.root.updateMatrixWorld()
      return ray
    }
    const obstacles=model.obstacles.slice()
    for (const sash of sashes) {
      const {u,frame,glass,shift}=sash
      const shadows=structuredClone(frame.userData.occluders)
      assert.equal(model.pickPanel(at(u)),sash)
      assert.equal(model.pickDoor(at(u)),undefined)
      assert.equal(model.pickPanel(at(u+Math.sign(shift)*140)),sash)
      const hit=at(u).intersectObject(frame)[0]
      assert.equal(frame.geometry.attributes.surface.getX(hit.face.a),finish.satin)
      model.toggleSash(sash)
      assert.deepEqual(frame.position.toArray(),vertical?[0,0,shift]:[shift,0,0])
      assert.ok(frame.position.equals(glass.position))
      assert.notDeepEqual(frame.userData.occluders,shadows)
      assert.equal(model.pickPanel(at(u+shift)),sash)
      assert.equal(model.pickPanel(at(u)),undefined)
      const outer=model.root.getObjectByName('shell/upper')
      const lock=at(u).intersectObject(outer)[0]
      assert.equal(outer.geometry.attributes.surface.getX(lock.face.a),finish.satin)
      assert.ok(lock.distance>310-sash.face+26)
      assert.deepEqual(model.obstacles,obstacles)
      model.show()
      assert.equal(model.pickPanel(at(u+shift)),undefined)
      model.show({inside:true})
      assert.equal(model.pickPanel(at(u+shift)),sash)
      model.toggleSash(sash)
      assert.deepEqual(frame.userData.occluders,shadows)
      assert.equal(model.pickPanel(at(u)),sash)
    }
  } finally { model.dispose() }
})

test('KPS88은 지정된 면에만 실내 쪽 레버 하나를 달고 84B 분합창은 열린 통로 쪽에 하나만 둔다',()=>{
  for (const expanded of [true,false]) {
    const plan=getPlan('84B',expanded,true,[],{windows:'living'})
    const model=buildModel(plan)
    try {
      const upgrades=model.windows.filter(b=>b.inner==='KPS88')
      assert.equal(upgrades.length,expanded?2:0)
      for (const {opening,room,positions,side,sashes} of upgrades) {
        assert.equal(room,'거실')
        assert.equal(side,-1)
        assert.deepEqual(positions,[opening.vertical?opening.end-41:opening.start+41])
        assert.equal(sashes.length,0)
      }
      if (expanded) assert.ok(model.windows.some(w=>w.room==='침실 2' && w.inner==='HM'))
      const passage=model.windows.find(w=>w.room==='침실 1')
      assert.deepEqual(passage.positions,[2660])
      assert.equal(passage.inner,'pull')
      if (!expanded) assert.ok(model.windows.every(w=>w.positions.length===1 && !w.outer))
    } finally { model.dispose() }
  }
})
