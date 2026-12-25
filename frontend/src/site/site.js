import { amenities, symbols } from './amenities.js'
import { labelRows } from './facilityData.js'

// A5-1019 / A5-1010 / A5-1001 use the same A3 points, increasing down the page.
// These are label anchors. The underlying paths come from tools/extract_site.py.
export const floors = {
  G: { title: '지상층', sheet: 'A5-1019', name: '동 배치와 옥외 시설', retail: 4, retailAccessible: 1 },
  B1: { title: '지하 1층', sheet: 'A5-1010', name: '생활 시설과 주차장', retail: 75, retailAccessible: 3,
    parking: [924, 499, 24, 141, 92, 255, 259], detail: [381, 306, 176, 112] },
  B2: { title: '지하 2층', sheet: 'A5-1001', name: '체육 시설과 주차장', retail: 0, retailAccessible: 0,
    parking: [1273, 1171, 38, 153, 49, 0, 0], detail: [408, 321, 142, 96] },
}

export const siteBox = [96, 240, 863, 395]
// Include the west crossing and the school parcels across from gate 1.
export const neighborhoodBox = [12, 173, 1031, 628]
export const parkingTypes = ['일반', '확장', '평행', '가족배려', '장애인전용', '전기차 완속', '전기차 과금형']
export const parkingCount = floor => floors[floor].parking.reduce((sum, n) => sum + n, 0)

export const categories = {
  gate: ['출입구', '#b64b27'], green: ['조경·산책', '#216847'],
  kids: ['보육·놀이', '#a34532'], sports: ['운동', '#1a6993'],
  life: ['생활·편의', '#6650a1'], office: ['관리·안내', '#825020'],
  club: ['주민공동시설', '#006c69'], ramp: ['층간 경사로', '#405c7d'],
  plant: ['설비', '#6d6278'],
  ...symbols,
}

// The number sits beside the corresponding wing, leaving the wall detail visible.
export const labels = {
  201:[324,564], 202:[372,564], 203:[544,564], 204:[646,572], 205:[763,572], 206:[881,572],
  207:[850,482], 208:[735,497], 209:[606,496], 210:[480,493], 211:[355,475], 212:[231,507],
  213:[163,414], 214:[237,346], 215:[295,416], 216:[516,422], 217:[649,416], 218:[776,415],
  219:[884,403], 220:[841,357], 221:[753,348], 222:[609,316], 223:[492,309], 224:[381,285],
  225:[301,291],
}

// Keep tower labels clear of accessible bays, chargers and storage even
// when those layers are hidden, so toggling them never moves a label.
const garageLabels = {
  B1: {
    201:[324,559], 202:[372,559], 204:[641,562], 205:[763,561], 206:[881,561],
    208:[729,497], 209:[595,505], 210:[483,493], 211:[355,471], 215:[295,426],
    216:[516,424], 219:[893,400],
  },
  B2: {
    202:[366,564], 203:[534,564], 205:[758,572], 206:[877,572], 208:[729,497],
    209:[603,494], 211:[355,471], 212:[231,503], 218:[768,415], 225:[301,288],
  },
}
export const buildingLabel = (floor, id) => garageLabels[floor]?.[id] ?? labels[id]
export const b1RampLabelShift = { R2: -2.5, R3: 2.5, R4: -2.5, R5: 2.5 }

export const facilities = [
  ...labelRows.flatMap(({floor,category,detail = false,rows})=>rows.map(([name,x,y,note,label = name,offset])=>
    ({id:floor+'-'+name,floor,category,name,x,y,note,label,offset,detail}))),
  ...amenities,
]

export const placesAt = (floor, detail) => facilities.filter(p =>
  p.floor === floor && (detail === undefined || p.detail === detail))

export function locate(place) {
  return { floor: place.floor, detail: place.detail || place.category === 'club', place }
}
