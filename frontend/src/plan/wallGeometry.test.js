import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import complex from '../../../backend/src/complex.json' with { type:'json' }
import { checkRegions, spans } from './checkRegions.js'
import { alignRooms, panelDepth } from './floorRegions.js'
import { getPlan } from './catalog.js'
import { openingSides } from './doors.js'
import { cabinetRun } from './optionLayout.js'
import { paidOptions } from './paidOptions.js'
import { optionSections } from './optionsCatalog.js'
import { socketCounts } from './model.js'
import { buildWalls, swingLeaves } from './wallGeometry.js'
import { wallBlocks } from './wallBlocks.js'

function checkJoints({runs}) {
  for (const s of runs) {
    assert.ok(s.start<s.end && s.depth>0)
    for (const t of runs) {
      if (s===t || s.vertical!==t.vertical || s.axis!==t.axis) continue
      assert.ok(t.start>=s.end || t.end<=s.start,'중복 벽 '+JSON.stringify([s,t]))
    }
    for (const [at,returnWall] of [[s.start,s.freeStart],[s.end,s.freeEnd]]) {
      const connected=runs.some(t=>s!==t && (t.vertical===s.vertical
        ? t.axis===s.axis && (t.end===at || t.start===at)
        : t.axis===at && t.start<=s.axis && t.end>=s.axis))
      assert.equal(connected,!returnWall,'벽 끝 '+[s.vertical?'V':'H',s.axis,at,returnWall])
    }
  }
}

function fixtureBoxes({item:[kind,x,y,w=0,h],rings}) {
  if (rings) {
    assert.equal(rings.length,1,kind+' 가구 분리 '+[x,y])
    const levels=[...new Set(rings.flat().map(p=>p[1]))].sort((a,b)=>a-b)
    return levels.slice(1).flatMap((b,i)=>spans(rings,(levels[i]+b)/2)
      .map(([l,r])=>[l,levels[i],r-l,b-levels[i]]))
  }
  if (kind==='washer') {
    const size=w||710
    return [[x-size/2,y-size/2,size,size]]
  }
  if (kind==='wc') {
    if (w===90 || w===-90) return [[x-222,w===90?y:y-655,444,655]]
    return [[w===0?x:x-655,y-222,655,444]]
  }
  if (kind==='basin') return Math.abs(w)===90?[[x-300,y-220,600,440]]:[[x-220,y-300,440,600]]
  // Countertop cut-outs are checked against the counter below.
  return kind==='bath' || kind==='shower'?[[x,y,w,h]]:[]
}

function checkClearance(plan) {
  const {solids,openings}=plan.geometry
  // The retracted detail is only for a recess within the same room.
  for (const o of openings.filter(o=>o.kind==='slide')) {
    const rooms=openingSides(plan,o).map(s=>s.room)
    assert.equal(new Set(rooms).size,1,'문짝 없는 출입구 '+rooms.join('/'))
  }
  const leaves=openings.filter(o=>o.kind==='door').flatMap(swingLeaves)
  for (const {box:[x,y,w,h]} of solids) {
    assert.ok(w>0 && h>0)
    for (const o of openings) {
      const [left,top,right,bottom]=o.vertical?[y,x,y+h,x+w]:[x,y,x+w,y+h]
      if (left<o.end && right>o.start && top<o.axis && bottom>o.axis)
        assert.fail('개구부 침범 '+JSON.stringify({o,x,y,w,h}))
    }
    for (const o of leaves) {
      const [left,top,right,bottom]=o.vertical?[y,x,y+h,x+w]:[x,y,x+w,y+h]
      // Distance to the closest point of a wall in the quarter circle.
      const hinge=o.hingeEnd?o.end:o.start
      if (o.side>0?bottom<=o.axis:top>=o.axis) continue
      if (o.hingeEnd?left>=hinge:right<=hinge) continue
      const dx=Math.max(0,o.hingeEnd?hinge-right:left-hinge)
      const dy=Math.max(0,o.side>0?top-o.axis:o.axis-bottom)
      if (Math.hypot(dx,dy)<o.end-o.start) assert.fail('문 회전 범위 '+JSON.stringify({o,x,y,w,h}))
    }
  }
  const barriers=solids.map(s=>s.box)
  for (const o of openings) {
    const d=panelDepth(o),a=o.axis-d/2,w=o.end-o.start
    if (!d) continue
    barriers.push(o.vertical?[a,o.start,d,w]:[o.start,a,w,d])
  }
  const placed=[],tops=[]
  for (const fitting of plan.fittings) {
    const [kind,left,,,,mount]=fitting.item
    if (fitting.bay) {
      const {vertical,sides,opening}=fitting.bay
      for (const [,,w,d] of [...sides,opening]) {
        assert.ok((vertical?w:d)>500 && Math.min(w,d)>0,'냉장고장 깊이와 폭 '+[w,d])
      }
    }
    const boxes=fixtureBoxes(fitting)
    if (!boxes.length) continue
    const contact=[0,0,0,0]
    for (const [x,y,w,h] of boxes) {
      for (const [l,t,a,b] of [...barriers,...placed]) {
        const dx=Math.min(l+a,x+w)-Math.max(l,x),dy=Math.min(t+b,y+h)-Math.max(t,y)
        assert.ok(dx<=0 || dy<=0,kind+' 가구·벽 겹침 '+[x,y,l,t,dx,dy])
      }
      const supports=mount==='return'?tops:barriers
      for (const [l,t,a,b] of supports) {
        const dx=Math.max(0,Math.min(l+a,x+w)-Math.max(l,x))
        const dy=Math.max(0,Math.min(t+b,y+h)-Math.max(t,y))
        if (l===x+w) contact[0]+=dy
        if (l+a===x) contact[1]+=dy
        if (t===y+h) contact[2]+=dx
        if (t+b===y) contact[3]+=dx
      }
      for (const o of leaves) {
        const [l,t,r,b]=o.vertical?[y,x,y+h,x+w]:[x,y,x+w,y+h]
        if (o.side>0?b<=o.axis:t>=o.axis) continue
        if (o.hingeEnd?l>=o.end:r<=o.start) continue
        const dx=Math.max(0,o.hingeEnd?o.end-r:l-o.start)
        const dy=Math.max(0,o.side>0?t-o.axis:o.axis-b)
        assert.ok(Math.hypot(dx,dy)>=o.end-o.start,kind+' 설비와 문 간섭 '+[x,y,o.axis])
      }
    }
    const support=Math.max(...contact)
    if (mount==='island') assert.equal(support,0)
    else if (kind!=='washer') assert.ok(support>=200,kind+' 벽에서 떨어짐 '+[left,contact])
    if (kind==='storage') {
      // Touching at just a short end would let a floating back panel pass.
      const span=i=>{
        const axis=fitting.rings[0].map(p=>p[i])
        return Math.max(...axis)-Math.min(...axis)
      }
      assert.ok(support>=Math.max(span(0),span(1)),'수납장 뒷면 이격 '+[left,contact])
    }
    if (kind==='counter') tops.push(...boxes)
    placed.push(...boxes)
  }
  const counters=plan.fittings.filter(f=>f.item[0]==='counter')
  for (const {item:[kind,x,y,angle,size=860]} of plan.fittings) {
    if (kind!=='sink' && kind!=='hob') continue
    const [long,short]=kind==='sink'?[size/2,220]:[315,245]
    const [w,h]=angle===90?[short,long]:[long,short]
    for (const level of [y-h,y,y+h]) {
      assert.ok(counters.some(f=>spans(f.rings,level).some(([l,r])=>l<=x-w && r>=x+w)),
        kind+' 상판 이탈 '+[x,y])
    }
  }
  for (const {room,x,y} of plan.rooms) {
    const contains=([l,t,w,h])=>x>=l && x<=l+w && y>=t && y<=t+h
    assert.ok(!solids.some(s=>contains(s.box)) && !plan.frame.shafts.some(contains),room+' 이름과 벽 겹침')
  }
}

// A flood within the home tests connectivity, not walkable width or code
// compliance. Close the perimeter, allow doorways and sliding balcony panels,
// and exclude shafts. Outside pixels must never be a shortcut between rooms.
function checkAccess(plan,solids) {
  const pitch=50
  const cols=Math.ceil(plan.width/pitch)+24, rows=Math.ceil(plan.height/pitch)+24
  const cells=new Uint8Array(cols*rows)
  const grid=x=>Math.floor(x/pitch)+12
  function block(x,y,w,h) {
    for (let i=grid(y);i<=grid(y+h);i++) cells.fill(1,i*cols+grid(x),i*cols+grid(x+w)+1)
  }
  for (const {box} of solids) block(...box)
  for (const box of plan.frame.shafts) block(...box)
  for (const {vertical,axis,start,end} of plan.frame.runs.slice(0,plan.frame.points.length)) {
    // PH2/3 use the terrace slider and an exterior access door. Seal the
    // terrace perimeter, leaving exactly those two openings accessible.
    if (plan.spec?.plantTerrace && (vertical?axis===25000:axis===5360 && start===23080)) continue
    if (vertical) block(axis,start,0,end-start)
    else block(start,axis,end-start,0)
  }
  if (plan.spec?.plantTerrace) {
    const [[left,top],[right],[,bottom]]=plan.spec.plantTerrace
    block(left,top,right-left,0)
    block(left,top,0,5360-top)
    block(right,top,0,bottom-top)
  }
  const index=({x,y})=>grid(y)*cols+grid(x)
  const start=index(plan.rooms.find(r=>r.room==='현관'))
  assert.equal(cells[start],0)
  const queue=[start]
  cells[start]=2
  for (let i=0;i<queue.length;i++) {
    for (const n of [queue[i]-1,queue[i]+1,queue[i]-cols,queue[i]+cols]) {
      if (cells[n]===0) { cells[n]=2; queue.push(n) }
    }
  }
  assert.equal(cells[0],0,'외벽 누출')
  const blocked=plan.rooms.filter(r=>cells[index(r)]!==2).map(r=>r.room)
  assert.deepEqual(blocked,[],'현관에서 연결되지 않은 공간 '+blocked.join(', '))
}

test('84B 신발장 전면은 중문 유무와 관계없이 현관 통로로 열린다',()=>{
  for (const [expanded,entry] of [[false,false],[true,false],[true,true]]) {
    const plan=getPlan('84B',expanded,false,[],{entry})
    const foyer=plan.rooms.find(r=>r.room==='현관')
    const cabinet=plan.fittings.find(f=>f.item[5]==='entry')
    const {front,face,start,length}=cabinetRun(cabinet.rings[0],cabinet.item[6])
    assert.equal(front,'down')
    assert.ok(spans(foyer.rings,face+1).some(([l,r])=>l<=start && r>=start+length),
      '신발장 문 앞을 벽이 가림')
    assert.equal(foyer.rings.length,1)
  }
})

test('모든 타입의 배치 옵션을 확장형에서만 적용한다',()=>{
  const all={entry:true,kitchen:true,bedroom:'closet',dress:true}
  const types=complex.unitTypes.map(t=>t.id)
  for (const id of types) {
    assert.ok(paidOptions(id).length,id)
    assert.deepEqual(getPlan(id,false,false,[],all),getPlan(id,false,false))
  }
  assert.ok(!getPlan('63',true,false,[],all).paid.kitchen)
  for (const id of ['99','113']) assert.ok(!getPlan(id,true,false,[],all).paid.bedroom)
  assert.deepEqual(getPlan('113',true,false,[],{dress:'unknown'}).paid,{})
})

for (const {id} of complex.unitTypes.filter(t=>paidOptions(t.id).length)) {
  test(id+' 유상옵션 전체 조합의 가구·문 간섭, 면적, 전기 수량과 좌우 반전',()=>{
    const base=getPlan(id,true,false)
    let combinations=[{}]
    for (const group of paidOptions(id)) {
      const values=group.choices?.map(([value])=>value) ?? [true]
      combinations=combinations.flatMap(s=>[s,...values.map(value=>({...s,[group.id]:value}))])
    }
    if (optionSections(id).some(section=>section.groups.some(group=>group.id==='wardrobeMove'))) {
      combinations=combinations.flatMap(options=>[options,{...options,wardrobeMove:true}])
    }
    const variants=new Set()
    for (const options of combinations) {
      const plan=getPlan(id,true,false,[],options)
      const names=new Set(plan.rooms.map(r=>r.room))
      const {wardrobeMove,...paid}=options
      assert.deepEqual(plan.paid,paid)
      assert.equal(plan.fittings.some(f=>f.option==='wardrobeMove'),!!wardrobeMove)
      assert.equal(names.size,plan.rooms.length)
      assert.equal(plan.voids,base.voids)
      assert.deepEqual(plan.frame,getPlan(id,true,true,[],options).frame)
      variants.add(JSON.stringify([plan.frame.runs,plan.frame.fittings]))
      checkJoints(plan.frame)
      checkClearance(plan)
      checkAccess(plan,plan.geometry.solids)
      checkRegions(plan)
      assert.deepEqual(socketCounts(null,plan.electrical),socketCounts(null,base.electrical))
      for (const symbol of Object.values(plan.electrical??{}).flat()) assert.ok(names.has(symbol.room),symbol.room)
      for (const key of ['kitchen','dress','bedroom']) {
        assert.equal(plan.fittings.some(f=>f.option===key),!!options[key])
      }
      if (options.bedroom==='storage') {
        assert.ok(!names.has('침실 3') && names.has('침실 2 드레스룸'))
        assert.ok(names.has(id==='63'||id==='74'?'스터디룸':'멀티룸'))
        assert.ok(plan.geometry.openings.some(o=>o.paired && o.side===1 &&
          openingSides(plan,o).some(s=>s.room==='침실 2 드레스룸')))
      }
      if (id==='84B' && options.dress) {
        assert.ok(!names.has('파우더룸') && names.has('드레스룸 1') && names.has('드레스룸 2'))
        assert.ok(!plan.frame.runs.some(r=>!r.vertical && r.axis===9190))
        assert.ok(plan.geometry.openings.some(o=>!o.vertical && o.axis===10400 && o.kind==='screen' && o.panels===1))
        assert.ok(plan.geometry.openings.some(o=>o.vertical && o.axis===1980 && o.kind==='door'))
      }
      if (id==='99') assert.equal(names.has('알파룸'),!options.kitchen)
      if (id==='113') {
        assert.equal(names.has('침실 2'),!options.dress)
        assert.equal(names.has('멀티룸'),options.dress==='multi')
        assert.equal(names.has('드레스룸 2'),options.dress==='split')
      }
    }
    assert.equal(variants.size,combinations.length)
    assert.deepEqual(getPlan(id,true,false,[],{}),base)
  })
}

// Paired openings on the architectural sheets, expanded and basic.
const pairCounts={'63':[3,2],'74':[3,3],'84A':[4,3],'84B':[4,2],'84C':[3,3],'99':[3,3],
  '113':[4,3],'152-P':[9,8],'171-P':[7,5],'192-P':[5,4],'197-P':[5,4]}

for (const {id} of complex.unitTypes) {
  for (const expanded of [true,false]) test(id+' '+(expanded?'확장':'비확장')+' 벽 이음·개구부·출입 동선',()=>{
    const plan=getPlan(id,expanded,false)
    checkJoints(plan.frame)
    if (plan.spec) {
      for (const [i,{points:[[a,b],[c],[,d]]}] of plan.zones.entries()) {
        for (const {name,points:[[x,y],[r],[,u]]} of plan.zones.slice(i+1))
          assert.ok(a>=r || x>=c || b>=u || y>=d, name+' 서비스 면적 중복')
      }
    }
    const base=buildWalls(plan.frame)
    assert.equal(base.openings.filter(o=>o.paired).length,pairCounts[id][expanded?0:1])
    assert.ok(base.openings.filter(o=>o.kind==='door').length>=6)
    assert.ok(base.openings.filter(o=>o.kind==='glass').length>=4)
    checkClearance(plan)
    checkAccess(plan,base.solids)
    assert.deepEqual(getPlan(id,expanded,true).frame,plan.frame)
    if (!expanded) return
    const {paths,stacks}=JSON.parse(readFileSync(new URL('./walls/'+plan.key+'.json',import.meta.url)))
    const checked=new Set()
    for (const rows of Object.values(stacks)) for (const [,,indices] of rows) {
      const floor=buildWalls(plan.frame,wallBlocks(indices.map(i=>paths[i])))
      assert.ok(floor.solids.filter(s=>s.matched).length>=10)
      assert.deepEqual(floor.openings,base.openings)
      const key=floor.solids.map(s=>s.depth).join(',')
      if (!checked.has(key)) {
        const aligned=alignRooms(plan,floor)
        checkClearance(aligned)
        checkAccess(plan,floor.solids)
        checkRegions(aligned)
        checked.add(key)
      }
    }
  })
}
