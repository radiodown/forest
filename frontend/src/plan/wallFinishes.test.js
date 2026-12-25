import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { roomFaces } from '../unit/roomSurfaces.js'
import { getPlan } from './catalog.js'
import { wallBlocks } from './wallBlocks.js'
import { buildWalls } from './wallGeometry.js'

// One continuous face across each junction in WALL_STEPS.md. The two
// edges of a corrected corner must meet at the same point. Bedroom 3 in
// 84B has two consecutive junctions on a single face.
const x=(room,axis,start,end)=>({room,vertical:true,axis,start,end})
const y=(room,axis,start,end)=>({room,vertical:false,axis,start,end})
const hall=[
  y('복도',5461,22200,23210),y('복도',5461,24810,27100),y('복도',6675,20200,24100),
]
const faces={
  63:{basic:[x('주방',6673,1800,2300),x('발코니 3',11368,1350,2300)]},
  74:{both:[x('주방',6465,1800,4700)],expanded:[x('다용도실',12150,300,1900)]},
  '84A':{
    both:[x('드레스룸',12295,2250,3800)],
    expanded:[x('주방',6718,300,3000),x('팬트리 3',4315,1500,3272.5),y('팬트리 3',3272.5,4315,5200)],
    basic:[x('수납공간',4315,2700,3272.5),y('수납공간',3272.5,4315,5200)],
  },
  '84B':{
    both:[x('침실 3',3920,150,3500),x('복도',3940,3650,3970),x('복도',3940,4720,5260),
      x('복도',3940,6470,7655),x('주방',3940,7655,10450)],
    expanded:[x('거실',3940,11485,15000),y('주방',7757,5200,8550),
      x('침실 2',7950,3250,3620),x('침실 2',7950,5220,6100),
      x('침실 3',7950,150,830),x('침실 3',7950,2430,3100)],
  },
  '84C':{expanded:[y('주방',1695,6400,9900)],basic:[y('주방',1718,6400,8500)]},
  99:{
    both:[x('드레스룸',13405,1750,3500)],
    expanded:[x('알파룸',4725,300,2962.5),y('알파룸',2962.5,4725,6400),y('팬트리 1',3004,3600,4615)],
    basic:[y('팬트리 1',3003,3600,4615)],
  },
  113:{expanded:[x('다용도실',14620,300,2000),y('주방팬트리',2600,5400,7100)]},
  '152-P':{
    both:[x('거실',3565,5500,8500),x('침실 1',22247,6630,8500),
      y('복도',6805,11810,12500),y('복도',6805,17170,19810)],
    expanded:[y('팬트리 2',1568,9200,10600),x('침실 4',21045,300,3700)],
  },
  '171-P':{expanded:[y('현관',2955,10600,12150),y('복도',6535,18480,21330),
    x('침실 1',24220,6350,10000),x('침실 4',20322.5,300,3120)]},
  '192-P':{
    both:[...hall,x('주방',35709,2000,5200),x('침실 4',44775,6490,9000)],
    basic:[y('주방',1930,31155,33460)],
  },
  '197-P':{expanded:[...hall,x('주방',35687,1200,5200),x('드레스룸 2',42660,3000,4430)]},
}

function check(plan,expected) {
  // roomFaces intersects the 2D room rings with the physical wall boxes.
  const actual=roomFaces(plan)
  for (const {room,vertical,axis,start,end} of expected)
    assert.ok(actual.some(f=>!f.threshold && f.room===room && f.vertical===vertical &&
      f.axis===axis && f.start<=start && f.end>=end),
    [plan.typeId,plan.expanded?'확장':'기본',room,vertical?'X':'Y',axis,start,end].join(' '))
}

for (const [id,{both=[],expanded=[],basic=[]}] of Object.entries(faces)) {
  test(id+' 기본형과 동·층별 확장형의 바닥 윤곽과 3D 벽 마감이 접합부에서 이어진다',()=>{
    check(getPlan(id,false,false),[...both,...basic])
    const key=id.split('-')[0]
    const {paths,stacks}=JSON.parse(readFileSync(new URL('./walls/'+key+'.json',import.meta.url)))
    const expected=[...both,...expanded]
    check(getPlan(id,true,false),expected)
    for (const rows of Object.values(stacks)) for (const [,,indices] of rows) {
      const blocks=wallBlocks(indices.map(i=>paths[i]))
      check(getPlan(id,true,false,blocks),expected)
    }
  })
}

test('84B 확장형 두 측창 아래 바닥선은 양쪽 벽과 같은 X 7950에서 끝난다',()=>{
  for (const bedroom of [undefined,'storage']) {
    const p=getPlan('84B',true,true,[],{bedroom})
    const names=bedroom?['침실 2','멀티룸']:['침실 3','침실 2']
    for (const [i,start] of [830,3620].entries()) {
      const o=p.geometry.openings.find(o=>o.vertical && o.start===start && o.kind==='glass')
      assert.equal(o.axis-o.depth/2,7950)
      assert.equal(o.axis+o.depth/2+o.outerReveal,8355)
      const [ring]=p.rooms.find(r=>r.room===names[i]).rings
      // A single floor edge must span both jambs, including the narrow
      // return next to the optional multi-room partition.
      assert.ok(ring.some(([x,y],j)=>{
        const [a,b]=ring[(j+1)%ring.length]
        return x===7950 && a===x && y<start && b>o.end
      }),names[i])
    }
  }
})

test('84B 아트월은 침실 쪽 벽면과 W1의 구조 두께, 개구부를 유지한다',()=>{
  const p=getPlan('84B',true,false)
  const w=p.geometry.solids.find(s=>s.id==='W1')
  assert.equal(w.depth,200)
  assert.equal(w.box[0],3735)
  assert.deepEqual(p.geometry.openings,buildWalls({...p.frame,finishes:[]}).openings)
  check(p,[x('침실 1',3735,11485,13755)])
})

test('84B 중문 양옆의 복도 벽을 맞춰도 현관장과 팬트리 쪽 면은 그대로다',()=>{
  const p=getPlan('84B',true,true,[],{entry:true,hall:true,bedroom:'storage'})
  check(p,[x('복도',3940,4720,5280),x('복도',3940,6450,7655),
    x('현관',3860,4850,5280),x('팬트리 1',3860,6570,7245)])
  const screen=p.geometry.openings.find(o=>o.kind==='screen' && o.axis===3910)
  assert.deepEqual([screen.start,screen.end],[5280,6450])
})

test('반대편 실과 판정 보류한 비확장형의 짧은 턱은 유지한다',()=>{
  check(getPlan('84B',false,false),[x('거실',3935,11485,13770),x('거실',3890,13770,13810)])
  check(getPlan('197-P',false,false),[y('주방',2170,31155,31610),y('주방',1930,31610,33460)])
  check(getPlan('152-P',true,false),[y('실외기실 2',1325,20905,20935)])
  check(getPlan('99',true,false),[x('파우더룸',13395,3700,4430),y('현관',2900,3465,3480)])
})

test('드레스룸 통합 시 욕실 문까지 마감하고 중문을 달면 개구부 앞에서 멈춘다',()=>{
  check(getPlan('99',true,true,[],{dress:true}),[x('드레스룸',13405,2500,4430)])
  const p=getPlan('171-P',true,true,[],{entry:true})
  check(p,[y('현관',2955,11155,12150)])
  const door=p.geometry.openings.find(o=>o.kind==='screen' && o.axis===11100)
  assert.deepEqual([door.start,door.end],[2980,4115])
})
