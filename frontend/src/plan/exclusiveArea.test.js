import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import complex from '../../../backend/src/complex.json' with { type:'json' }
import { getPlan } from './catalog.js'
import { spans } from './checkRegions.js'
import { drawingDatum } from './drawingDatum.js'
import { areaBasis, areaText } from './exclusiveArea.js'

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-9, actual + ' ≠ ' + expected)
}

// Slice the visible outlines independently of the polygon area calculation.
// This also catches an interior void accidentally added or deducted twice.
function scanArea(rings) {
  const levels = [...new Set(rings.flat().map(p => p[1]))].sort((a,b) => a-b)
  let area = 0
  for (const [i,y] of levels.slice(1).entries()) {
    const bottom = levels[i]
    for (const [l,r] of spans(rings, (bottom+y)/2)) {
      assert.ok(r > l)
      area += (r-l) * (y-bottom)
    }
  }
  return area / 1e6
}

const covers = (rings,x,y) => spans(rings,y).some(([a,b]) => a<=x && x<b)

// Inspection points in the dimension frame, independent of the polygon turns.
const commonRear = [[12255,3520], [15735,4410], [16215,4500], [29500,3120], [30325,4220]]
const wallPoints = {
  '63': [[255,3200], [155,4600], [4260,2720], [11215,2000]],
  '74': [[255,4000], [155,5200]],
  '84A': [[255,4200], [155,5450]],
  '84B': [[2190,2750], [2090,4000], [1870,5250], [3000,2315]],
  '84C': [[255,5500], [155,7000], [10685,5730], [10785,4550], [12285,4200]],
  '99': [[255,4300], [155,5650], [11100,2875], [12300,2795]],
  '113': [[255,4780], [155,6000], [6645,3010], [6010,2600], [12000,3005], [12455,4400],
    [12800,5710], [13125,4100], [13225,2820]],
  '152': [[3300,2795], [9100,3355], [24235,2450], [26675,2440]],
  '171': [[10860,2490], [14000,3000], [14750,3650], [18005,3310], [26500,2800]],
  '192': [...commonRear, [46700,3450], [48205,3210]],
  '197': [...commonRear, [43100,6010], [43710,5430], [43000,4475]],
}

// Basic vectors where available. For 84B, 171 and 197 compare walls
// still visible on the expanded sheet, not reconstructed balcony lines.
function sourceLines(key) {
  const sheet = JSON.parse(readFileSync(new URL('./cad/'+key+'.json', import.meta.url), 'utf8'))
  const [dx,dy] = drawingDatum(key, !sheet.basic)
  const lines = []
  for (const path of Object.values(sheet.basic ?? sheet.expanded)) {
    for (const match of path.matchAll(/(?=[ML](-?\d+) (-?\d+)L(-?\d+) (-?\d+))/g)) {
      const [x,y,r,b] = match.slice(1).map(Number)
      if ((x === r && Math.abs(y-b) > 100) || (y === b && Math.abs(x-r) > 100)) {
        lines.push([[x-dx,y-dy],[r-dx,b-dy]])
      }
    }
  }
  return lines
}

for (const {id,area} of complex.unitTypes) {
  test(id+' 수정한 내부선의 대조 지점이 원도의 같은 방향 벽선과 3 mm 이내로 일치한다', () => {
    const { key } = getPlan(id, false, false)
    const [outer] = areaBasis(key).rings
    const lines = sourceLines(key)
    for (const point of wallPoints[key]) {
      const axis = [0,1].find(d => outer.some((start,i) => {
        const end = outer[(i+1)%outer.length]
        return start[d]===point[d] && end[d]===point[d] &&
          (point[1-d]-start[1-d])*(point[1-d]-end[1-d])<0
      }))
      assert.notEqual(axis, undefined, id+' 경계 '+point)
      const along = 1-axis
      assert.ok(lines.some(([start,end]) => start[axis]===end[axis] &&
        Math.abs(start[axis]-point[axis])<=3 &&
        (point[along]-start[along])*(point[along]-end[along])<=0), id+' 원도 '+point)
    }
  })

  test(id+' 원도 전용 경계와 총 면적을 공고값에 독립적으로 계산한다', () => {
    const basic = getPlan(id, false, false)
    const { key } = basic
    const { rings, voidArea, cutoutRings, faces, inner, innerDelta, excess, total, delta, percent } = areaBasis(key, area)
    const changed = areaBasis(key, area * 1.1)
    assert.deepEqual(changed.rings, rings)
    assert.deepEqual(changed.faces, faces)
    close(changed.total, total)
    close(changed.delta, total - area * 1.1)
    close(innerDelta, inner - area)
    close(changed.innerDelta, inner - area * 1.1)
    close(delta, total - area)
    close(percent, delta / area * 100)
    for (const ring of [...rings, ...cutoutRings]) for (const [i,[x,y]] of ring.entries()) {
      const [r,b] = ring[(i+1) % ring.length]
      assert.ok((x === r) !== (y === b))
      assert.ok(x>=0 && x<=basic.width && y>=0 && y<=basic.height)
    }
    close(inner, scanArea(rings))
    close(voidArea, scanArea(rings.slice(1)))
    close(scanArea([...rings,...cutoutRings]), inner + scanArea(cutoutRings))
    close(faces.reduce((s,f) => s+f.cutout,0), scanArea(cutoutRings))
    for (const f of faces) {
      for (const [width, depth, contact = width] of f.sections) {
        assert.ok(width > 0 && depth > 0 && contact >= 0 && contact <= width)
      }
      close(f.area, f.gross - f.cutout)
      close(f.excess, Math.max(0, f.area - 1.5*f.length))
    }
    close(excess, faces.reduce((s,f) => s+f.excess,0))
    close(total, inner + excess)
    assert.ok(basic.floorAreas.indoor < inner)
    for (const plan of [basic, getPlan(id,true,true)]) {
      const { rooms, floorAreas } = plan
      close(rooms.reduce((a,r) => a + r.area, 0), floorAreas.total)
      close(floorAreas.indoor + floorAreas.remaining, floorAreas.total)
      close(floorAreas.remaining + floorAreas.added, floorAreas.service)
      for (const r of rooms) {
        close(r.area, scanArea(r.rings))
        close(r.pyeong, r.area * .3025)
      }
      for (const [[x,y],,[r,b]] of cutoutRings) {
        const mid = [(x+r)/2,(y+b)/2]
        assert.ok(!covers(rings,...mid))
        assert.ok(covers(plan.shafts,...mid))
        assert.ok(!rooms.some(room => covers(room.rings,...mid)))
      }
    }
  })
}

test('84B 기본형 치수선은 A1-1207의 각 발코니 구간과 일치한다', () => {
  const basic = getPlan('84B', false, false)
  const lengths = ticks => ticks.slice(1).map((end,i) => end - ticks[i])
  assert.deepEqual(lengths(basic.xAxes), [3835,3495,1430,1915])
  assert.deepEqual(lengths(basic.yAxes), [2850,2610,2110,3085,3345,1500])
  const { faces: [,side,kitchen] } = areaBasis('84B')
  const [, , width] = lengths(basic.xAxes)
  const [, , upper, lower, wall, corner] = lengths(basic.yAxes)
  close(side.gross, (wall + corner)*width/1e6)
  close(side.length, wall/1000)
  close(kitchen.length, (upper + lower)/1000)
})

test('84B 발코니 1의 모서리는 측면 면적에 한 번 포함하고 공제 길이에서 제외한다', () => {
  const { faces: [front, side] } = areaBasis('84B')
  close(front.excess, 3.835*.1)
  close(side.gross, 4.845*1.430)
  close(side.length, 3.345)
  // 모서리에서 측벽 구간의 공제 여유 70 mm를 뺀 값과 대조한다.
  close(side.excess, 1.500*1.430 - 3.345*.070)
  close(front.excess + side.excess, 2.29435)
})

test('84B 발코니 2는 설비 공간 옆 벽의 단차를 반영하고 내부선과 따로 합산한다', () => {
  const { faces, inner, excess, total } = areaBasis('84B')
  const kitchen = faces[2]
  close(kitchen.length, 2.110 + 3.085)
  close(kitchen.gross, (2.110 + 3.085)*1.925 + 2.110*.280)
  close(kitchen.excess, 2.798675)
  close(faces[3].excess, 2.850*.640 - 2.610*.570)
  close(excess, 5.429325)
  close(inner, 80.42705)
  close(total, 85.856375)
})

test('84B 서측 마감과 내부 설비 공간', () => {
  const { inner, rings, voidArea } = areaBasis('84B')
  close(voidArea, 1.705*.495)
  close(inner, scanArea([rings[0]]) - 1.705*.495)
  assert.deepEqual([2800,4000,5500,6600].map(y=>spans(rings,y)[0][0]), [2190,2090,1805,1980])
  for (const expanded of [true,false]) {
    const { width,height,geometry:{solids},rooms } = getPlan('84B',expanded,false)
    assert.deepEqual([width,height],[10675,15500])
    assert.ok(solids.some(({vertical,box:[x,,w]})=>vertical && x===-290 && x+w===130))
    const master = rooms.find(r=>r.room==='침실 1')
    assert.deepEqual(spans(master.rings,12000),[[130,3735]])
    assert.ok(covers(master.rings,2400,13754))
    assert.ok(!covers(master.rings,2400,13756))
  }
})

test('113은 발코니 산입 전 차이를 별도로 계산하고 최종 표시에서 반올림한다', () => {
  const result = areaBasis('113',113.6508)
  close(result.innerDelta, .46815)
  close(result.excess, .5712)
  assert.equal(areaText(result.innerDelta), '0.4682')
  assert.equal(areaText(result.delta), '1.0394')
  assert.equal(areaText(result.delta,true), '+1.0394')
  assert.equal(areaText(-result.delta), '-1.0394')
  assert.equal(areaText(result.total), '114.6902')
})

test('74 후면은 꺾인 세 구간을 합친 뒤 설비 공간과 공제 폭을 한 번씩 뺀다', () => {
  const { faces } = areaBasis('74')
  const rear = faces[1]
  close(rear.cutout, .7*.83)
  close(rear.excess, 3.19*.105 + 2.85*.59 - 1.7*.395 - .7*.83)
})

test('전면 발코니 폭의 합과 창호 안쪽 선이 원도 치수와 일치한다', () => {
  for (const key of ['63','74','84A','84C','99','113']) {
    const { geometry:{openings}, height, width } = getPlan(key,false,false)
    const { rings, faces } = areaBasis(key)
    const front = faces.filter(f => f.name==='전면' || f.name==='측면' && key==='113')
    close(front.reduce((sum,f) => sum+f.length,0), width/1000)
    for (const [offset,depth] of [[1600,290],[1500,380]]) {
      const pane = openings.find(o=>o.kind==='glass' && !o.vertical &&
        o.axis===height-offset && o.depth===depth)
      assert.ok(pane,key)
      const middle=(pane.start+pane.end)/2, edge=pane.axis-depth/2
      assert.ok(covers(rings,middle,edge-1))
      assert.ok(!covers(rings,middle,edge+1))
    }
  }
})

test('197-P 침실 4 옆 발코니와 양쪽 테라스를 기본형 실내에서 제외한다', () => {
  const basic = getPlan('197-P',false,false)
  const expanded = getPlan('197-P',true,false)
  const { rings } = areaBasis('197',197.1512)
  const roomAt = (plan,x,y) => plan.rooms.find(r => covers(r.rings,x,y))?.room
  assert.equal(roomAt(basic,50500,6000), '발코니 6')
  assert.equal(roomAt(expanded,50500,6000), '침실 4')
  for (const [x,y] of [[50500,6000],[27000,7700],[48000,9700]]) assert.ok(!covers(rings,x,y))
})

test('공고 전용면적을 모르면 원도 전용 추정만 제공한다', () => {
  for (const area of [null,undefined,0,NaN,-1,Infinity]) {
    const result = areaBasis('84B', area)
    assert.equal(result.official, null)
    assert.equal(result.innerDelta, null)
    assert.equal(result.delta, null)
    assert.equal(result.percent, null)
    close(result.total, areaBasis('84B',84.8855).total)
  }
})
