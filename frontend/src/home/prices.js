// 입주자모집 정정공고 (2025.10.29.) 8~10쪽 공급금액 계, 41쪽 발코니 확장금액.
// Like the option catalogue, all amounts are in thousands of won.
const balcony = {
  '63': 13000, '74': 15000, '84A': 17000, '84B': 17000, '84C': 17000,
  '99': 20000, '113': 23000, '152-P': 31000, '171-P': 34000, '192-P': 39000, '197-P': 40000,
}

const firstFloors = [1, 2, 3, 6, 11, 21]
const byFloor = {
  '63':  [422300, 436800, 451300, 461000, 470600, 485200],
  '74':  [500100, 517300, 534400, 545900, 557300, 574500],
  '84A': [569100, 588700, 608200, 621200, 634300, 653800],
  '84B': [564900, 584300, 603700, 616600, 629500, 648900],
  '84C': [576800, 596600, 616400, 629600, 642800, 662600],
  '99':  [665100, 687900, 710800, 726000, 741200, 764100],
  '113': [774100, 800700, 827300, 845000, 862700, 889300],
}
const penthouses = { '152-P': 1397700, '171-P': 1564300, '192-P': 1792000, '197-P': 1828600 }

// 정정공고 9~10쪽. 공급금액 계(천 원) → 건물분 부가가치세(원). 토지에는 부가세가 없다.
const buildingVat = {
  665100: 32455764, 687900: 33568366, 710800: 34685848, 726000: 35427582,
  741200: 36169317, 764100: 37286798, 787600: 38433559,
  774100: 37774781, 800700: 39072817, 827300: 40370852, 845000: 41234582,
  862700: 42098313, 889300: 43396348, 916600: 44728542,
  1397700: 68205415, 1564300: 76335216, 1792000: 87446594, 1828600: 89232612,
}

export function saleVat(sale) {
  return buildingVat[sale] ?? 0
}

// These lines have separate 11~20 and 21+ rows. Some also have a penthouse.
const upperFloors = {
  '84B': { lines: ['213-3'], prices: [648900, 668900] },
  '99':  { lines: ['212-5', '212-6'], prices: [764100, 787600] },
  '113': { lines: ['201-1', '201-2', '202-5', '202-6', '213-4'], prices: [889300, 916600] },
}

function salePrice({ typeId, buildingId, line, floor }) {
  if (Object.hasOwn(penthouses, typeId)) return penthouses[typeId]
  const upper = upperFloors[typeId]
  if (floor >= 11 && upper?.lines.includes(buildingId + '-' + line)) {
    return upper.prices[floor >= 21 ? 1 : 0]
  }
  return byFloor[typeId]?.[firstFloors.findLastIndex(first => floor >= first)] ?? null
}

export function homePrices(home, expanded, options) {
  const sale = salePrice(home)
  const expansion = expanded ? balcony[home.typeId] ?? null : 0
  return {
    sale, expansion,
    total: (sale ?? 0) + (expansion ?? 0) + options.total,
    partial: sale === null || expansion === null || options.partial,
  }
}
