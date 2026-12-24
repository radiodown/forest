import assert from 'node:assert/strict'
import test from 'node:test'
import { placements } from '../../../backend/src/placements.js'
import { optionQuote } from '../plan/optionsCatalog.js'
import { initialWorkspace, myHomeTab, settingsTab, workspaceReducer, workspaceSnapshot } from '../workspace.js'
import { contractFor, homesIn, restoreContract, viewerSettings } from './contract.js'
import { homePrices } from './prices.js'

const buildings = [...new Set(placements.map(p => p.buildingId))].map(id => ({
  id, placements: placements.filter(p => p.buildingId === id),
}))
const units = buildings.flatMap(homesIn)
const at = (id, number) => units.find(home => home.buildingId === id && home.number === number)
const noOptions = { total: 0, partial: false }

test('동별 실제 호수만 층 순서로 제공하고 펜트하우스의 타입을 구분한다', () => {
  assert.equal(units.length, 3250)
  for (const b of buildings) {
    const list = homesIn(b)
    assert.ok(list.every((h, i) => !i || h.number > list[i - 1].number))
  }
  assert.equal(at('207', 201), undefined)
  assert.equal(at('207', 301).typeId, '74')
  assert.equal(at('212', 2806).typeId, '99')
  assert.equal(at('212', 2906).typeId, '171-P')
  assert.equal(at('212', 2905), undefined)
})

test('공고의 공급세대수와 공급금액을 곱해 합산한 타입별 분양가와 확장비가 일치한다 (천 원)', () => {
  const sums = {}
  let balconies = 0
  for (const home of units) {
    const prices = homePrices(home, true, noOptions)
    assert.equal(prices.partial, false)
    assert.equal(prices.total, prices.sale + prices.expansion)
    sums[home.typeId] = (sums[home.typeId] ?? 0) + prices.sale
    balconies += prices.expansion
  }
  assert.deepEqual(sums, {
    '63': 113418100, '74': 163302300, '84A': 820765200, '84B': 194737500, '84C': 183055400,
    '99': 306676800, '113': 337250000, '152-P': 1397700, '171-P': 4692900,
    '192-P': 1792000, '197-P': 3657200,
  })
  assert.equal(balconies, 57432000)
})

test('같은 타입의 일부 라인에 11층과 21층부터 다른 분양가를 적용한다', () => {
  const sale = (id, number) => homePrices(at(id, number), true, noOptions).sale
  assert.equal(sale('213', 1003), 616600)
  assert.equal(sale('213', 1103), 648900)
  assert.equal(sale('216', 1104), 629500)
  assert.equal(sale('213', 2103), 668900)
  assert.equal(sale('212', 2005), 764100)
  assert.equal(sale('212', 2105), 787600)
  assert.equal(sale('213', 2104), 916600)
  assert.equal(sale('213', 2102), 889300)
  assert.equal(sale('213', 2902), 1828600)
})

test('유상·무상·가격표 미기재 항목을 구분하고 조합별 금액을 다시 계산한다', () => {
  const home = at('207', 1801)
  const quote = optionQuote(home.typeId, { entry: true, kitchen: true, hall: true, powder: 'standing' })
  assert.deepEqual(quote.selected.map(item => item.price), [2450, 6200, 0, null])
  assert.equal(quote.total, 8650)
  assert.deepEqual(homePrices(home, true, quote), { sale: 557300, expansion: 15000, total: 580950, partial: true })
  const priced = optionQuote(home.typeId, { entry: true, hall: true })
  assert.equal(priced.total, 2450 + 3110)
  assert.equal(priced.partial, false)
  assert.deepEqual(homePrices(home, false, noOptions), { sale: 557300, expansion: 0, total: 557300, partial: false })
})

test('저장할 때와 복원할 때 동·호수와 옵션 조합을 검증한다', () => {
  const restore = record => restoreContract({ buildings }, record)
  for (const invalid of [null, {}, { buildingId: '207', number: 201 }, { buildingId: '404', number: 101 }]) {
    assert.equal(restore(invalid), null)
  }
  const home = at('212', 2806)
  const data = { selection: { kitchen: true, air: '2-0', unknown: true }, memo: '계약 메모' }
  const saved = contractFor(home, data)
  assert.deepEqual(saved, {
    buildingId: '212', number: 2806, expanded: true, selection: { kitchen: true, air: '2-1' }, memo: '계약 메모',
  })
  assert.deepEqual(restore(JSON.parse(JSON.stringify(saved))), saved)
  assert.deepEqual(restore({ ...saved, selection: data.selection, typeId: '84B' }), saved)
  assert.deepEqual(restore({ ...saved, expanded: false, memo: [] }).selection, {})
})

test('도면과 3D의 임시 선택은 계약 기록이나 같은 타입의 다른 세대에 적용되지 않는다', () => {
  const home = at('216', 304)
  const saved = contractFor(home, { selection: { entry: true } })
  const preview = contractFor(home, { expanded: false })
  const byType = { '84B': { selection: { kitchen: true } } }
  assert.equal(viewerSettings(home, saved, preview, byType), preview)
  assert.equal(viewerSettings(home, saved, null, byType), saved)
  assert.equal(viewerSettings(at('216', 404), saved, preview, byType), byType['84B'])
  assert.equal(viewerSettings(at('215', 304), saved, preview, byType), byType['84B'])
})

test('내집 탭은 한 번만 열리고 새로고침 뒤 닫으면 보고 있던 탭으로 돌아간다', () => {
  const complex = { buildings: [{ id: '216', typeIds: ['84B'] }], unitTypes: [{ id: '84B', name: '84B' }] }
  const start = initialWorkspace(complex)
  let state = start
  for (const tab of [myHomeTab, settingsTab, myHomeTab]) {
    state = workspaceReducer(state, { type: 'open', tab })
  }
  const restored = initialWorkspace(complex, workspaceSnapshot(state))
  assert.equal(restored.active, myHomeTab)
  assert.equal(restored.tabs.filter(tab => tab.id === myHomeTab.id).length, 1)
  assert.deepEqual(workspaceReducer(restored, { type: 'close', id: myHomeTab.id }).active, start.active)
})
