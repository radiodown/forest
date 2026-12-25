import assert from 'node:assert/strict'
import test from 'node:test'
import { Raycaster, Vector3 } from 'three'
import { getPlan } from '../plan/catalog.js'
import { ceilingHeightFor } from '../plan/ceilingLayout.js'
import { doorClosed, openingSides, screenLeaves } from '../plan/doors.js'
import { buildModel } from './model.js'
import { clearAt, nearbyDoor, screenViews, viewObstacles } from './movement.js'
import { modelTypes } from './types.js'

const screens=plan=>plan.geometry.openings.filter(o=>o.kind==='screen')
const options=id=>({entry:true,bedroom:'storage',dress:id==='113'?'multi':true,dress4:true})

test('타입과 특화 조합별로 중문·칸막이·세로살 문 위치와 문짝 수를 구분한다',()=>{
  for (const id of modelTypes) {
    const plan=getPlan(id,true,false,[],options(id))
    const compact=['63','74'].includes(id)
    const dual=['192-P','197-P'].includes(id)
    const entries=screens(plan).filter(o=>o.style==='entry')
    assert.deepEqual(entries.map(o=>o.panels),dual?[1,1]:[compact?3:1],id)
    const partitions=screens(plan).filter(o=>o.style==='divider')
    assert.equal(partitions.length,compact || id.startsWith('84')?1:0,id)
    for (const o of partitions) {
      assert.equal(o.panels,2)
      assert.deepEqual(openingSides(plan,o).map(s=>s.room),
        compact?['침실 2','스터디룸']:['복도','멀티룸'],id)
    }
    const slatted=screens(plan).filter(o=>o.style==='dress')
    assert.deepEqual(slatted.map(o=>o.panels),id==='152-P'?[1,1]:[1],id)
    assert.equal(screens(getPlan(id,true,false,[],{bedroom:'closet'})).length,0,id)
    assert.equal(screens(getPlan(id,false,false,[],options(id))).length,0,id)
  }
  for (const dress of ['multi','wrap','split']) {
    const p=getPlan('113',true,true,[],{dress})
    assert.deepEqual(screens(p).map(o=>openingSides(p,o).map(s=>s.room)),
      dress==='split'?[]:[['파우더룸','침실 1']])
  }
})

function overlap([x,z,w,d],[a,b,c,e]) {
  return x<a+c && a<x+w && z<b+e && b<z+d
}

test('전 타입에서 문을 열어도 유리가 남고 레일·통행·클릭 위치가 일치한다',()=>{
  for (const id of modelTypes) {
    const plan=getPlan(id,true,true,[],{...options(id),kitchen:true,hall:true})
    const model=buildModel(plan)
    try {
      for (const d of model.doors) d.isOpen=!doorClosed(d.rooms,d.at.join())
      model.show({inside:true})
      model.root.updateMatrixWorld(true)
      const views=screenViews(plan,model.doors,viewObstacles(model))
      assert.equal(Object.keys(views).length,screens(plan).length,id)
      for (const [name,[x,z,tx,tz,y]] of Object.entries(views)) {
        const label=id+' '+name
        const eye={x,z,yaw:Math.atan2(tx-x,z-tz)}
        const door=nearbyDoor(model.doors,eye,name)
        const o=door.screen
        const leaves=screenLeaves(o)
        const [first]=leaves
        const width=o.end-o.start
        assert.ok(clearAt(x,z,model.obstacles),label)
        if (o.panels===1) {
          assert.ok(Math.abs(first.closed-first.open)>width*.9,label)
          assert.ok((first.axis-o.axis)*o.side>o.depth/2,label)
          for (const {u,face:f,width:w,device} of [...model.sockets,...model.controls]) {
            if (f.vertical!==o.vertical || f.side!==o.side || Math.abs(f.axis-first.axis)>100) continue
            const half=(w??device.width)/2
            assert.ok(u+half<=first.open || u-half>=first.open+first.span,label)
          }
        } else {
          assert.equal(new Set(leaves.map(l=>l.open)).size,1,label)
          assert.equal(new Set(leaves.map(l=>l.axis)).size,leaves.length,label)
          assert.ok(width-first.span>850,label)
        }
        for (const state of ['open','closed']) {
          const glass=door[state+'Glass']
          const panes=glass.userData.panes
          assert.ok(glass.visible,label)
          assert.equal(panes.length,o.panels,label)
          const [box]=door[state].userData.obstacles
          assert.deepEqual(door[state+'Low'].userData.obstacles,[box],label)
          for (const mesh of model.root.children) {
            if (!mesh.visible || mesh===door[state]) continue
            assert.ok(!mesh.userData.obstacles.some(b=>overlap(b,box)),label+' '+mesh.name)
          }
          for (const [i,{box:[a,b,c,w,h,d]}] of panes.entries()) {
            assert.ok(h>ceilingHeightFor(plan)-150,label)
            const u=o.vertical?c+d/2:a+w/2
            assert.equal(u,leaves[i][state]+leaves[i].span/2,label)
            assert.equal(o.vertical?a+w/2:c+d/2,leaves[i].axis,label)
            assert.ok(overlap(box,[a,c,w,d]),label)
            const from=new Vector3(plan.width-x,y,z)
            const target=new Vector3(plan.width-a-w/2,b+h/2,c+d/2)
            const ray=new Raycaster(from,target.sub(from).normalize())
            assert.ok(model.pickDoor(ray)===door,label+' '+state)
          }
          assert.ok(model.toggleDoor(door,eye),label)
          assert.ok(!glass.visible,label)
        }
      }
    } finally { model.dispose() }
  }
})
