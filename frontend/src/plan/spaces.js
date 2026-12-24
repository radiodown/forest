import { serviceZones, squareMetres } from './model.js'

function box(x1, y1, x2, y2) {
  return [[x1, y1], [x2, y1], [x2, y2], [x1, y2]]
}

// 84B reference measurements and label anchors, in mm. Open areas share virtual
// boundaries at the corridor end and along the south edge of the kitchen.
function spaces(expanded) {
  const bedroomEdge = expanded ? 7940 : 6025
  const bedroomBottom = expanded ? 3135 : 2940
  const kitchenEdge = expanded ? 10250 : 8560
  const rooms = [
    ['거실', expanded ? 6200 : 5620, 12550, expanded
      ? box(3935, 10450, 8345, 15085)
      : box(3935, 10450, 7140, 13810), 360],
    ['주방', expanded ? 6750 : 6350, 9190,
      [[3935, 7755], [5030, 7755], [5030, 8560], [5130, 8560], [5130, 7755],
        [kitchenEdge, 7755], [kitchenEdge, 10450], [3935, 10450]]],
    ['침실 1', 1800, 12200, box(105, 10450, 3735, 13780)],
    ['침실 2', expanded ? 6510 : 6230, expanded ? 4610 : 4090, expanded
      ? box(5130, 3235, 7940, 6160) : box(5130, 3040, 7235, 5460)],
    ['침실 3', expanded ? 5980 : 5080, 1600,
      [[3920, 125], [bedroomEdge, 125], [bedroomEdge, bedroomBottom], [5030, bedroomBottom],
        [5030, 3550], [3920, 3550]]],
    ['욕실 1', 2990, 3670, box(2110, 2300, 3720, 4750), 235],
    ['욕실 2', 2790, 9040, box(2030, 7940, 3735, 10350), 225],
    [expanded ? '드레스룸 1' : '파우더룸', 1030, 8170, box(105, 6740, 1930, 9140), 220],
    [expanded ? '파우더룸' : '드레스룸', 1110, 9760, box(105, 9240, 1930, 10350), 215],
    ['팬트리 1', 2850, 6880, box(2030, 6570, 3860, 7245), 205],
    ['현관', 2840, 5830, [[2040, 4850], [3860, 4850], [3860, 6470],
      [1870, 6470], [1870, 5310], [2040, 5310]], 255],
    ['복도', 4480, 5300, box(3960, 3650, 5030, 7755), 230],
    ['실외기실', 820, 14690, serviceZones[5].points, 220],
  ]
  if (expanded) rooms.push(
    ['팬트리 2', 5630, 6910, box(5130, 6260, 6140, 7555), 198],
    ['드레스룸 2', 7040, 6920, box(6240, 6260, 7840, 7555), 198],
    ['다용도실', 9520, 6790, serviceZones[4].points, 235],
    ['침실 1 발코니', 2780, 14690, serviceZones[3].points, 230],
  )
  else rooms.push(
    ['알파룸', 6530, 6440, box(5130, 5650, 7840, 7555), 275],
    ['발코니 1', 5140, 14680, [[7520, 10655], [8510, 10655], [8510, 15250],
      [3705, 15250], [3705, 15320], [1810, 15320], [1810, 14000], [3735, 14000], [3735, 14190], [7520, 14190]], 230],
    ['발코니 2', 9610, 8950, [[8510, 5520], [10425, 5520], [10425, 10655], [8940, 10655],
      [8940, 7400], [8510, 7400]], 210],
    ['발코니 3', 7170, 1630, [[6405, 125], [8105, 125], [8105, 5270],
      [7615, 5270], [7615, 2660], [6405, 2660]], 220],
  )
  return rooms.map(([room, x, y, points, font = 315]) => {
    const span = axis => {
      const values = points.map(p => p[axis])
      return Math.max(...values) - Math.min(...values)
    }
    const area = squareMetres(points)
    const label = room.endsWith('발코니') ? '발코니' : room === '주방' ? '주방 / 식당' : room
    return { room, label, x, y, font, points, width: span(0), height: span(1), area, pyeong: area * 0.3025 }
  })
}

export const roomPlans = { expanded: spaces(true), basic: spaces(false) }
export const roomsFor = expanded => expanded ? roomPlans.expanded : roomPlans.basic
