import test from 'node:test'
import assert from 'node:assert/strict'
import complex from '../../../backend/src/complex.json' with { type:'json' }
import { placements } from '../../../backend/src/placements.js'
import towers from './cad/towers.json' with { type:'json' }
import ground from './cad/G.json' with { type:'json' }
import b1 from './cad/B1.json' with { type:'json' }
import b2 from './cad/B2.json' with { type:'json' }
import { buildingLabel, categories, facilities, floors, labels, locate, parkingCount, placesAt, siteBox } from './site.js'

test('단지 도면의 동 번호, 외곽선, 층수와 라인별 세대 수가 일치한다', () => {
  const ids = complex.buildings.map(b=>b.id)
  assert.deepEqual(Object.keys(labels), ids)
  assert.deepEqual(Object.keys(towers), ids)
  for (const b of complex.buildings) {
    const rows = placements.filter(row=>row.buildingId===b.id)
    const totals = {}
    for (const {typeId,firstFloor,lastFloor} of rows) {
      totals[typeId] = (totals[typeId] ?? 0) + lastFloor-firstFloor+1
    }
    assert.deepEqual(totals,b.householdsByType,b.name)
    assert.equal(Math.max(...rows.map(r=>r.lastFloor)),b.floors)
    const {outline, bounds:[left,top,right,bottom]} = towers[b.id]
    assert.match(outline,/^M.*Z$/)
    const [x,y] = labels[b.id]
    assert.ok(x>=left-20 && x<=right+20 && y>=top-23 && y<=bottom+20,b.name)
  }
})

test('층과 시설명으로 검색한 시설은 해당 전체 배치도 또는 커뮤니티 상세도에 있다', () => {
  assert.equal(new Set(facilities.map(p=>p.id)).size, facilities.length)
  for (const p of facilities) {
    const [left,top,w,h] = p.detail ? floors[p.floor].detail : siteBox
    const [dx,dy] = p.offset ?? [0,0]
    assert.ok(categories[p.category] && p.note && p.label)
    assert.ok(p.x+dx>=left && p.x+dx<=left+w && p.y+dy>=top && p.y+dy<=top+h,p.id)
    const destination = locate(p)
    assert.equal(destination.floor,p.floor)
    assert.equal(destination.detail,p.detail || p.name.endsWith('커뮤니티'))
  }
  assert.equal(placesAt('G').filter(p=>p.category==='gate').length,3)
  assert.ok(placesAt('B1',true).some(p=>p.name==='수영장'))
  assert.ok(placesAt('B2',true).some(p=>p.name==='실내체육관'))
  const ramps = key=>placesAt(key).filter(p=>p.category==='ramp').map(p=>[p.name,p.x,p.y])
  assert.equal(ramps('B1').length,6)
  assert.deepEqual(ramps('B1'),ramps('B2'))
})

test('공동주택 주차 합계와 근린생활시설 주차 합계를 분리한다', () => {
  assert.equal(parkingCount('B1'),2194)
  assert.equal(parkingCount('B2'),2684)
  const retail = Object.values(floors).reduce((sum,level)=>sum+level.retail,0)
  assert.equal(retail,79)
  assert.equal(parkingCount('B1')+parkingCount('B2')+retail,4957)
})

function checkParkingSymbols(cad, kind, count) {
  const bays = cad[kind].split('Z').filter(Boolean)
  const centers = cad.parkingCenters[kind]
  assert.equal(bays.length, count)
  assert.equal(centers.length, count)
  bays.forEach((path, index) => {
    const [,x,y,axis,a,b] = /^M(\d+) (\d+)([hv])(-?\d+)[hv](-?\d+)/.exec(path)
    const [w,h] = axis==='h' ? [a,b] : [b,a]
    const [cx,cy] = centers[index]
    assert.ok(Math.abs(+x + w/2 - cx)<=1 && Math.abs(+y + h/2 - cy)<=1, path)
  })
  return centers
}

test('장애인전용 주차구역 145면의 위치와 기호가 층별 계획과 일치하고 지상 상가 구역이 중복되지 않는다', () => {
  for (const [floor,cad,homes,shops] of [['G',ground,0,1], ['B1',b1,92,3], ['B2',b2,49,0]]) {
    assert.equal(floors[floor].parking?.[4] ?? 0, homes)
    assert.equal(floors[floor].retailAccessible, shops)
    const centers = checkParkingSymbols(cad,'accessible',homes+shops)
    assert.equal(new Set(centers.map(point=>point.join(','))).size, homes+shops)
    const byGate2 = centers.filter(([x,y])=>x>91800 && y>50500 && y<51900)
    assert.equal(byGate2.length,floor==='G' ? 1 : 0)
  }
})

test('동 번호가 장애인전용과 전기차 주차구역의 기호를 가리지 않는다', () => {
  for (const [floor,cad] of Object.entries({G:ground,B1:b1,B2:b2})) {
    const centers = Object.values(cad.parkingCenters).flat()
    for (const id of Object.keys(labels)) {
      const [x,y] = buildingLabel(floor,id)
      assert.ok(centers.every(([cx,cy]) => Math.abs(cx/100-x)>15.25 || Math.abs(cy/100-y)>8.75), floor+' '+id)
    }
  }
})

test('B1 공동주택 전기차 구획은 완속과 과금형을 구분하며 기호가 각 면의 중앙에 있다', () => {
  const all = new Set()
  for (const [kind, count] of [['charging',255], ['electric',259]]) {
    for (const point of checkParkingSymbols(b1,kind,count)) all.add(point.join(','))
    assert.equal(b2[kind], undefined)
  }
  assert.equal(all.size, 514)
  assert.deepEqual(floors.B1.parking.slice(-2), [255,259])
  assert.deepEqual(floors.B2.parking.slice(-2), [0,0])
})

test('지상층은 건물 내부선을 유지하고 원도의 중복 조경선을 제외한다', () => {
  assert.ok(ground.walls && ground.stairs)
  assert.equal(ground.land, undefined)
})

test('세대창고 구획은 B2 원도에서 확인된 25개 동의 위치에만 있다', () => {
  assert.equal(ground.storage, undefined)
  assert.equal(b1.storage, undefined)
  const frames = [...b2.storage.matchAll(/M(\d+) (\d+)h(\d+)v(\d+)h-\3Z/g)]
  assert.equal(frames.map(([path]) => path).join(''), b2.storage)
  const cells = new Set()
  const ids = new Set()
  for (const [path,x,y,w,h] of frames) {
    const cx = (+x + w/2) / 100
    const cy = (+y + h/2) / 100
    const matches = Object.keys(towers).filter(id => {
      const [left,top,right,bottom] = towers[id].bounds
      return cx>=left && cx<=right && cy>=top && cy<=bottom
    })
    assert.equal(matches.length, 1, path)
    ids.add(matches[0])
    cells.add(path)
  }
  assert.deepEqual(ids, new Set(Object.keys(towers)))
  assert.equal(cells.size, frames.length)
  assert.equal(cells.size, 3241) // A5-1001, 2026.04
})
