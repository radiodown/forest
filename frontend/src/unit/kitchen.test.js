import assert from 'node:assert/strict'
import test from 'node:test'
import { Raycaster, Vector3 } from 'three'
import { getPlan } from '../plan/catalog.js'
import { ceilingHeightFor } from '../plan/ceilingLayout.js'
import { spans } from '../plan/checkRegions.js'
import { wallBlocks } from '../plan/wallBlocks.js'
import towerWalls from '../plan/walls/84B.json' with { type:'json' }
import { buildModel } from './model.js'
import { clearAt, move, roomAt, upperCabinetView, viewObstacles } from './movement.js'
import { finish } from './materials.js'
import { preset } from './options.js'
import { openingProfile } from './structure.js'
import { modelTypes } from './types.js'

const litRuns={'63':4,'74':2,'84A':5,'84B':3,'84C':1,'99':4,'113':1,
  '152-P':2,'171-P':3,'192-P':2,'197-P':2}

for (const id of modelTypes) test(id+' 주방특화 상부장 위 열린 공간과 간접등, 실내 시점과 표시 전환',()=>{
  const plan=getPlan(id,true,true,[],{kitchen:true})
  const ceiling=ceilingHeightFor(plan)
  const top=ceiling-(id.endsWith('-P')?300:150)
  const model=buildModel(plan)
  try {
    const layout={shown:preset('empty')}
    model.show({inside:true,layout})
    model.root.updateMatrixWorld(true)
    const upper=model.root.getObjectByName('overhead/upper')
    const {cabinetTop,kitchenStrip,stripCount,coveLight}=upper.material.uniforms
    assert.ok(upper.visible && !coveLight.value)
    assert.equal(cabinetTop.value*1000,top)
    assert.equal(stripCount.value,litRuns[id])
    const strips=kitchenStrip.value.slice(0,stripCount.value)
    const [,hobX,hobZ,angle]=plan.fittings.find(f=>f.item[0]==='hob').item
    const [x,z]=upperCabinetView(plan)
    assert.ok(clearAt(x,z,viewObstacles(model)))
    assert.match(roomAt(plan,x,z),/주방/)
    const {position,surface}=upper.geometry.attributes
    for (const range of upper.userData.ranges) {
      if (!['upper','upperDoor'].includes(range.slot)) continue
      for (let i=range.start;i<range.end;i++) assert.ok(position.getY(i)<=top)
    }
    for (const strip of strips) {
      const [a,b,c,d]=strip.toArray().map(v=>v*1000)
      const vertical=a===c
      const [start,end,axis]=vertical?[b,d,a]:[a,c,b]
      assert.ok(end>start)
      if (vertical===!!angle && Math.abs(axis-(vertical?hobX:hobZ))<600) {
        const center=vertical?hobZ:hobX
        assert.ok(end<=center-380 || start>=center+380,'후드 영역에는 간접등이 없음')
      }
      for (const o of plan.geometry.openings) {
        if (o.vertical!==vertical || Math.abs(o.axis-axis)>600) continue
        assert.ok(end<=o.start || start>=o.end,'창·문 앞의 빈 구간')
      }
      // Probe the physical tape from the ceiling, in mirrored world space.
      // A filler or a lamp buried inside the cabinet would be hit first.
      const origin=new Vector3(plan.width-(a+c)/2,ceiling-1,(b+d)/2)
      const hit=new Raycaster(origin,new Vector3(0,-1,0)).intersectObject(upper)[0]
      assert.equal(surface.getX(hit.face.a),finish.light)
      assert.ok(hit.point.y<=top && hit.point.y>=top-12)
    }
    model.show({layout})
    assert.ok(!upper.visible && !stripCount.value)
    model.show({inside:true,layout:{...layout,powerOnly:true}})
    assert.ok(!upper.visible && !stripCount.value)
    model.show({cutaway:false,layout})
    assert.ok(upper.visible && stripCount.value===strips.length)
  } finally { model.dispose() }
  const plain=getPlan(id,true,false)
  assert.equal(upperCabinetView(plain),undefined)
  assert.equal(upperCabinetView(getPlan(id,false,false,[],{kitchen:true})),undefined)
  const basic=buildModel(plain)
  try {
    basic.show({inside:true})
    const upper=basic.root.getObjectByName('overhead/upper')
    assert.equal(upper.material.uniforms.stripCount.value,0)
    assert.ok(upper.userData.occluders.some(([lo,hi])=>lo[1]===1470 && hi[1]===2380))
  } finally { basic.dispose() }
})

// Inspect actual glazing vertices as well as the schedule. A rotated side
// window must preserve the vertical dimension and the sill above the floor.
for (const [type,axis,start,basicAxis,basicStart] of [
  ['84A',100,7680,2090,7700],['84B',10550,8350,8750,8350],
]) {
  test(type+' 싱크대 앞 창의 폭·높이, 기준층 마감 바닥 기준 창턱, 비확장 발코니 출입창',()=>{
    const plan=getPlan(type,true,false)
    const opening=plan.geometry.openings.find(o=>o.axis===axis && o.start===start)
    assert.deepEqual([opening.end-start,opening.height],[1200,1250])
    assert.deepEqual(openingProfile(opening),[1110,2360])
    const model=buildModel(plan)
    try {
      model.show({inside:true})
      const along=[],heights=[]
      for (const level of ['base','upper']) {
        const {position,surface}=model.root.getObjectByName('shell/'+level).geometry.attributes
        for (let i=0;i<position.count;i++) {
          if (surface.getX(i)!==finish.frosted) continue
          const x=position.getX(i),z=position.getZ(i)
          const [u,v]=opening.vertical?[z,x]:[x,z]
          if (Math.abs(v-axis)>12 || u<start || u>opening.end) continue
          along.push(u)
          heights.push(position.getY(i))
        }
      }
      assert.deepEqual([Math.min(...along),Math.max(...along)],[start,start+1200])
      assert.deepEqual([Math.min(...heights),Math.max(...heights)],[1110,2360])
    } finally { model.dispose() }
    const basic=getPlan(type,false,false).geometry.openings.find(o=>o.axis===basicAxis && o.start===basicStart)
    assert.deepEqual([basic.end-basic.start,basic.height],[1200,2500])
    assert.deepEqual(openingProfile(basic,false),[0,2400])
  })
}

test('84A 확장 기본·주방특화 모두 팬트리 3 양개문을 주방 쪽으로 여닫고 닫힌 문은 통과할 수 없다',()=>{
  for (const mirrored of [false,true]) for (const kitchen of [false,true]) {
    const plan=getPlan('84A',true,mirrored,[],{kitchen})
    const opening=plan.geometry.openings.find(o=>o.axis===3330 && o.start===5280)
    assert.deepEqual([opening.kind,opening.paired,opening.side,opening.end],['door',true,1,6090])
    const model=buildModel(plan)
    try {
      model.show({inside:true,layout:{shown:preset('empty')}})
      const door=model.doors.find(d=>d.rooms.includes('팬트리 3'))
      assert.deepEqual(door.at,[5685,3330])
      assert.equal(door.open.userData.obstacles.length,2)
      assert.ok(door.open.userData.obstacles.every(([,z,,depth])=>z>opening.axis && z+depth<3860))
      const eye={x:5770,z:4190}
      assert.ok(model.toggleDoor(door,eye))
      assert.equal(door.closed.userData.obstacles.length,2)
      move(eye,0,-1500,model.obstacles,plan.frame.points)
      assert.equal(roomAt(plan,eye.x,eye.z),'주방')
      assert.ok(model.toggleDoor(door,eye))
      move(eye,0,-1200,model.obstacles,plan.frame.points)
      assert.equal(roomAt(plan,eye.x,eye.z),'팬트리 3')
      assert.equal(model.toggleDoor(door,{x:5685,z:3330}),false)
    } finally { model.dispose() }
  }
})

test('84A 확장 주방의 조리대와 상부장이 팬트리 3 문 옆까지 이어진다',()=>{
  for (const [mirrored,kitchen] of [[false,false],[true,true]]) {
    const plan=getPlan('84A',true,mirrored,[],{kitchen})
    const jamb=plan.geometry.solids.find(s=>s.vertical && s.axis===6160)
    const edge=jamb.box[0]+jamb.box[2]
    const runs=plan.fittings.filter(f=>f.item[0]==='counter')
      .flatMap(f=>spans(f.rings,3200)).sort(([a],[b])=>a-b)
    assert.equal(runs[0][0],edge)
    assert.equal(runs[0][1],runs[1][0])
    const model=buildModel(plan)
    try {
      model.show({inside:true,layout:{shown:preset('basic',plan.key)}})
      const lower=model.root.getObjectByName('kitchen/base').userData.obstacles
      const upper=model.root.getObjectByName('overhead/upper').userData.occluders
      assert.ok(lower.some(([x,z,w,d])=>x===edge && x+w>=6670 && z<=3200 && z+d>=3200))
      assert.ok(upper.some(([lo,hi])=>lo[0]===edge && hi[0]>=6670 && lo[2]<=3200 && hi[2]>=3200))
      // Walk past the open leaf of pantry 2 in the standard kitchen.
      const eye={x:5770,z:4190}
      move(eye,0,-1500,model.obstacles,plan.frame.points)
      assert.equal(roomAt(plan,eye.x,eye.z),'팬트리 3')
    } finally { model.dispose() }
  }
})

for (const kitchen of [false,true]) test('84B 확장 '+(kitchen?'주방특화':'기본')+' 상부장은 거실 쪽 상판을 따라 돌출하지 않는다',()=>{
  for (const [line,floor,mirrored] of [['216-4',3,false],['202-4',3,true],['215-4',2,false]]) {
    const band=towerWalls.stacks[line].findLast(([first])=>first<=floor)
    const blocks=wallBlocks(band[2].map(i=>towerWalls.paths[i]))
    const plan=getPlan('84B',true,mirrored,blocks,{kitchen})
    const [edge,back]=plan.geometry.solids.find(s=>s.id==='W8').box
    const [,hob]=plan.fittings.find(f=>f.item[0]==='hob').item
    const model=buildModel(plan)
    try {
      model.show({inside:true})
      const upper=model.root.getObjectByName('overhead/upper')
      const lower=model.root.getObjectByName('kitchen/base').userData.obstacles
      assert.equal(Math.min(...lower.map(([x])=>x)),kitchen?6740:7600)
      const pad=model.controls.find(c=>c.device.code==='IHN-1300D')
      const counterEnd=Math.max(...lower.map(([,z,,depth])=>z+depth))
      assert.ok(pad.face.vertical && pad.face.axis===edge && pad.face.side===-1,line)
      assert.ok(pad.u-pad.device.width/2>=counterEnd+100,line+' 월패드와 조리대 사이 간격')
      // Local coordinates are mirrored by the common root after assembly.
      const start=kitchen?hob+380:edge
      const {position}=upper.geometry.attributes
      let left=Infinity
      for (const range of upper.userData.ranges) {
        if (range.slot!=='upper' && range.slot!=='upperDoor') continue
        for (let i=range.start;i<range.end;i++) {
          const z=position.getZ(i)
          assert.ok(z<=back && (z<=8350 || z>=9550),line)
          left=Math.min(left,position.getX(i))
        }
      }
      assert.equal(left,start,line)
      const boxes=upper.userData.occluders
      assert.ok(boxes.some(([lo,hi])=>(lo[0]+hi[0])/2===hob && lo[1]===1550))
      const {kitchenStrip,stripCount}=upper.material.uniforms
      const strips=kitchenStrip.value.slice(0,stripCount.value)
      assert.equal(strips.length,kitchen?3:0)
      if (kitchen) assert.equal(Math.min(...strips.map(s=>s.x)),start/1000)
    } finally { model.dispose() }
  }
})

test('84B 비확장형은 일자 조리대 양 끝까지 상부장을 유지한다',()=>{
  const plan=getPlan('84B',false,false)
  const model=buildModel(plan)
  try {
    const upper=model.root.getObjectByName('overhead/upper').userData.occluders
    assert.equal(Math.min(...upper.map(([lo])=>lo[0])),5130)
    assert.equal(Math.max(...upper.map(([,hi])=>hi[0])),7930)
  } finally { model.dispose() }
})

test('냉장고장 양옆과 상부만 고정하고 기본 화면에서 설치 자리는 비운다',()=>{
  for (const [key,expanded,width] of [['84A',true,1970],['84A',false,1070],['84B',true,2030]]) {
    const plan=getPlan(key,expanded,true)
    const {bay}=plan.fittings.find(f=>f.bay)
    const [x,z,w,d]=bay.opening
    assert.equal(bay.vertical?d:w,width)
    const model=buildModel(plan)
    try {
      model.show()
      const base=model.root.getObjectByName('fridge/base')
      const top=model.root.getObjectByName('fridge/upper')
      assert.ok(base.visible && !top.visible)
      assert.deepEqual(base.userData.obstacles,bay.sides)
      const clear=()=>clearAt(x+w/2,z+d/2,model.obstacles)
      assert.ok(clear())
      model.show({inside:true})
      assert.ok(top.visible && clear())
      assert.ok(top.userData.occluders.some(([lo,hi])=>
        lo[1]>1800 && lo[0]<=x+w/2 && hi[0]>=x+w/2 && lo[2]<=z+d/2 && hi[2]>=z+d/2))
      model.show({inside:true,layout:{shown:preset('basic',key)}})
      assert.ok(clear())
      assert.equal(model.root.getObjectByName('appliances/base'),undefined)
    } finally { model.dispose() }
  }
  assert.ok(!getPlan('84B',false,false).fittings.some(f=>f.bay))
})

test('84A에서 세대 옵션으로 고른 빌트인 냉장고는 가구를 꺼도 유지한다',()=>{
  const plan=getPlan('84A',true,false,[],{fridge:'collection'})
  const model=buildModel(plan)
  try {
    model.show({inside:true,layout:{shown:preset('empty')}})
    assert.ok(model.root.getObjectByName('fridge/base').visible)
    const [x,z,w,d]=plan.fittings.find(f=>f.bay).bay.opening
    assert.ok(!clearAt(x+w/2,z+d/2,model.obstacles))
  } finally { model.dispose() }
})
