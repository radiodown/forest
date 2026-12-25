// 216동 3~24층 A2-1603, 좌측 평면의 치수 기준선 교점이 (0, 0).
// PDF points (324.12, 552.65) → (424.98, 699.11). All viewer coordinates are mm.
export const width = 10675
export const height = 15500
export const xAxes = [0, 3835, 8760, width]
export const yAxes = [0, 5395, 7655, 10760, height]
export const defaultLayers = {
  labels: true, fixtures: true, ceiling: true, dimensions: true, structure: false,
  revised: true, outlets: false, equipment: false, original: false, service: false, exclusive: false,
  panel: false, data: false, tv: false, phone: false, appliances: false, heights: false,
  roomAreas: false, roomSizes: false, windows: false, swings: false, shafts: false,
}

// A2-1603 finish lines and inferred pre-expansion boundaries in mm.
// These guides locate rooms. Floor totals come from floorRegions.js and
// the estimated exclusive area from the separate basic outline in exclusiveArea.js.
export const serviceZones = [
  { name: '침실 2·3 쪽', convertible: true,
    points: [[6215, 125], [7940, 125], [7940, 5460], [7425, 5460], [7425, 2850], [6215, 2850]] },
  { name: '주방 쪽', convertible: true,
    points: [[8750, 7755], [10250, 7755], [10250, 10450], [8750, 10450]] },
  { name: '거실 쪽', convertible: true,
    points: [[7330, 10655], [8345, 10655], [8345, 15085], [3935, 15085], [3935, 14000], [7330, 14000]] },
  { name: '침실 1 발코니', convertible: false,
    points: [[1810, 14000], [3705, 14000], [3705, 15320], [1810, 15320]] },
  { name: '다용도실', convertible: false,
    points: [[8510, 5550], [10395, 5550], [10395, 7520], [8510, 7520]] },
  { name: '실외기실', convertible: false,
    points: [[-40, 14045], [1710, 14045], [1710, 14855], [1660, 14855], [1660, 15350], [-40, 15350]] },
]

export function squareMetres(points) {
  const twiceArea = points.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length]
    return sum + x * nextY - y * nextX
  }, 0)
  return Math.abs(twiceArea) / 2_000_000
}

// Centres of symbols in the revised JPG, relative to (1080, 210).
// Register to finished faces (105,125)–(7940,15085), not the outside wall axes.
function register([x, y, room, location, kind]) {
  return { x: 105 + (x - 27) * (7940 - 105) / (720 - 27),
    y: 125 + (y - 17) * (15085 - 125) / (1343 - 17), room, location, kind }
}

// Match the revised JPG against the older 84B EP-B1-015 legend.
// The red revision marks have no corresponding specification.
export const socketSpecs = {
  panel: { name: '세대분전반', note: '세대 내 회로별 전원을 분배하고 차단하는 곳입니다. 차단기 구성과 용량은 미표기입니다.' },
  revision: { name: '수정 콘센트', note: '수정안에 표시된 설치 예정 위치입니다. 몇 구인지와 설치 높이는 원도에 표기가 없습니다.' },
  data: { name: '통합형 배선기구', power: 2, data: 1 },
  media: { name: '통합형 배선기구', power: 2, data: 1, tv: 1 },
  multimedia: { name: '통합형 배선기구', power: 4, data: 1, tv: 1, phone: 1 },
  general: { name: '벽부 매입형 콘센트', power: 2, height: 300, note: '접지형 · 2P 250V 16A' },
  B: { name: '비데 전원 콘센트', power: 1, height: 800, note: '방우형 · 접지형 · 2P 250V 16A' },
  BO: { name: '보일러 전원 콘센트', power: 1, height: 1100, note: '방우형' },
  F: { name: '세탁기 전원 콘센트', power: 2, height: 300 },
  G: { name: '냉장고 전원 콘센트', power: 2, height: 300 },
  D: { name: '후드 전원 콘센트', power: 2, height: 1800, note: '노출형' },
}

export const symbols = {
  revised: [
    [212, 606, '팬트리 1', '현관 쪽', 'revision'],
    [491, 658, '팬트리 2', '주방 쪽', 'revision'],
    [696, 595, '드레스룸 2', '침실 2 쪽', 'revision'],
    [40, 779, '드레스룸 1', '왼쪽 수납장', 'revision'],
    [64, 907, '파우더룸', '침실 1 쪽', 'revision'],
    [64, 944, '침실 1', '파우더룸 쪽', 'revision'],
    [334, 1119, '침실 1', '거실 쪽', 'revision'],
    [157, 1206, '침실 1', '발코니 쪽', 'revision'],
  ].map(register),
  outlets: [
    [374, 189, '침실 3', '욕실 1 쪽', 'data'],
    [560, 276, '침실 3', '침실 2 쪽', 'media'],
    [670, 302, '침실 2', '침실 3 쪽', 'data'],
    [480, 420, '침실 2', '복도 쪽', 'media'],
    [835, 926, '주방', '조리대 쪽', 'data'],
    [748, 996, '거실', '외창 쪽', 'media'],
    [374, 1125, '거실', '침실 1 쪽', 'multimedia'],
    [340, 1080, '침실 1', '거실 쪽', 'media'],
    [199, 1217, '침실 1', '발코니 쪽', 'data'],
  ].map(register),
  equipment: [
    [217, 415, '욕실 1', '변기 옆', 'B'],
    [926, 503, '다용도실', '외창 쪽', 'BO'],
    [775, 541, '다용도실', '세탁기 자리', 'F'],
    [525, 698, '주방', '냉장고장 왼쪽', 'G'],
    [648, 698, '주방', '냉장고장 오른쪽', 'G'],
    [981, 724, '주방', '외벽 쪽 (설치 지점 미확인)', 'general'],
    [893, 929, '주방', '조리대 쪽', 'D'],
    [330, 910, '욕실 2', '변기 옆', 'B'],
    [49, 911, '파우더룸', '화장대 쪽', 'general'],
  ].map(register),
}

export const electrical = {
  ...symbols, panel: [register([294, 647, '팬트리 1', '욕실 2 쪽 벽', 'panel'])],
}
const connections = ['data', 'tv', 'phone']

// Several filters can refer to the same physical box. Only render it once.
export function visibleSymbols(layers, source = electrical) {
  return Object.entries(source ?? {}).flatMap(([type, points]) =>
    points.filter(({ kind }) => {
      const spec = socketSpecs[kind]
      return layers[type] || (layers.heights && spec.height) ||
        (layers.appliances && type === 'equipment' && kind !== 'general') ||
        connections.some(key => layers[key] && spec[key])
    }).map(symbol => ({ type, symbol })))
}

export function socketCounts(room, source = symbols) {
  const counts = { power: 0, data: 0, tv: 0, phone: 0, unknown: 0 }
  for (const point of Object.values(source ?? {}).flat()) {
    if (point.kind === 'panel' || (room && room !== point.room)) continue
    const spec = socketSpecs[point.kind]
    if (!spec.power) counts.unknown++
    for (const key of ['power', ...connections]) counts[key] += spec[key] ?? 0
  }
  return counts
}

// Leave room for the outside dimension strings on the bottom and right.
export const initialView = { x: width / 2 + 380, y: height / 2 + 520, zoom: 1 }

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export function toPlan(point, view, scale) {
  return { x: view.x + point.x / scale, y: view.y + point.y / scale }
}

export const minZoom = 0.75
export const maxZoom = 12

// A button step can be shorter at either limit. Reversing it should restore
// the last scale (e.g. 100% → 75% → 100% on the map). Gestures use zoomAt.
export function stepZoom(view, factor) {
  const requested = view.zoom * factor
  const zoom = Math.max(minZoom, Math.min(maxZoom, requested))
  if (zoom === view.zoom) return view
  const { x, y } = view
  if (view.beforeLimit != null && (view.zoom === minZoom || view.zoom === maxZoom)) {
    return { x, y, zoom: view.beforeLimit }
  }
  return zoom === requested ? { x, y, zoom } : { x, y, zoom, beforeLimit: view.zoom }
}

// Keep the original drawing point under the pointer or pinch midpoint.
export function zoomAt(view, scale, start, factor, end = start) {
  const zoom = Math.max(minZoom, Math.min(maxZoom, view.zoom * factor))
  const anchor = toPlan(start, view, scale)
  const nextScale = scale * zoom / view.zoom
  return { x: anchor.x - end.x / nextScale, y: anchor.y - end.y / nextScale, zoom }
}

export function constrain(start, point) {
  return Math.abs(point.x - start.x) >= Math.abs(point.y - start.y)
    ? { ...point, y: start.y } : { ...point, x: start.x }
}

// Drag from the initial end points so repeated moves don't accumulate rounding error.
export function translateMeasurement(line, from, to, lockAxis = false) {
  const target = lockAxis ? constrain(from, to) : to
  const translate = p => ({ x: p.x + (target.x - from.x), y: p.y + (target.y - from.y) })
  return { start: translate(line.start), end: translate(line.end) }
}

export const format = mm => Math.round(mm).toLocaleString('ko-KR')
