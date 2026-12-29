import assert from 'node:assert/strict'
import test from 'node:test'
import { getPlan } from '../plan/catalog.js'
import { roomAt } from '../plan/pointInRoom.js'
import { daylightVolume } from './daylight.js'
import { finishes } from './finishes.js'
import { batch } from './geometry.js'
import { lampMap } from './lampMap.js'
import { wallMask } from './lighting.js'
import { buildModel } from './model.js'
import { roomFaces } from './roomSurfaces.js'
import { lights } from './structure.js'
import { modelTypes } from './types.js'

test('벽 앞면까지 닿는 빛과 문짝·인방·창턱에 가려지는 빛',()=>{
  const walls=wallMask({width:2000,height:1600},[
    [950,0,100,300],[950,300,100,600,2100,2400],[950,900,100,700,0,850],
  ])
  const door={head:2100,closedSpan:[983,300,34,600],isOpen:true,
    open:{userData:{obstacles:[[980,300,500,34]]}}}
  const blocked=(z,y=1250,x=1052)=>walls.blocked([x,y,z],[900,y,z])
  try {
    walls.update([door])
    assert.equal(blocked(150,1250,948),false)
    assert.equal(blocked(150),true)
    assert.equal(blocked(600),false)
    assert.equal(blocked(600,2300),true)
    assert.equal(blocked(1150,500),true)
    assert.equal(blocked(1150),false)
    assert.equal(walls.blocked([1200,1250,450],[1200,1250,250]),true)
    door.isOpen=false
    walls.update([door])
    assert.equal(blocked(600),true)
    assert.equal(walls.blocked([1200,1250,450],[1200,1250,250]),false)
    walls.update([{...door,closedGlass:{}}])
    assert.equal(blocked(600),false)
  } finally { walls.texture.dispose() }
})

test('천장등과 창빛은 벽을 가로질러 보간되지 않고 열린 문 위 인방이 천장 빛을 막는다',()=>{
  const plan={width:3600,height:1800,geometry:{openings:[
    {kind:'glass',vertical:true,exterior:true,axis:0,start:0,end:800,height:2100},
  ]}}
  const walls=wallMask(plan,[[1750,0,100,900],[1750,900,100,900,2100,2400]])
  const map=lampMap(plan,[{x:1395,y:2360,z:405,w:150,d:150}])
  const day=daylightVolume(plan)
  const lamp=(x,z)=>{
    const {data,width}=map.texture.image
    const i=4*(z*width+x)
    return [data[i+2],data[i+3]]
  }
  try {
    walls.update([])
    map.bake(()=>false,walls.blocked)
    day.bake(()=>false,walls.blocked)
    assert.ok(lamp(18,4).every(n=>n>0))
    assert.deepEqual(lamp(21,4),[0,0])
    const {data,width,height}=day.texture.image
    const energy=x=>data[4*((1*height+3)*width+x)+3]
    assert.ok(energy(8)>0)
    assert.equal(energy(9),0)
    const at=[1395,2360,1300]
    assert.equal(walls.blocked([1935,1550,1300],at),false)
    assert.equal(walls.blocked([1935,2360,1300],at),true)
  } finally {
    map.texture.dispose()
    day.texture.dispose()
    walls.texture.dispose()
  }
})

test('반전 세대에서 문을 여닫을 때만 벽 가림과 기본 채광을 다시 계산한다',()=>{
  const model=buildModel(getPlan('84A',true,true))
  try {
    model.show({inside:true})
    const door=model.doors.find(d=>!d.closedGlass)
    const {wallMask,windowLight}=model.root.getObjectByName('shell/roof').material.uniforms
    const original=wallMask.value.image.data.slice()
    const version=windowLight.value.version
    model.show({inside:true})
    assert.equal(windowLight.value.version,version)
    model.toggleDoor(door)
    assert.equal(windowLight.value.version,version+1)
    assert.ok(original.some((v,i)=>v!==wallMask.value.image.data[i]))
    model.toggleDoor(door)
    assert.deepEqual(wallMask.value.image.data,original)
  } finally { model.dispose() }
})

test('기본·옵션 발광판 전체가 벽, 인방과 냉장고장을 피하고 모든 방에 조명이 남는다',()=>{
  for (const id of modelTypes) for (const [expanded,paid] of [[false,false],[true,false],[true,true]]) {
    const lightLiving=id==='113'||id.endsWith('-P')?'livingKitchen':'living'
    const options=paid?{kitchen:true,lightLiving,lightBedroom:true,downlight:true,air:'3-0',fan:true,ventilation:true}:{}
    const plan=getPlan(id,expanded,false,[],options)
    const boxes=plan.geometry.solids.map(s=>s.box)
    for (const {vertical,axis,start,end,depth,kind} of plan.geometry.openings)
      if (kind!=='gap') boxes.push(vertical?[axis-depth/2,start,depth,end-start]:[start,axis-depth/2,end-start,depth])
    for (const {bay} of plan.fittings) if (bay) boxes.push(bay.opening,...bay.sides)
    const lamps=[]
    const parts={roof:batch(lamps),upper:batch(),slice:batch()}
    lights(()=>parts,plan,finishes(plan),roomFaces(plan))
    const lit=new Set(plan.installation.ceiling.filter(c=>c.kind==='cove').map(c=>c.room))
    for (const {x,z,w,d} of lamps) {
      const room=roomAt(plan,x,z)
      const hit=boxes.some(([l,t,a,b])=>x+w/2>l+.01 && x-w/2<l+a-.01 && z+d/2>t+.01 && z-d/2<t+b-.01)
      assert.ok(room && !hit,[id,room,x,z].join(' '))
      lit.add(room)
    }
    for (const {room} of plan.rooms) assert.ok(lit.has(room),id+' '+room)
  }
})

test('113 주방 다운라이트는 냉장고장 앞까지 일정한 간격을 유지한다',()=>{
  const p=getPlan('113',true,false,[],{kitchen:true,downlight:true,air:'3-0'})
  const row=p.installation.ceiling.filter(c=>c.room==='주방' && c.kind==='spot')
  assert.equal(row.length,5)
  const pitch=row[1].x-row[0].x
  for (let i=1;i<row.length;i++) {
    assert.equal(row[i].z,row[0].z)
    assert.ok(Math.abs(row[i].x-row[i-1].x-pitch)<.01)
  }
})
