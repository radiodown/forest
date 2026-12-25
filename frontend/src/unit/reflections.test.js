import assert from 'node:assert/strict'
import test from 'node:test'
import { BufferGeometry, Float32BufferAttribute, Matrix4, PerspectiveCamera } from 'three'
import { getPlan } from '../plan/catalog.js'
import { buildModel } from './model.js'
import { roomAt } from './movement.js'
import { preset } from './options.js'
import { facingSide, inSight, reflectiveGroups, reflectivePanes, screenRect } from './reflections.js'
import { modelTypes } from './types.js'

function show(plan,model,shown=preset('basic',plan.key)) {
  model.show({layout:{shown,sizes:{}},inside:true})
  return reflectiveGroups(reflectivePanes(model.root.children))
}
const span=group=>[Math.min(...group.panes.map(p=>p.start)),Math.max(...group.panes.map(p=>p.end))]
const covers=(group,vertical,axis,u)=>{
  const [start,end]=span(group)
  return group.vertical===vertical && group.back-160<axis && axis<group.front+160 && start<u && u<end
}

for (const id of modelTypes) test(id+' 모든 창과 거울의 반사면',()=>{
  for (const expanded of [true,false]) {
    const plan=getPlan(id,expanded,!expanded)
    const model=buildModel(plan)
    try {
      const groups=show(plan,model)
      for (const {room,front,side,transposed,start,width} of plan.installation.vanities) {
        const mid=start+width/2
        const mirror=groups.find(g=>g.mirror && covers(g,!transposed,front,mid-9))
        assert.ok(mirror,room+' 거울')
        const [a,b]=span(mirror)
        assert.ok(b-a>width-10)
        const n=front+side*600
        const eye=transposed?{x:mid,z:n,y:1490}:{x:n,z:mid,y:1490}
        assert.equal(facingSide(mirror,eye),side)
        if (roomAt(plan,eye.x,eye.z)===room) assert.ok(inSight(mirror,side,eye,model.blocked),room+' 시야')
      }
      for (const o of plan.geometry.openings) if (o.kind==='glass')
        assert.ok(groups.some(g=>!g.mirror && covers(g,o.vertical,o.axis,o.start+(o.end-o.start)*.4)) ||
          groups.some(g=>!g.mirror && covers(g,o.vertical,o.axis,o.start+(o.end-o.start)*.6)),'창 '+o.axis+' '+o.start)
      const hidden=show(plan,model,{...preset('basic',plan.key),vanity:false})
      assert.ok(hidden.filter(g=>g.mirror).length<groups.filter(g=>g.mirror).length)
    } finally { model.dispose() }
  }
})

test('내창을 열면 반사면도 함께 움직이고, 벽 너머의 창은 제외한다',()=>{
  const plan=getPlan('84A',true,true)
  const model=buildModel(plan)
  try {
    const living=plan.rooms.find(r=>r.room==='거실')
    const eye={x:living.x,z:living.y,y:1490}
    const groups=show(plan,model)
    const seen=groups.filter(g=>facingSide(g,eye) && inSight(g,facingSide(g,eye),eye,model.blocked))
    assert.ok(seen.some(g=>covers(g,false,10180,living.x)))
    assert.ok(!seen.some(g=>covers(g,false,10180,1600)),'침실 3 창은 거실에서 보이지 않는다')
    assert.ok(!seen.some(g=>g.mirror))
    const sash=model.sashes.find(s=>s.room==='거실'), {revision}=model
    model.toggleSash(sash)
    assert.notEqual(model.revision,revision)
    const starts=list=>list.flatMap(g=>g.panes).filter(p=>p.kind==='clear').map(p=>Math.round(p.start))
    const [before,after]=[starts(groups),starts(reflectiveGroups(reflectivePanes(model.root.children)))]
    assert.equal(after.filter((u,i)=>u===before[i]+Math.round(sash.shift)).length,1)
  } finally { model.dispose() }
})

test('반사 화면은 유리가 차지하는 부분만 그리고 렌즈 뒤는 자른다',()=>{
  const camera=new PerspectiveCamera(90,1,28,35000)
  camera.updateMatrixWorld()
  const matrix=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  const quad=points=>new BufferGeometry().setAttribute('position',new Float32BufferAttribute(points.flat(),3))
  const rect=screenRect(quad([[0,0,-1000],[500,0,-1000],[500,500,-1000],[0,500,-1000]]),matrix)
  for (const [key,value] of Object.entries({left:0,bottom:0,right:.5,top:.5}))
    assert.ok(Math.abs(rect[key]-value)<1e-6)
  assert.equal(screenRect(quad([[0,0,1000],[500,0,1000],[500,500,1000],[0,500,1000]]),matrix),undefined)
  // Glass running past the viewer's shoulder reaches the edge of the view.
  const side=screenRect(quad([[200,-900,900],[200,-900,-2000],[200,900,-2000],[200,900,900]]),matrix)
  assert.ok(Math.abs(side.left-.1)<1e-6)
  assert.deepEqual([side.right,side.bottom,side.top],[1,-1,1])
})
