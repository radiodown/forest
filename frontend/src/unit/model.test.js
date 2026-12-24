import assert from 'node:assert/strict'
import test from 'node:test'
import { getPlan } from '../plan/catalog.js'
import { wallBlocks } from '../plan/wallBlocks.js'
import walls from '../plan/walls/84A.json' with { type:'json' }
import towerWalls from '../plan/walls/84B.json' with { type:'json' }
import { buildModel } from './model.js'
import { clearAt, insideRing, move, nearbyDoor, planViews, roomAt, roomViews, viewpoints } from './movement.js'
import { openingProfile } from './structure.js'
import { extras, fixtureGroup, fixtureOptions, fixtures, furniture, minSize, preset, toggleItems } from './options.js'

// Flood the walkable floor from the entry, using the currently visible layers.
function reachable(plan,boxes,poses=viewpoints(plan.expanded,plan.key)) {
  const step=60, width=Math.ceil(plan.width/step)+2
  const height=Math.ceil(plan.height/step)+2
  const cell=(x,z)=>Math.round(x/step)+1+(Math.round(z/step)+1)*width
  const seen=new Uint8Array(width*height)
  const [entryX,entryZ]=poses['현관']
  const queue=[cell(entryX,entryZ)]
  for (let i=0;i<queue.length;i++) {
    const k=queue[i]
    for (const j of [k+1,k-1,k+width,k-width]) {
      if (seen[j]) continue
      const x=(j%width-1)*step,z=(Math.floor(j/width)-1)*step
      seen[j]=1
      if (!insideRing(plan.frame.points,x,z)||!clearAt(x,z,boxes)) continue
      seen[j]=2
      queue.push(j)
    }
  }
  return (x,z)=>seen[cell(x,z)]===2
}

for (const id of ['63','74','84A','84B','84C','99','113']) {
  test(id+' 유상옵션의 실내 시점, 가구 표시와 슬라이딩 도어 통행',()=>{
    const variants=id==='113'?['multi','wrap','split']:id==='99'?[true]:['closet','storage']
    for (const choice of variants) {
      const options={entry:true,kitchen:true,bedroom:choice,dress:id==='113'?choice:true}
      const plan=getPlan(id,true,true,[],options)
      const model=buildModel(plan)
      try {
        model.show({inside:true})
        const poses=planViews(plan,model.obstacles)
        assert.deepEqual(Object.keys(poses).sort(),plan.rooms.map(r=>r.room).sort())
        for (const mode of id==='84A'?['empty','basic','showroom']:['empty','basic']) {
          model.show({inside:true,layout:{shown:preset(mode,id),sizes:{}}})
          const walk=reachable(plan,model.obstacles,poses)
          for (const [name,[x,z]] of Object.entries(poses)) {
            assert.ok(clearAt(x,z,model.obstacles) && walk(x,z),[id,choice,mode,name].join(' '))
          }
          for (const {option,item} of plan.fittings) {
            if (!option) continue
            const layer=fixtureGroup(item)
            assert.ok(model.root.getObjectByName(layer+'/base')?.visible,layer)
          }
        }
        const screens=model.doors.filter(door=>door.closedGlass)
        assert.ok(screens.length>0)
        const [x,z,tx,tz]=poses['현관']
        const facing=nearbyDoor(model.doors,{x,z,yaw:Math.atan2(tx-x,z-tz)},'현관')
        assert.ok(facing?.closedGlass && facing.rooms.includes('현관'),id+' 현관중문 조작')
        for (const door of screens) {
          // The last third holds the stacked panels. Test the center of
          // the remaining passage, including narrow dressing-room doors.
          const [l,t,w,d]=door.closed.userData.obstacles[0]
          const x=l+w*(w>d?1/3:1/2), z=t+d*(w>d?1/2:1/3)
          assert.ok(!door.closedGlass.visible)
          if (door.openGlass) assert.ok(door.openGlass.visible)
          assert.ok(clearAt(x,z,model.obstacles))
          assert.ok(!model.toggleDoor(door,{x,z}))
          assert.ok(model.toggleDoor(door,{x:-1000,z:-1000}))
          assert.ok(!clearAt(x,z,model.obstacles) && door.closedGlass.visible)
          assert.ok(model.toggleDoor(door,{x:-1000,z:-1000}))
        }
        for (const mesh of model.root.children) assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
      } finally { model.dispose() }
    }
  })
}

for (const expanded of [true,false]) {
  test('84A '+(expanded?'확장':'비확장')+' 세대의 시점, 동선, 여닫이문 및 반전',()=>{
    const band=walls.stacks['216-2'].findLast(([first])=>first<=3)
    const plan=getPlan('84A',expanded,true,wallBlocks(band[2].map(i=>walls.paths[i])))
    const model=buildModel(plan)
    try {
      const shown=preset('showroom')
      assert.equal(model.root.position.x,plan.width)
      assert.equal(model.root.scale.x,-1)
      assert.equal(model.doors.length,expanded?8:7)
      assert.deepEqual(Object.keys(viewpoints(expanded)).sort(),plan.rooms.map(r=>r.room).sort())
      for (const label of ['기본','최소','최대']) {
        const sizes=Object.fromEntries(furniture.map(({id,max})=>[id,label==='기본'?100:label==='최소'?minSize:max]))
        model.show({inside:true,layout:{shown,sizes}})
        const canReach=reachable(plan,model.obstacles)
        for (const [name,[x,z]] of Object.entries(viewpoints(expanded))) {
          const landing={'주방':'거실','팬트리 1':'현관','팬트리 2':expanded?'주방':'수납공간'}
          assert.equal(roomAt(plan,x,z),landing[name]??name)
          assert.ok(clearAt(x,z,model.obstacles),label+' '+name+' 시점과 가구 겹침')
          assert.ok(canReach(x,z),label+' '+name+' 이동 경로 없음')
        }
        assert.ok(canReach(3770,3910) && canReach(4920,4270),'팬트리 선반 앞 통로')
      }
      const door=model.doors.find(({at})=>at[0]===10455)
      assert.equal(model.toggleDoor(door,{x:10455,z:5900}),false)
      const eye={x:9900,z:5900}
      assert.ok(model.toggleDoor(door,eye))
      model.show({layout:{shown,sizes:{}}})
      assert.ok(door.closedLow.visible && !door.openLow.visible && !door.closed.visible)
      model.show({inside:true,layout:{shown,sizes:{}}})
      move(eye,1200,0,model.obstacles,plan.frame.points)
      assert.ok(eye.x<10455)
      assert.ok(model.toggleDoor(door,eye))
      move(eye,1200,0,model.obstacles,plan.frame.points)
      assert.ok(eye.x>10455)
      assert.equal(clearAt(6600,7210,model.obstacles),false)
      model.show({inside:true})
      assert.ok(clearAt(6600,7210,model.obstacles))
      for (const part of model.root.children) {
        const {position,normal,color,surface}=part.geometry.attributes
        assert.equal(position.count,color.count)
        assert.equal(position.count,normal.count)
        assert.equal(position.count,surface.count)
        assert.ok(position.array.every(Number.isFinite) && surface.array.every(Number.isFinite))
      }
    } finally { model.dispose() }
  })

  test('84A '+(expanded?'확장':'비확장')+' 도면 설비, 전시 연출, 빈집 분리',()=>{
    const plan=getPlan('84A',expanded,false)
    const model=buildModel(plan)
    const visible=()=>new Set(model.root.children.filter(m=>m.visible && m.name).map(m=>m.name.split('/')[0]))
    const keys=items=>items.filter(i=>!i.expanded || expanded).map(i=>i.id)
    try {
      model.show({inside:true})
      const fromPlan = new Set(plan.fittings.filter(f=>!f.optional).map(({item})=>fixtureGroup(item)))
      fromPlan.add('overhead')
      fromPlan.add('vanity')
      assert.deepEqual(fromPlan,new Set(keys(fixtureOptions(plan))))
      assert.deepEqual(visible(),new Set(['shell','flat',...fromPlan]))
      const fixed = model.obstacles.slice()
      for (const {rings} of plan.fittings.filter(f=>!f.optional)) for (const ring of rings??[]) {
        for (const [x,z] of ring) assert.ok(!clearAt(x,z,fixed))
      }
      assert.ok(clearAt(9960,3840,fixed))
      assert.ok(clearAt(3900,6800,fixed))
      if (expanded) assert.ok(clearAt(11610,1540,fixed))
      assert.ok(!clearAt(4460,4130,fixed))
      assert.ok(!clearAt(4900,3520,fixed))
      if (expanded) assert.ok(!clearAt(4400,2430,fixed))
      model.show({inside:true,layout:{shown:preset('basic',plan.key),sizes:{}}})
      assert.deepEqual(visible(),new Set(['shell','flat',...fromPlan,'closet','equipment']))
      assert.ok(!clearAt(3900,6800,model.obstacles))
      const walk=reachable(plan,model.obstacles)
      for (const [room,[x,z]] of Object.entries(viewpoints(expanded))) assert.ok(walk(x,z),room)
      model.show({inside:true,layout:{shown:preset('showroom'),sizes:{}}})
      assert.deepEqual(visible(),new Set(['shell',...fromPlan,...keys(furniture),...keys(extras)]))
      assert.equal(clearAt(9960,3840,model.obstacles),!expanded)
      assert.ok(!clearAt(3900,6800,model.obstacles))
      if (expanded) assert.ok(!clearAt(11610,1540,model.obstacles))
      model.show({inside:true,layout:{shown:preset('empty'),sizes:{}}})
      assert.deepEqual(visible(),new Set(['shell','flat']))
      assert.ok(clearAt(3900,6800,model.obstacles))
      model.show({inside:true})
      assert.deepEqual(model.obstacles,fixed)
    } finally { model.dispose() }
  })
}

test('타입별 확장 도면에 추가되는 수납장과 선반만 확장 시 표시한다',()=>{
  const additions={
    '63':['dress','powder','closet2'],
    '74':['dress','powder','closet2','closet3'],
    '84A':['pantry3'],
    '84B':['dress2','pantry2','fridge'],
    '84C':['dress','powder','closet2'],
    '99':['dress','closet2','closet3'],
    '113':['closet3','closet4','kitchenPantry','tall'],
    '152-P':['closet2','closet3','pantry4','tall','fridge'],
    '171-P':['dress2','closet2','closet3','pantry3','tall','fridge'],
    '192-P':['dress2','wardrobe','closet2','closet3','tall','fridge'],
    '197-P':['powder','wardrobe','closet2','closet3','tall','fridge'],
  }
  for (const [type,added] of Object.entries(additions)) {
    const ids=expanded=>fixtureOptions(getPlan(type,expanded,false)).map(item=>item.id)
    const compact=ids(false),expanded=ids(true)
    assert.deepEqual(new Set(expanded.filter(id=>!compact.includes(id))),new Set(added),type)
    assert.ok(compact.every(id=>expanded.includes(id)),type)
    assert.ok(expanded.includes('fridge'),type)
    assert.ok(expanded.includes('powder'),type)
  }
})

test('84A 가구 크기를 바꾸면 같은 기준점에서 보행 범위와 그림자도 바뀐다',()=>{
  const model=buildModel(getPlan('84A',true,true))
  try {
    const shown={...preset('plan'),sofa:true}
    const setSize=sofa=>model.show({inside:true,layout:{shown,sizes:{sofa}}})
    const mesh=model.root.getObjectByName('sofa/base')
    setSize(100)
    const original=mesh.userData.occluders
    const originalBoxes=mesh.userData.obstacles
    assert.ok(!clearAt(7530,9330,model.obstacles))
    setSize(70)
    assert.ok(clearAt(7530,9330,model.obstacles))
    assert.ok(!clearAt(6550,9330,model.obstacles))
    assert.equal(mesh.scale.x,.7)
    assert.notDeepEqual(mesh.userData.occluders,original)
    setSize(110)
    setSize(100)
    assert.deepEqual(mesh.userData.obstacles,originalBoxes)
    assert.deepEqual(mesh.userData.occluders,original)
    model.show({layout:{shown,sizes:{sofa:90}}})
    assert.ok(!model.root.getObjectByName('shell/upper').visible)
    assert.ok(mesh.visible)
  } finally { model.dispose() }
})

test('주방과 욕실 설비를 숨기면 관련 소품과 거울장도 숨긴다',()=>{
  const shown=toggleItems(preset('showroom'),fixtures,false)
  assert.ok(!shown.overhead && !shown.vanity && shown.bed2)
  const next=toggleItems(shown,fixtures.filter(item=>item.id==='overhead'),true)
  assert.ok(next.overhead && next.kitchen && !next.bath)
  const withSoap=toggleItems(next,extras.filter(item=>item.id==='bathDecor'),true)
  assert.ok(withSoap.bath && withSoap.vanity && withSoap.bathDecor)
})

test('84A 최대 크기에서 이동 가구와 전시 설비가 벽체·수납장과 겹치지 않는다',()=>{
  const ids=new Set([...furniture,...extras].map(({id})=>id))
  const sizes=Object.fromEntries(furniture.map(({id,max})=>[id,max]))
  function overlaps([x,z,w,d],[u,v,a,b]) {
    return x<u+a && z<v+b && u<x+w && v<z+d
  }
  for (const expanded of [true,false]) {
    const model=buildModel(getPlan('84A',expanded,false))
    try {
      model.show({inside:true,layout:{shown:preset('showroom'),sizes}})
      const byItem=model.root.children.filter(m=>m.visible && m.userData.obstacles.length)
        .map(m=>({id:m.name.split('/')[0],boxes:m.userData.obstacles}))
      const samples=byItem.filter(({id})=>ids.has(id))
      for (const {id,boxes} of samples) for (const {id:other,boxes:obstacles} of byItem) {
        if (id===other) continue
        assert.ok(!boxes.some(a=>obstacles.some(b=>overlaps(a,b))),id+' / '+other)
      }
      if (!expanded) continue
      // The furniture is in unreflected plan coordinates in every stack.
      for (const [stack,bands] of Object.entries(walls.stacks)) for (const [floor,,paths] of bands) {
        const plan=getPlan('84A',true,false,wallBlocks(paths.map(i=>walls.paths[i])))
        const solids=plan.geometry.solids.map(({box})=>box)
        for (const {id,boxes} of samples) {
          assert.ok(!boxes.some(a=>solids.some(b=>overlaps(a,b))),[stack,floor,id].join(' / '))
        }
      }
    } finally { model.dispose() }
  }
})

test('거실과 침실의 창 높이 및 발코니 통로',()=>{
  const {openings}=getPlan('84A',true,false).geometry
  const windows=openings.filter(o=>o.kind==='glass')
  assert.deepEqual(openingProfile(windows.find(o=>o.start===6620)),[100,2300])
  assert.deepEqual(openingProfile(windows.find(o=>o.start===800)),[1050,2300])
  assert.deepEqual(openingProfile(windows.find(o=>o.axis===8705)),[0,2400])
})

test('84A 팬트리 2 양개문은 함께 열리고 닫히며 열린 문 사이로 진입할 수 있다',()=>{
  const plan=getPlan('84A',true,false)
  const model=buildModel(plan)
  try {
    model.show({inside:true})
    const opening=plan.geometry.openings.find(o=>o.paired)
    assert.deepEqual([opening.axis,opening.side,opening.start,opening.end],[5210,1,3860,4680])
    const door=model.doors.find(d=>d.at[0]===opening.axis)
    assert.equal(door.open.userData.obstacles.length,2)
    assert.equal(door.closed.userData.obstacles.length,2)
    const eye={x:6040,z:4270}
    assert.ok(model.toggleDoor(door,eye))
    move(eye,-1100,0,model.obstacles,plan.frame.points)
    assert.ok(eye.x>opening.axis)
    eye.x=6040
    assert.ok(model.toggleDoor(door,eye))
    move(eye,-1100,0,model.obstacles,plan.frame.points)
    assert.equal(roomAt(plan,eye.x,eye.z),'팬트리 2')
    assert.equal(model.toggleDoor(door,{x:5210,z:4270}),false)
    for (const id of ['pantry1','pantry2','pantry3']) {
      const mesh=model.root.getObjectByName(id+'/base')
      assert.equal(mesh.userData.obstacles.length,3)
      assert.ok(model.root.getObjectByName(id+'/upper').visible)
    }
  } finally { model.dispose() }
})

test('84A 벽 높이에 따라 상부장과 욕실 거울장을 표시하고 주방·팬트리 창을 가리지 않는다',()=>{
  const plan=getPlan('84A',true,false)
  const model=buildModel(plan)
  try {
    const upper=id=>model.root.getObjectByName(id+'/upper')
    model.show()
    for (const id of ['overhead','vanity']) assert.ok(!upper(id).visible)
    model.show({cutaway:false})
    for (const id of ['overhead','vanity']) assert.ok(upper(id).visible)
    for (const id of ['kitchenDecor','bathDecor']) assert.ok(!upper(id).visible)
    for (const [id,start,width] of [['overhead',7680,1200],['pantry3',5090,1000]]) {
      const o=plan.geometry.openings.find(o=>o.start===start)
      const [sill,head]=openingProfile(o)
      assert.deepEqual([o.end-o.start,head-sill],[width,1250])
      for (const [min,max] of upper(id).userData.occluders) {
        if (max[2]>o.axis+650) continue
        assert.ok(max[0]<=start || min[0]>=o.end || max[1]<=sill || min[1]>=head)
      }
    }
    const balcony=getPlan('84A',false,false).geometry.openings.find(o=>o.axis===2090)
    assert.deepEqual([balcony.end-balcony.start,balcony.height],[1200,2500])
    assert.deepEqual(openingProfile(balcony,false),[0,2400])
  } finally { model.dispose() }
})

for (const expanded of [true,false]) {
  test('84B '+(expanded?'확장':'비확장')+' 17개 공간 동선과 고정 설비, 가구 설정 분리',()=>{
    const band=towerWalls.stacks['216-4'].findLast(([first])=>first<=3)
    const plan=getPlan('84B',expanded,true,wallBlocks(band[2].map(i=>towerWalls.paths[i])))
    const model=buildModel(plan)
    try {
      const poses=viewpoints(expanded,plan.key)
      assert.equal(plan.rooms.length,17)
      assert.deepEqual(Object.keys(poses).sort(),plan.rooms.map(r=>r.room).sort())
      assert.equal(model.root.position.x,plan.width)
      assert.equal(model.root.scale.x,-1)
      assert.equal(model.doors.length,expanded?9:8)
      const layers=new Set(model.root.children.filter(m=>m.name).map(m=>m.name.split('/')[0]))
      assert.deepEqual(layers,new Set(['shell','equipment','entry','pantry1','dress','powder','kitchen','overhead',
        'bath','vanity',...(expanded?['fridge','pantry2','dress2']:[])]))
      model.show()
      assert.ok(!model.root.getObjectByName('vanity/upper').visible)
      model.show({inside:true})
      checkDrawing(plan,model)
      assert.ok(model.root.getObjectByName('vanity/upper').visible)
      const canReach=reachable(plan,model.obstacles)
      for (const [name,[x,z]] of Object.entries(poses)) {
        const landing={'팬트리 1':'현관','팬트리 2':'복도'}
        assert.equal(roomAt(plan,x,z),landing[name]??name)
        assert.ok(clearAt(x,z,model.obstacles),name+' 시점이 벽이나 설비와 겹침')
        assert.ok(canReach(x,z),name+' 이동 경로 없음')
      }
      assert.ok(canReach(2740,6760) && canReach(5600,6900))
      assert.ok(clearAt(8940,6080,model.obstacles),'세탁기 자리 비움')
      assert.ok(!clearAt(3515,9170,model.obstacles),'욕실 2 오른쪽 세면대')
      if (expanded) assert.ok(clearAt(6460,8170,model.obstacles),'주방 가전 자리 비움')
      for (const mesh of model.root.children) {
        assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
        for (const [min,max] of mesh.userData.occluders)
          assert.ok(min.every((v,i)=>v<=max[i]))
      }
    } finally { model.dispose() }
  })
}

test('84B 팬트리 양개문이 통로 쪽으로 열리고 닫힌 문은 통과할 수 없다',()=>{
  const plan=getPlan('84B',true,false)
  const model=buildModel(plan)
  try {
    model.show({inside:true})
    for (const [name,x,z,dx,dz] of [['팬트리 1',2565,5570,0,1350],['팬트리 2',4250,6995,1300,0]]) {
      const door=model.doors.find(({at:[u,v]})=>dx?v===z:u===x)
      assert.equal(door.open.userData.obstacles.length,2)
      assert.ok(door.open.userData.obstacles.every(([l,t,w,d])=>dx?l+w<=door.at[0]:t+d<=door.at[1]))
      const eye={x,z}
      assert.ok(model.toggleDoor(door,eye))
      move(eye,dx,dz,model.obstacles,plan.frame.points)
      assert.notEqual(roomAt(plan,eye.x,eye.z),name)
      Object.assign(eye,{x,z})
      assert.ok(model.toggleDoor(door,eye))
      move(eye,dx,dz,model.obstacles,plan.frame.points)
      assert.equal(roomAt(plan,eye.x,eye.z),name)
    }
  } finally { model.dispose() }
})

test('84B 거실 전면·측면, 침실과 주방 측창 및 비확장 발코니 개구부',()=>{
  const {openings}=getPlan('84B',true,false).geometry
  for (const [axis,start,width,sill] of [[15375,4590,3200,100],[8635,11900,1800,100],
    [10550,8350,1200,1110],[10550,6045,1200,1100],[8230,830,1600,1050],[8230,3620,1600,1050]]) {
    const window=openings.find(o=>o.axis===axis && o.start===start)
    assert.equal(window.end-window.start,width)
    assert.deepEqual(openingProfile(window),[sill,sill+window.height])
  }
  for (const o of getPlan('84B',false,false).geometry.openings.filter(o=>o.kind==='glass'))
    assert.deepEqual(openingProfile(o,false),[0,2400])
})

for (const id of ['63','74','84C','99','113','152-P','171-P','192-P','197-P']) {
  for (const expanded of [true,false]) test(id+(expanded?' 확장형':' 비확장형')+' 도면 가구와 실내 시점',()=>{
    const plan=getPlan(id,expanded,true)
    const model=buildModel(plan)
    try {
      model.show({inside:true})
      assert.ok(model.doors.length)
      for (const mesh of model.root.children) {
        assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
        for (const [min,max] of mesh.userData.occluders)
          assert.ok(min.every((v,i)=>v<=max[i]))
      }
      const views=roomViews(plan,model.obstacles)
      const canWalk=reachable(plan,model.obstacles,views)
      const missed=[]
      for (const {room} of plan.rooms) {
        const [x,z]=views[room]
        assert.equal(roomAt(plan,x,z),room)
        assert.ok(clearAt(x,z,model.obstacles),room)
        if (!canWalk(x,z)) missed.push(room)
      }
      // The middle plant room opens only onto the exterior recess.
      assert.deepEqual(missed,['192-P','197-P'].includes(id)?['실외기실 2']:[])
      checkDrawing(plan,model)
    } finally { model.dispose() }
  })
}

function checkDrawing(plan,model) {
  const layers=()=>new Set(model.root.children.filter(m=>m.name && m.visible).map(m=>m.name.split('/')[0]))
  const items=fixtureOptions(plan)
  const expected=new Set(['shell',...items.map(item=>item.id)])
  const fixed=model.obstacles.slice()
  for (const id of ['entry','kitchen','overhead','bath','vanity']) assert.ok(expected.has(id),id)
  assert.deepEqual(layers(),expected)
  for (const {item,bay,optional} of plan.fittings) {
    if (optional || item[0]==='washer') continue
    assert.ok(expected.has(fixtureGroup(item)),item.join(' '))
    if (bay) {
      const [x,z,w,d]=bay.opening
      assert.ok(Math.min(w,d)>500 && clearAt(x+w/2,z+d/2,fixed),'냉장고 설치 공간')
    }
  }
  model.show()
  assert.ok(!layers().has('overhead') && !layers().has('vanity'))
  model.show({inside:true,layout:{shown:preset('empty'),sizes:{}}})
  assert.deepEqual(layers(),new Set(['shell']))
  assert.ok(model.obstacles.length<fixed.length)
  model.show({inside:true})
  assert.deepEqual(model.obstacles,fixed)
}
