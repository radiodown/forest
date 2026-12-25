import assert from 'node:assert/strict'
import test from 'node:test'
import {
  constrain, distance, initialView, serviceZones, socketSpecs, squareMetres, symbols, toPlan,
  translateMeasurement, xAxes, yAxes, stepZoom, zoomAt, socketCounts, visibleSymbols,
} from './model.js'
import { getPlan } from './catalog.js'
import { roomsFor } from './spaces.js'

test('서비스 구역은 mm 좌표에서 제곱미터로 환산하고 꺾인 면적을 제외한다', () => {
  const [bedrooms, kitchen, living] = serviceZones.map(zone => squareMetres(zone.points))
  assert.equal(bedrooms, (1725 * 2725 + 515 * 2610) / 1e6)
  assert.equal(kitchen, 1500 * 2695 / 1e6)
  assert.equal(living, (4410 * 1085 + 1015 * 3345) / 1e6)
})

test('84B 총 면적에는 벽체가 빠지고 서비스 면적의 편입분은 한 번만 들어간다', () => {
  const basic = getPlan('84B', false, false).floorAreas
  const expanded = getPlan('84B', true, false).floorAreas
  // 침실 3은 외벽부터 욕실 옆 W2까지 X 3920의 마감선으로 잰다.
  assert.equal(basic.indoor.toFixed(2), '76.65')
  assert.equal(basic.remaining, basic.service)
  assert.equal(basic.added, 0)
  assert.ok(expanded.added > 0 && expanded.remaining > 0)
  assert.equal(expanded.added + expanded.remaining, expanded.service)
  assert.equal(expanded.indoor + expanded.remaining, expanded.total)
})

test('216동 기준층 가로·세로 치수와 구간별 치수를 보존한다', () => {
  const lengths = axes => axes.slice(1).map((end, i) => end - axes[i])
  assert.deepEqual(lengths(xAxes), [3835, 4925, 1915])
  assert.deepEqual(lengths(yAxes), [5395, 2260, 3105, 4740])
  for (const scale of [0.02, 0.05, 0.4]) {
    const mm = (x, y) => toPlan({ x, y }, initialView, scale)
    assert.equal(distance(mm(0, 0), mm(10675 * scale, 0)), 10675)
    assert.equal(distance(mm(0, 0), mm(0, 15500 * scale)), 15500)
    assert.equal(distance(mm(0, 0), mm(3000 * scale, 4000 * scale)), 5000)
  }
})

test('배율을 75%에서 1200%로 제한하고 두 손가락 이동에서도 기준점을 유지한다', () => {
  const from = { x: 100, y: -115 }
  const to = { x: -55, y: 46 }
  for (const [factor, expected] of [[0.1, 0.75], [0.8, 0.8], [1, 1], [1.25, 1.25], [20, 12]]) {
    const next = zoomAt(initialView, 0.04, from, factor, to)
    const anchor = toPlan(from, initialView, 0.04)
    assert.ok(distance(anchor, toPlan(to, next, 0.04 * next.zoom)) < 1e-8)
    assert.equal(next.zoom, expected)
  }
})

test('버튼으로 배율 한계에 도달한 뒤 반대로 한 번 누르면 이전 배율과 중심이 복원된다', () => {
  for (const [zoom, factor, limit] of [[1, 1 / 1.4, 0.75], [11, 1.25, 12]]) {
    const view = { x: 57, y: -32, zoom }
    const edge = stepZoom(view, factor)
    assert.equal(edge.zoom, limit)
    assert.equal(stepZoom(edge, factor), edge)
    assert.deepEqual(stepZoom(edge, 1 / factor), view)
  }
})

test('Shift는 긴 쪽 축에 맞춘다', () => {
  const start = { x: 10, y: -50 }
  assert.deepEqual(constrain(start, { x: -100, y: -45 }), { x: -100, y: -50 })
  assert.deepEqual(constrain(start, { x: 11, y: 200 }), { x: 10, y: 200 })
})

test('측정선 이동은 길이와 각도를 유지하고 원본을 보존한다', () => {
  const line = { start: { x: 800, y: 2100 }, end: { x: 3800, y: 6100 } }
  const from = { x: 2300, y: 4100 }
  const to = { x: 1875, y: 4970 }
  const moved = translateMeasurement(line, from, to)
  assert.deepEqual(moved.start, { x: 375, y: 2970 })
  assert.deepEqual(moved.end, { x: 3375, y: 6970 })
  assert.equal(distance(moved.start, moved.end), 5000)
  assert.deepEqual(translateMeasurement(moved, to, from), line)
  const locked = translateMeasurement(line, from, to, true)
  assert.deepEqual(locked.start, { x: 800, y: 2970 })
  assert.deepEqual(locked.end, { x: 3800, y: 6970 })
})

test('수정 콘센트 8개는 원본의 실별 개수와 일치한다', () => {
  assert.equal(symbols.revised.length, 8)
  assert.equal(symbols.revised.filter(p => p.room === '침실 1').length, 3)
  assert.equal(new Set(symbols.revised.map(p => p.room)).size, 6)
  assert.ok(symbols.revised.every(({ x, y }) => x > 0 && x < 8000 && y > 6200 && y < 13900))
})

test('84B 전기 기호마다 위치와 설명이 있으며 수정 기호의 사양은 추정하지 않는다', () => {
  const points = Object.values(symbols).flat()
  assert.equal(points.length, 26)
  for (const { room, location, kind } of points) {
    assert.ok(room && location && socketSpecs[kind]?.name)
  }
  assert.ok(symbols.revised.every(({ kind }) => !socketSpecs[kind].power && !socketSpecs[kind].height))
})

test('통합형 단자 구성과 전용 기기 코드를 구분한다', () => {
  const { outlets, equipment } = symbols
  const living = outlets.filter(s => s.room === '거실').map(s => socketSpecs[s.kind])
  assert.deepEqual(living.map(s => [s.power, s.data, s.tv, s.phone ?? 0]), [[2, 1, 1, 0], [4, 1, 1, 1]])
  assert.deepEqual(equipment.map(s => s.kind), ['B', 'BO', 'F', 'G', 'G', 'general', 'D', 'B', 'general'])
  assert.equal(socketSpecs.F.name, '세탁기 전원 콘센트')
})

test('단자별 레이어는 같은 박스를 중복 표시하지 않는다', () => {
  for (const [key, n] of Object.entries({ data: 9, tv: 5, phone: 1, appliances: 7, heights: 9, panel: 1 })) {
    assert.equal(visibleSymbols({ [key]: true }).length, n)
  }
  const all = visibleSymbols({ revised: true, panel: true, data: true, tv: true, phone: true,
    appliances: true, heights: true, outlets: true, equipment: true })
  assert.equal(all.length, 27)
  assert.equal(new Set(all.map(m => m.symbol)).size, 27)
  assert.equal(visibleSymbols({ panel: true })[0].symbol.room, '팬트리 1')
  assert.ok(visibleSymbols({ heights: true }).every(({ symbol }) => socketSpecs[symbol.kind].height))
})

test('세대분전반은 콘센트에서 제외하고 수정 위치는 별도 집계한다', () => {
  assert.deepEqual(socketCounts(), { power: 35, data: 9, tv: 5, phone: 1, unknown: 8 })
  assert.deepEqual(socketCounts('거실'), { power: 6, data: 2, tv: 2, phone: 1, unknown: 0 })
  assert.equal(socketCounts('팬트리 1').power, 0)
  assert.equal(socketCounts('팬트리 1').unknown, 1)
  for (const [key, total] of Object.entries(socketCounts())) {
    assert.equal(roomsFor(true).reduce((sum, { room }) => sum + socketCounts(room)[key], 0), total)
  }
})

test('기본형은 알파룸·발코니 3곳, 확장형은 팬트리·드레스룸과 달라진 내측 치수를 사용한다', () => {
  const room = (expanded, name) => roomsFor(expanded).find(r => r.room === name)
  assert.ok(room(false, '알파룸') && !room(true, '알파룸'))
  assert.ok(room(true, '팬트리 2') && !room(false, '팬트리 2'))
  assert.equal(roomsFor(false).filter(r => r.room.startsWith('발코니')).length, 3)
  for (const name of ['거실', '침실 2', '침실 3', '주방']) {
    assert.ok(room(true, name).area > room(false, name).area)
  }
  assert.equal(room(true, '침실 1').area, 3630 * 3330 / 1e6)
  assert.equal(room(true, '침실 1').area, room(false, '침실 1').area)
  const bed = room(true, '침실 3')
  assert.ok(bed.area < bed.width * bed.height / 1e6)
  assert.equal(bed.pyeong, bed.area * 0.3025)
})

test('벽 안쪽 다각형은 서로 겹치지 않고 공간 이름은 해당 경계 안에 있다', () => {
  // All contours are axis aligned, so testing every cell between vertices is sufficient.
  for (const expanded of [true, false]) {
    const rooms = roomsFor(expanded)
    const inside = (x, y, points) => points.reduce((crossings, [px, py], i) => {
      const nextY = points[(i + 1) % points.length][1]
      return crossings + Number(px > x && (py > y) !== (nextY > y))
    }, 0) % 2 === 1
    for (const r of rooms) assert.ok(inside(r.x, r.y, r.points), r.room)
    const samples = axis => {
      const edges = [...new Set(rooms.flatMap(r => r.points.map(p => p[axis])))].sort((a, b) => a - b)
      return edges.slice(1).map((end, i) => (edges[i] + end) / 2)
    }
    for (const x of samples(0)) for (const y of samples(1)) {
      const matches = rooms.filter(r => inside(x, y, r.points))
      assert.ok(matches.length <= 1, matches.map(r => r.room).join(', '))
    }
  }
})
