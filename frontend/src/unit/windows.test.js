import test from 'node:test'
import assert from 'node:assert/strict'
import { getPlan } from '../plan/catalog.js'
import { ceilingHeightFor } from '../plan/ceilingLayout.js'
import { sashDividers, windowProfile } from '../plan/windowLayout.js'
import { modelTypes } from './types.js'
import { buildModel } from './model.js'
import { finish } from './materials.js'

const exterior=plan=>plan.geometry.openings.filter(o=>o.exterior && o.kind==='glass')
const size=o=>[o.end-o.start,o.height]

// PW tags and paired sash strokes, in the original drawing direction.
test('기준층 거실 주창의 폭과 분할, 작은 침실의 반창, 안방 발코니 외창',()=>{
  for (const [id,width,dividers,bed,balcony] of [
    ['63',2200,[1300],1600,1600],['74',3200,[900,2300],1600,1700],
    ['84A',3200,[900,2300],1600,1700],['84B',3200,[900,2300],1600,1700],
    ['84C',3200,[900,2300],1600,1700],['99',3300,[900,2400],1600,1800],
    ['113',3600,[900,2700],1800,1800],
  ]) {
    const plan=getPlan(id,true,false)
    const windows=exterior(plan)
    const living=windows.find(o=>o.end-o.start===width)
    assert.equal(living.height,2200,id)
    assert.deepEqual(sashDividers(living),dividers,id)
    assert.deepEqual(sashDividers(living,true),[width/2])
    assert.deepEqual(windowProfile(living,plan),[160,2360])
    const rooms=windows.filter(o=>o.end-o.start===bed && o.height===1250)
    assert.equal(rooms.length,2,id)
    for (const o of rooms) {
      assert.deepEqual(sashDividers(o),[bed/2])
      assert.deepEqual(windowProfile(o,plan),[1110,2360])
    }
    assert.ok(windows.some(o=>!o.vertical && o.end-o.start===balcony && o.height===2200),id)
  }
})

test('84C 측창 두 곳은 800×600 두 칸, 드레스룸은 500×1250 한 칸',()=>{
  const plan=getPlan('84C',true,true)
  const side=exterior(plan).filter(o=>o.vertical)
  assert.equal(side.length,2)
  for (const o of side) {
    assert.deepEqual(size(o),[800,600])
    assert.deepEqual(windowProfile(o,plan),[1200,1800])
    assert.deepEqual(sashDividers(o),[400])
  }
  const dressing=exterior(plan).find(o=>o.axis===2770)
  assert.deepEqual(size(dressing),[500,1250])
  assert.deepEqual(sashDividers(dressing),[])
})

test('펜트하우스 측창, 테라스 전면창, 침실 및 실외기실 구분',()=>{
  for (const [id,returns,grilles] of [['152-P',2,2],['171-P',2,2],['192-P',4,3],['197-P',4,3]]) {
    const plan=getPlan(id,true,false)
    assert.equal(plan.geometry.openings.filter(o=>o.kind==='grille').length,grilles,id)
    const windows=exterior(plan)
    const narrow=windows.filter(o=>o.vertical && o.height===2400)
    assert.equal(narrow.length,returns,id)
    for (const o of narrow) {
      assert.deepEqual(size(o),[700,2400])
      assert.deepEqual(windowProfile(o,plan),[260,2660])
      assert.deepEqual(sashDividers(o),[])
    }
    for (const o of windows) {
      const sill={2500:160,2400:260,1550:1110,1500:1160,1250:1090}[o.height]
      assert.deepEqual(windowProfile(o,plan),[sill,sill+o.height],id)
    }
  }
})

test('비확장 발코니 출입창과 외창은 구분하고 좌우 반전에도 규격을 유지한다',()=>{
  for (const id of modelTypes) for (const expanded of [true,false]) {
    const plan=getPlan(id,expanded,false)
    const flipped=getPlan(id,expanded,true)
    const windows=p=>p.geometry.openings.filter(o=>o.kind==='glass'||o.kind==='grille')
    assert.deepEqual(windows(plan),windows(flipped))
    for (const o of windows(plan)) {
      const [sill,head]=windowProfile(o,plan)
      assert.ok(sill>=0 && head>sill && head<=ceilingHeightFor(plan),id)
      assert.equal(sill===0,!o.exterior,id)
      if (o.exterior) assert.equal(head-sill,o.height)
    }
  }
})

// Inspect the two mesh batches across the horizontal cut, including Z-oriented openings.
for (const id of ['74','84C','152-P']) test(id+' 외창의 3D 유리 범위가 평면 규격과 단면에 맞는다',()=>{
  const plan=getPlan(id,true,false)
  const model=buildModel(plan)
  try {
    const vertices=[]
    for (const layer of ['base','upper']) {
      const {surface,position}=model.root.getObjectByName('shell/'+layer).geometry.attributes
      for (let i=0;i<surface.count;i++) if (surface.getX(i)===finish.frosted)
        vertices.push([position.getX(i),position.getZ(i),position.getY(i)])
    }
    for (const o of exterior(plan)) {
      const pts=vertices.filter(([x,z])=>{
        const [u,v]=o.vertical?[z,x]:[x,z]
        return Math.abs(v-o.axis)<=10 && u>=o.start && u<=o.end
      })
      const range=i=>[Math.min(...pts.map(p=>p[i])),Math.max(...pts.map(p=>p[i]))]
      assert.deepEqual(range(o.vertical?1:0),[o.start,o.end])
      assert.deepEqual(range(2),windowProfile(o,plan))
    }
  } finally { model.dispose() }
})

test('외창 앞을 가로막는 벽이 없다',()=>{
  for (const id of modelTypes) for (const expanded of [true,false]) {
    const {solids,openings}=getPlan(id,expanded,false).geometry
    for (const {exterior,kind,vertical,axis,start,end} of openings) {
      if (!exterior || kind!=='glass') continue
      const middle=(start+end)/2
      for (const {box:[x,z,w,d]} of solids) {
        const [n,depth,u,length]=vertical?[x,w,z,d]:[z,d,x,w]
        assert.ok(u>=middle || u+length<=middle || n>axis+300 || n+depth<axis-300,
          [id,expanded,axis,start,end].join())
      }
    }
  }
})
