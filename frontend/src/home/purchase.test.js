import assert from 'node:assert/strict'
import test from 'node:test'
import complex from '../../../backend/src/complex.json' with { type: 'json' }
import { placements } from '../../../backend/src/placements.js'
import { contractFor, homesIn, restoreContract } from './contract.js'
import { homePrices, saleVat } from './prices.js'
import { acquisitionRate, defaults, housingBond, purchaseEstimate, purchaseSettings, stampDuty } from './purchase.js'

const basic = { sale: 603700, expansion: 17000, total: 620700 }

test('모든 분양가에 공고상 건물 부가세와 전용면적 구간을 적용한다', () => {
  const areas = new Map(complex.unitTypes.map(type => [type.id, type.area]))
  const homes = homesIn({ placements })
  for (const home of homes) {
    const prices = homePrices(home, false, { total: 0, partial: false })
    const area = areas.get(home.typeId)
    const estimate = purchaseEstimate(prices, area)
    assert.equal(saleVat(prices.sale) > 0, area > 85)
    assert.equal(estimate.taxes.rural > 0, area > 85)
    assert.equal(estimate.contract, estimate.base + estimate.vat)
    assert.ok(Number.isSafeInteger(estimate.total) && estimate.total > estimate.contract)
  }
  assert.equal(saleVat(787600), 38433559)
  assert.equal(saleVat(916600), 44728542)
  assert.equal(saleVat(1828600), 89232612)
})

test('일반세율의 6억·9억 경계와 0.01%p 반올림, 주택 수별 중과', () => {
  const amounts = [600000000, 600749999, 600750000, 650000000, 750000000, 900000000, 900000001]
  assert.deepEqual(amounts.map(base => acquisitionRate(base, 1, false)), [100, 100, 101, 133, 200, 300, 300])
  assert.deepEqual([1, 2, 3, 4].map(n => acquisitionRate(750000000, n, false)), [200, 200, 800, 1200])
  assert.deepEqual([1, 2, 3, 4].map(n => acquisitionRate(750000000, n, true)), [200, 800, 1200, 1200])
})

test('공급가액으로 과세표준을 계산하고 부가세가 포함된 계약 금액에 실제 추가 자금만 더한다', () => {
  const result = purchaseEstimate(basic, 84.8855, { discount: 10 })
  assert.equal(result.base, 619154545)
  assert.equal(result.contract, 620700000)
  assert.equal(result.taxes.acquisition, 6996440)
  assert.equal(result.taxes.education, 699640)
  assert.equal(result.taxes.rural, 0)
  assert.equal(result.stamp, 85000)
  assert.equal(result.bond.face, 16100000)
  assert.equal(result.bond.cash, 1610000)
  assert.equal(result.total, 620700000 + 6996440 + 699640 + 85000 + 18000 + 1610000)
  const held = purchaseEstimate(basic, 84.8855, { hold: true })
  assert.equal(held.total - result.total, 16100000 - 1610000)
  const large = purchaseEstimate({ sale: 665100, expansion: 20000, total: 665100 + 20000 + 1500 }, 99)
  assert.equal(large.base, 665100000 - 32455764 + Math.round(21500000 / 1.1))
})

test('전용 85㎡ 초과의 농어촌특별세와 생애최초 감면, 중과 시 교육세', () => {
  const taxes = (area, opts) => purchaseEstimate(basic, area, { taxBase: 600000000, ...opts }).taxes
  assert.equal(taxes(85, { firstHome: true }).rural, 0)
  assert.deepEqual(taxes(99, { firstHome: true }), {
    acquisition: 4000000, education: 400000, rural: 1600000, canReduce: true, rate: 100, reduction: 2000000,
  })
  assert.equal(taxes(99, { taxBase: 1200000001, firstHome: true }).reduction, 0)
  assert.equal(taxes(99, { homes: 3, firstHome: true }).reduction, 0)
  assert.equal(taxes(99, { homes: 3 }).rural, 3600000)
  assert.equal(taxes(99, { homes: 4 }).rural, 6000000)
  assert.equal(taxes(84, { homes: 4 }).education, 2400000)
})

test('파주시 채권 매입액은 각 소유자의 지분별 구간과 만원 단위 반올림을 적용한다', () => {
  const bands = [19999999, 20000000, 50000000, 100000000, 160000000, 260000000, 600000000]
  assert.deepEqual(bands.map(base => housingBond(base, defaults).owners[0].perThousand), [0, 13, 14, 16, 18, 21, 26])
  assert.equal(housingBond(20500000, defaults).face, 270000)
  assert.equal(housingBond(25000000, defaults).face, 330000)
  const joint = housingBond(600000000, { ...defaults, joint: true, share: 75, discount: 10 })
  assert.deepEqual(joint.owners.map(item => item.face), [9450000, 2400000])
  assert.equal(joint.cash, 1185000)
  assert.equal(purchaseEstimate(basic, 84, { bondBase: 600000000, joint: true }).bond.face, 12600000)
})

test('계약서별 인지세 구간, 등기 방식과 사용자 입력값 우선 적용', () => {
  const amounts = [10000000, 10000001, 30000000, 30000001, 50000001, 100000001, 1000000001]
  assert.deepEqual(amounts.map(stampDuty), [0, 20000, 20000, 40000, 70000, 150000, 350000])
  const opts = { taxBase: 600000000, bondBase: 300000000, stamp: 0, discount: 0, filing: 10000, extra: 123456 }
  const result = purchaseEstimate(basic, 84, opts)
  assert.equal(result.bond.face, 6300000)
  assert.equal(result.additional, 6600000 + 10000 + 123456)
  const changed = purchaseEstimate({ ...basic, total: 635700 }, 84, opts)
  assert.equal(changed.autoStamp, 95000)
  assert.equal(changed.additional, result.additional)
  assert.equal(changed.total, result.total + 15000000)
})

test('기존 저장 형식과 호환하고 자동 계산값과 유효하지 않은 입력을 저장하지 않는다', () => {
  const building = { id: '216', placements: placements.filter(p => p.buildingId === '216') }
  const home = homesIn(building)[0]
  assert.deepEqual(purchaseSettings({ ...defaults, extra: -1, taxBase: 'bad', bondBase: 0, discount: 200, unknown: 1 }), {})
  const costs = { joint: true, share: 25, filing: 15000, discount: 10.1234, extra: 330000 }
  const record = contractFor(home, { costs })
  assert.deepEqual(restoreContract({ buildings: [building] }, JSON.parse(JSON.stringify(record))).costs, costs)
  assert.deepEqual(contractFor(home, { costs: defaults }), contractFor(home))
})
