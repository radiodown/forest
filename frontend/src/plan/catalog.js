import { height, width, xAxes, yAxes, serviceZones, squareMetres, electrical } from './model.js'
import { roomsFor } from './spaces.js'
import { electricalFor } from './electrical.js'
import { buildWalls } from './wallGeometry.js'
import { alignRooms } from './floorRegions.js'
import { optionLayout } from './optionLayout.js'
import { towerFrame } from './towerFrame.js'
import { slabFrames } from './slabFrames.js'
import { penthouseFrames } from './penthouseFrames.js'
import { penthouses } from './penthouses.js'
import { applyPaidOptions } from './paidOptions.js'
import { applyFreeOptions } from './freeOptions.js'
import { normalizeOptions } from './optionsCatalog.js'

// Coordinates in mm. Contours clip adjacent units, hallways and elevator cores.
// Template boxes locate room labels. alignRooms replaces their dimensions
// and contours with the floor regions bounded by the selected walls.
const slab = {
  '63': {
    source: '220동 14쪽', x: [0,2885,5445,9255,12990], y: [0,3890,7500,9100],
    outline: 'M0 2690H1780V2070H3490V2450H4000V-60H10000V975H13240V9150H0Z',
    front: 8700, rear: [6730,220,9130,1450], kitchen: [6760,300,9100,4050],
    main: [9440,4210,12900,7360], bedTop: 5340, bath: [260,2960,1730,5010],
    entry: [1820,2380,3430,4020], hall: [1850,4150,5460,5180],
    rearBasic: [['발코니 2',4300,200,9130,1640],['발코니 3',11440,1230,12900,2410]],
    utility: [4350,240,6520,1880], balcony: [9420,7630,11140,8910],
    spaces: [['팬트리 1',3500,2610,4250,3530],['팬트리 2',4400,2890,5740,3940],
      ['욕실 2',9720,2510,11190,3970],['파우더룸',11380,3020,12900,4030]],
    dress: [11380,1240,12900,2880], dressTop: 2680,
    rearExtra: [11440,1200,12900,2440],
  },
  '74': {
    source: '207동 69쪽', x: [0,2885,5745,10155,13990], y: [0,4865,8365,9965],
    outline: 'M0 2830H2860V2600H4100V2830H6070V-50H12350V990H14240V10020H0Z',
    front: 9560, rear: [6390,300,9320,1690], kitchen: [6450,340,9300,4910],
    main: [10300,5030,13860,8150], bedTop: 6200, bath: [240,3510,1760,5900],
    entry: [2800,2810,4320,4860], hall: [2000,5010,5740,6030],
    rearBasic: [['발코니 2',6300,220,9200,1410]],
    utility: [9400,210,12030,1950], balcony: [10320,8510,12100,9770],
    spaces: [['팬트리 1',1930,3170,2640,4280],['팬트리 2',4540,3450,6350,4840],
      ['욕실 2',10810,3310,12160,4720],['파우더룸',12430,3670,13870,4770]],
    dress: [12430,1380,13870,3480], dressTop: 2260,
    rearExtra: [12320,1220,13850,1920],
  },
  '84A': {
    source: '216동 77쪽', x: [0,3185,6045,10455,14290], y: [0,1500,5205,8705,10305],
    outline: 'M0 3180H2240V3040H3500V3180H4100V1190H6320V-40H14530V10345H0Z',
    front: 9900, rear: [6650,290,9460,1910], kitchen: [6800,330,9450,5140],
    main: [10610,5330,14170,8500], bedTop: 6500, bath: [220,3960,1750,6250],
    entry: [1930,3300,3480,5180], hall: [1950,5360,6040,6340],
    rearBasic: [['발코니 2',6590,200,11990,1880]],
    utility: [9600,210,11980,1950], balcony: [10620,8900,12430,10130],
    spaces: [['팬트리 1',3580,3480,4210,4840],['팬트리 2',4360,3400,5110,5150],
      ['욕실 2',10660,2800,12110,4950],['파우더룸',12320,4090,14130,5050]],
    extra: [['팬트리 3',4370,1600,6400,3250]], basic: [['수납공간',4370,2790,6500,3240]],
    dress: [12320,310,14130,3820], dressTop: 1760,
    rearExtra: [12200,300,14130,1480], pantry: [4370,1600,6400,2270],
  },
  '84C': {
    source: '208동 77쪽', x: [0,3185,6045,10455,14290], y: [0,2675,6500,10000,11600],
    outline: 'M0 4910H3020V4350H4800V4550H6070V1340H7820V-40H12700V2650H14520V11640H0Z',
    front: 11200, rear: [10040,1780,12320,3760], kitchen: [7070,1780,9950,6460],
    main: [10610,6610,14170,9810], bedTop: 7840, bath: [260,5160,1840,7540],
    entry: [3280,4630,4780,6490], hall: [2020,6670,6040,7630],
    rearBasic: [['발코니 2',10020,240,12380,3600]],
    utility: [8600,200,12420,1480], balcony: [10620,10190,12470,11400],
    spaces: [['팬트리 1',4910,4770,5480,6110],['팬트리 2',5650,4810,6930,6460],
      ['욕실 2',10810,4110,12310,6400],['파우더룸',12550,5340,14140,6380]],
    extra: [['주방 조리대',10040,1760,12370,3780]],
    dress: [12550,2980,14140,5120], dressTop: 4350,
    rearExtra: [12550,2990,14140,4010],
  },
  '99': {
    source: '208동 77쪽', x: [0,3185,6645,11555,15590], y: [0,1530,5285,8885,10485],
    outline: 'M0 2710H2200V2550H3570V2750H4350V-50H15840V10540H0Z',
    front: 10070, rear: [4750,270,10560,1960], kitchen: [7540,350,10650,5210],
    main: [11740,5420,15400,8690], bedTop: 6610, bath: [240,4020,1760,6290],
    entry: [1960,2900,3450,5180], hall: [2000,5380,6570,6370],
    rearBasic: [['발코니 2',4660,220,12960,1960]],
    utility: [10810,210,13130,1990], balcony: [11720,9040,13660,10300],
    spaces: [['팬트리 1',3660,3090,4590,4830],['팬트리 2',4770,3190,6080,5160],
      ['욕실 2',11790,2800,13250,5110],['파우더룸',13430,3830,15430,5110]],
    extra: [['알파룸',4760,330,7260,2900]], dress: [13430,340,15430,3550],
    dressTop: 1750,
    rearExtra: [13430,320,15430,1390],
  },
  '113': {
    source: '202동 8쪽', x: [0,3185,6645,11755,15915,17900], y: [0,2725,5665,9365,10865],
    outline: 'M0 2980H2250V2780H3600V2990H5060V-50H14920V790H18130V10900H0Z',
    front: 10430, rear: [5360,300,11590,1470], kitchen: [7390,2960,12340,5500],
    main: [11940,5830,15750,9130], bedTop: 7010, bath: [230,4450,1750,6710],
    entry: [1950,3160,3450,5590], hall: [1990,5800,6620,6800],
    rearBasic: [['발코니 2',5330,240,11600,1360]],
    utility: [11900,250,14580,2000], balcony: [11930,9450,13780,10680],
    spaces: [['팬트리 1',3660,3370,4480,4870],['팬트리 2',4640,3390,6360,5540],
      ['욕실 2',13250,2470,14710,5490],['파우더룸',14950,4080,17720,5500]],
    extra: [['주방팬트리',5450,330,7040,2490],['조리대',7270,360,11500,2470],['침실 2',14950,1230,17720,3770]],
    basic: [['침실 2',14950,2210,17720,3770],['발코니 3',16050,9560,17720,10600]],
    dress: [16050,5850,17710,10400], dressTop: 5850,
    rearExtra: [14950,1230,17720,1860],
  },
}

function rect([x, y, r, b]) {
  return [[x,y],[r,y],[r,b],[x,b]]
}

function slabRooms(id, p, expanded) {
  const [_, a, b, c, d] = p.x
  const big = id === '113'
  const depth = p.y.at(-2)
  const bottom = expanded ? p.front : depth - 210
  const kitchen = [...p.kitchen]
  const dress = [...p.dress]
  if (!expanded) {
    if (id !== '84C') kitchen[1] = p.rear[3] + 360
    if (id==='99') kitchen[0] = 6330
    if (big) { kitchen[0] = 6650; kitchen[2] = 11600 }
    dress[1] = p.dressTop
    if (big) dress[3] = 9120
  }
  return [
    ['거실',b+120,p.main[1],c-120,bottom], ['주방',...kitchen],
    ['침실 1',...p.main], [big ? '침실 3' : '침실 2',id==='99'?3870:a+60,p.bedTop,b-110,bottom],
    [big ? '침실 4' : '침실 3',120,p.bedTop,a-60,bottom],
    ['현관',...p.entry], ['복도',...p.hall], ['욕실 1',...p.bath], ...(!expanded && id==='63'?[]:[['드레스룸',...dress]]),
    ...p.spaces.map(row=>!expanded && id==='63' && row[0]==='파우더룸' ? [row[0],11400,2650,12800,4000] : !expanded && id==='99' && row[0]==='팬트리 2' ? [row[0],4770,2400,6080,5160] : row),
    ...((expanded ? p.extra : p.basic) ?? []),
    ['실외기실',p.balcony[2]+150,depth+200,d-180,p.y.at(-1)-180],
    ...(expanded ? [['다용도실',...p.utility],['발코니',...p.balcony]]
      : [['발코니 1',120,depth+200,p.balcony[2],p.balcony[3]],...p.rearBasic]),
  ]
}

function slabZones(p) {
  return [
    ['거실·침실 쪽',true,[120,p.y.at(-1)-1500,p.x[3]-120,p.front]],
    ['주방 쪽',true,p.rear], ['안방 쪽',true,p.rearExtra],
    ...(p.x.length===6 ? [['드레스룸 쪽',true,[16050,9365,17720,10400]]] : []),
    ...(p.pantry ? [['팬트리 쪽',true,p.pantry]] : []),
    ['다용도실',false,p.utility],['발코니',false,p.balcony],
    ['실외기실',false,[p.balcony[2]+150,p.y.at(-2)+200,p.x[4]-180,p.y.at(-1)-180]],
  ]
}

function roomInfo([room, a, b, c, d]) {
  const points = rect([a,b,c,d])
  const area = squareMetres(points)
  const label = room === '주방' ? '주방 / 식당' : room
  return { room, label, points, x:(a+c)/2, y:(b+d)/2, width:c-a, height:d-b, area, pyeong:area*.3025,
    font: Math.min(room === '거실' ? 360 : 306, (c-a)/label.length*.78, (d-b)*.43) }
}

export function planTemplate(typeId, expanded, mirrored) {
  if (typeId === '84B') {
    // 기본형 A1-1207의 발코니 구간은 확장형 A2-1603과 치수선이 다르다.
    const x = expanded ? xAxes : [0, 3835, 7330, 8760, width]
    const y = expanded ? yAxes : [0, 2850, 5460, 7570, 10655, 14000, height]
    return { typeId, key:typeId, frame:towerFrame(expanded), width, height,
      xAxes: mirrored ? x.map(n=>width-n).reverse() : x, yAxes:y,
      rooms: roomsFor(expanded), electrical, zones: serviceZones, mirrored, expanded }
  }
  const key = typeId.split('-')[0]
  const ph = penthouses[key]
  const p = ph ?? slab[key]
  const rooms = (ph ? ph.rooms(expanded) : slabRooms(key,p,expanded)).map(roomInfo)
  if (ph && !expanded) {
    const front = p.zones.filter(([,convertible,[,y]]) => convertible && y > 8000)
    front.forEach(([, , box],i) => rooms.push(roomInfo(['발코니 '+(i===3?6:i+1), ...box])))
  }
  const zones = (ph ? ph.zones : slabZones(p)).map(([name,convertible,box]) => ({name,convertible,points:rect(box)}))
  const w = p.x.at(-1)
  return { typeId, key, expanded, mirrored, width:w, height:p.y.at(-1), rooms, zones, frame:(ph?penthouseFrames:slabFrames)[key]?.(expanded),
    xAxes: mirrored ? p.x.map(x=>w-x).reverse() : p.x, yAxes:p.y, spec:p,
    electrical: electricalFor(key) }
}

export function getPlan(typeId,expanded,mirrored,blocks,selection) {
  const plan=planTemplate(typeId,expanded,mirrored)
  plan.selection=normalizeOptions(typeId,expanded,selection)
  applyPaidOptions(plan,plan.selection)
  applyFreeOptions(plan)
  const result=alignRooms(plan,buildWalls(plan.frame,expanded?blocks:[]))
  result.installation=optionLayout(result)
  return result
}
