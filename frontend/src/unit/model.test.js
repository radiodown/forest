import assert from 'node:assert/strict'
import test from 'node:test'
import { Raycaster, Vector3 } from 'three'
import { getPlan } from '../plan/catalog.js'
import { openingCenter } from '../plan/wallGeometry.js'
import { wallBlocks } from '../plan/wallBlocks.js'
import walls from '../plan/walls/84A.json' with { type:'json' }
import towerWalls from '../plan/walls/84B.json' with { type:'json' }
import { buildModel } from './model.js'
import { clearAt, eyeLevels, insideRing, move, nearbyDoor, planViews, raise, roomAt, roomViews, viewpoints } from './movement.js'
import { openingProfile } from './structure.js'
import { fixtureGroup, fixtureOptions, fixtures, preset, presets, toggleItems } from './options.js'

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

function checkPairedDoors(plan,model) {
  for (const o of plan.geometry.openings.filter(o=>o.paired)) {
    const at=openingCenter(o)
    const door=model.doors.find(d=>d.at.join()===at.join())
    assert.equal(door.open.userData.obstacles.length,2)
    assert.ok(clearAt(...at,model.obstacles),door.rooms.join('/'))
    assert.ok(!clearAt(...at,door.closed.userData.obstacles))
  }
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
        checkPairedDoors(plan,model)
        const poses=planViews(plan,model.obstacles)
        assert.deepEqual(Object.keys(poses).sort(),plan.rooms.map(r=>r.room).sort())
        for (const [mode] of presets) {
          model.show({inside:true,layout:{shown:preset(mode,id)}})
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
          // Stand in the clear half of the passage, away from the stack.
          const [l,t,w,d]=door.closed.userData.obstacles[0]
          const fraction=door.screen?.panels>1 ? .5-door.screen.direction*.25 : .5
          const x=l+w*(w>d?fraction:1/2), z=t+d*(w>d?1/2:fraction)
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
      assert.equal(model.root.position.x,plan.width)
      assert.equal(model.root.scale.x,-1)
      assert.equal(model.doors.length,expanded?11:9)
      assert.deepEqual(Object.keys(viewpoints(expanded)).sort(),plan.rooms.map(r=>r.room).sort())
      for (const [mode,label] of presets) {
        model.show({inside:true,layout:{shown:preset(mode,plan.key)}})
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
      model.show()
      assert.ok(door.closedLow.visible && !door.openLow.visible && !door.closed.visible)
      model.show({inside:true})
      move(eye,1200,0,model.obstacles,plan.frame.points)
      assert.ok(eye.x<10455)
      assert.ok(model.toggleDoor(door,eye))
      move(eye,1200,0,model.obstacles,plan.frame.points)
      assert.ok(eye.x>10455)
      for (const part of model.root.children) {
        const {position,normal,color,surface}=part.geometry.attributes
        assert.equal(position.count,color.count)
        assert.equal(position.count,normal.count)
        assert.equal(position.count,surface.count)
        assert.ok(position.array.every(Number.isFinite) && surface.array.every(Number.isFinite))
      }
    } finally { model.dispose() }
  })

  test('84A '+(expanded?'확장':'비확장')+' 기본시공과 도면 설비만 생성하고 이동 가구 자리를 비운다',()=>{
    const plan=getPlan('84A',expanded,false)
    const model=buildModel(plan)
    const visible=()=>new Set(model.root.children.filter(m=>m.visible && m.name).map(m=>m.name.split('/')[0]))
    try {
      model.show({inside:true})
      checkPairedDoors(plan,model)
      const fromPlan = new Set(plan.fittings.filter(f=>!f.optional).map(({item})=>fixtureGroup(item)))
      fromPlan.add('electrical')
      fromPlan.add('overhead')
      fromPlan.add('vanity')
      const builtIns=new Set([...fromPlan,'closet'])
      assert.deepEqual(new Set(fixtureOptions(plan).map(item=>item.id)),builtIns)
      const layers=new Set(model.root.children.filter(m=>m.name).map(m=>m.name.split('/')[0]))
      assert.deepEqual(layers,new Set(['shell','equipment',...builtIns]))
      assert.deepEqual(visible(),new Set(['shell',...fromPlan]))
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
      model.show({inside:true,layout:{shown:preset('basic',plan.key)}})
      assert.deepEqual(visible(),layers)
      assert.ok(!clearAt(3900,6800,model.obstacles))
      const walk=reachable(plan,model.obstacles)
      for (const [room,[x,z]] of Object.entries(viewpoints(expanded))) assert.ok(walk(x,z),room)
      for (const [x,z] of [[6600,7210],[7780,5040],[12800,7014],[9960,3840]])
        assert.ok(clearAt(x,z,model.obstacles),[x,z].join(','))
      if (expanded) assert.ok(clearAt(11610,1540,model.obstacles))
      model.show({inside:true,layout:{shown:preset('empty')}})
      assert.deepEqual(visible(),new Set(['shell']))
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
    '152-P':['powder4','closet2','closet3','pantry4','tall','fridge'],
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

test('주방과 욕실 설비는 상부장과 거울장을 함께 전환한다',()=>{
  const shown=toggleItems(preset('basic','84A'),fixtures.filter(item=>['kitchen','bath'].includes(item.id)),false)
  assert.ok(!shown.overhead && !shown.vanity && shown.closet)
  const next=toggleItems(shown,fixtures.filter(item=>item.id==='overhead'),true)
  assert.ok(next.overhead && next.kitchen && !next.bath)
  const bath=toggleItems(next,fixtures.filter(item=>item.id==='vanity'),true)
  assert.ok(bath.bath && bath.vanity)
})

test('거실과 침실의 창 높이 및 발코니 통로',()=>{
  const {openings}=getPlan('84A',true,false).geometry
  const windows=openings.filter(o=>o.kind==='glass')
  assert.deepEqual(openingProfile(windows.find(o=>o.start===6620)),[160,2360])
  assert.deepEqual(openingProfile(windows.find(o=>o.start===800)),[1110,2360])
  assert.deepEqual(openingProfile(windows.find(o=>o.axis===8705)),[0,2400])
})

test('84B 복도에서 본 욕실 문 위와 양옆, 팬트리와 주방 벽지가 한 면으로 이어진다',()=>{
  const model=buildModel(getPlan('84B',true,false))
  try {
    model.show({inside:true})
    model.root.updateMatrixWorld()
    const visible=model.root.children.filter(mesh=>mesh.visible)
    function surface(z,y=1400) {
      const ray=new Raycaster(new Vector3(4500,y,z),new Vector3(-1,0,0))
      return ray.intersectObjects(visible,false)[0].point.x
    }
    // Wallpaper projects 2 mm from the X 3940 wall. The casing projects 10 mm.
    for (const z of [3700,3960,4735,4850,5200,6700,7300,7350,8000])
      assert.equal(surface(z),3942,'Y '+z)
    assert.equal(surface(4320,2280),3942)
    assert.equal(surface(3980),3950)
  } finally { model.dispose() }
})

test('반전 세대에서 보이는 문짝만 선택하고 벽 뒤의 문과 열린 통로는 무시한다',()=>{
  const plan=getPlan('84A',true,true)
  const model=buildModel(plan)
  const point=(x,y,z)=>new Vector3(plan.width-x,y,z)
  function pick(from,to) {
    return model.pickDoor(new Raycaster(from,to.sub(from).normalize()))
  }
  try {
    model.show({inside:true})
    model.root.updateMatrixWorld()
    const bedroom=model.doors.find(d=>d.rooms.includes('침실 3'))
    assert.equal(pick(point(2500,1300,7000),point(3013,1300,7000)),bedroom)
    assert.equal(pick(point(3450,1300,7000),point(3013,1300,7000)),undefined)
    const paired=model.doors.find(d=>d.rooms.includes('팬트리 2'))
    for (const z of [3915,4625])
      assert.equal(pick(point(6500,1300,4270),point(5380,1300,z)),paired)
    assert.equal(pick(point(6500,1300,4270),point(5210,1300,4270)),undefined)

    model.show({cutaway:true})
    const above=(x,z)=>pick(point(x,5000,z),point(x,0,z))
    assert.equal(above(5380,3915),paired)
    assert.ok(model.toggleDoor(paired))
    assert.equal(above(5380,3915),undefined)
    assert.equal(above(5210,4370),paired)
    model.show({inside:true})
    assert.equal(pick(point(6500,1300,4270),point(5210,1300,4370)),paired)
  } finally { model.dispose() }
})

test('74 현관중문의 유리 부분을 눌러도 같은 문을 여닫는다',()=>{
  const model=buildModel(getPlan('74',true,false,[],{entry:true}))
  try {
    model.show({inside:true})
    const door=model.doors.find(d=>d.closedGlass)
    const pick=x=>model.pickDoor(new Raycaster(new Vector3(x,1500,4030),new Vector3(0,0,1)))
    assert.ok(pick(3940)===door)
    assert.ok(model.toggleDoor(door,{x:3675,z:4030}))
    assert.ok(pick(3395)===door)
  } finally { model.dispose() }
})

test('84A 팬트리 2 양개문은 함께 열리고 닫히며 열린 문 사이로 진입할 수 있다',()=>{
  const plan=getPlan('84A',true,false)
  const model=buildModel(plan)
  try {
    model.show({inside:true})
    const opening=plan.geometry.openings.find(o=>o.paired && o.axis===5210)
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
      assert.equal(model.doors.length,expanded?11:9)
      const layers=new Set(model.root.children.filter(m=>m.name).map(m=>m.name.split('/')[0]))
      assert.deepEqual(layers,new Set(['shell','equipment','electrical','entry','pantry1','dress','powder','kitchen','overhead',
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

test('84B 드레스룸 2 양개문은 침실 2 쪽으로 열리고 양쪽 문짝을 따로 눌러도 함께 움직인다',()=>{
  for (const mirrored of [false,true]) {
    const options=mirrored?{bedroom:'storage',dress:true}:{}
    const plan=getPlan('84B',true,mirrored,[],options)
    const model=buildModel(plan)
    try {
      const door=model.doors.find(d=>d.rooms.includes('드레스룸 2'))
      assert.deepEqual(door.rooms,[mirrored?'멀티룸':'침실 2','드레스룸 2'])
      assert.deepEqual(door.at,[7030,6210])
      const eye={x:7030,z:5400}
      assert.equal(nearbyDoor(model.doors,eye,door.rooms[0]),door)
      model.show()
      model.root.updateMatrixWorld(true)
      const pick=(x,z)=>model.pickDoor(new Raycaster(
        new Vector3(mirrored?plan.width-x:x,3000,z),new Vector3(0,-1,0)))
      for (const x of [6625,7435]) assert.equal(pick(x,6000),door)
      assert.ok(!model.toggleDoor(door,{x:7030,z:6210}))
      assert.ok(model.toggleDoor(door,eye))
      for (const x of [6800,7260]) assert.equal(pick(x,6210),door)
      model.show({inside:true})
      const walk=()=>{
        const visitor={...eye}
        move(visitor,0,1250,model.obstacles,plan.frame.points)
        return roomAt(plan,visitor.x,visitor.z)
      }
      assert.equal(walk(),door.rooms[0])
      assert.ok(model.toggleDoor(door,eye))
      assert.equal(walk(),'드레스룸 2')
    } finally { model.dispose() }
  }
  assert.ok(!getPlan('84B',false).geometry.openings.some(o=>o.axis===6210 && o.start===6570))
})

test('84B 거실 전면·측면, 침실과 주방 측창 및 비확장 발코니 개구부',()=>{
  const {openings}=getPlan('84B',true,false).geometry
  for (const [axis,start,width,sill] of [[15375,4590,3200,160],[8635,11900,1800,160],
    [10550,8350,1200,1110],[10550,6045,1200,1160],[8060,830,1600,1110],[8060,3620,1600,1110]]) {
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
  checkPairedDoors(plan,model)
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
  model.show({inside:true,layout:{shown:preset('empty')}})
  assert.deepEqual(layers(),new Set(['shell']))
  assert.ok(model.obstacles.length<fixed.length)
  model.show({inside:true})
  assert.deepEqual(model.obstacles,fixed)
}

test('눈높이는 정해진 범위에서 멈추고 걸을 수 있는 곳의 머리 위 구조물에 닿지 않는다',()=>{
  const eye={x:1,z:2,y:1490}
  raise(eye,100)
  assert.deepEqual(eye,{x:1,z:2,y:1590})
  raise(eye,9000)
  assert.equal(eye.y,eyeLevels[1])
  raise(eye,-9000)
  assert.equal(eye.y,eyeLevels[0])
  for (const id of ['63','84A','84B','192']) {
    const plan=getPlan(id,true)
    const model=buildModel(plan)
    try {
      model.show({inside:true})
      model.root.updateMatrixWorld(true)
      const meshes=model.root.children.filter(mesh=>mesh.isMesh && mesh.visible)
      const up=new Vector3(0,1,0)
      for (let x=0;x<plan.width;x+=310) for (let z=0;z<plan.height;z+=310) {
        if (!insideRing(plan.frame.points,x,z) || !clearAt(x,z,model.obstacles) || !roomAt(plan,x,z)) continue
        const ray=new Raycaster(new Vector3(x,eyeLevels[0],z),up,0,eyeLevels[1]-eyeLevels[0]+60)
        const [hit]=ray.intersectObjects(meshes,false)
        assert.ok(!hit,[id,roomAt(plan,x,z),hit?.object.name,x,z].join(' '))
      }
    } finally { model.dispose() }
  }
})
