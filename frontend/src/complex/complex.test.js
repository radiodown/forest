import assert from 'node:assert/strict'
import test from 'node:test'
import { complex } from './complex.js'

// https://unjeong-ipark.kr/contents/sub03_02.html
// https://unjeong-ipark.kr/contents/sub04_01.html
test('운정 아이파크 포레스트 동호배치도와 타입별 공급 세대 수가 일치한다', () => {
  const { buildings, unitTypes } = complex
  assert.deepEqual(buildings.map(item => item.id), Array.from({ length: 25 }, (_, i) => String(201 + i)))
  assert.equal(buildings.reduce((sum, item) => sum + item.households, 0), 3250)
  assert.deepEqual(buildings[0].typeIds, ['113'])
  assert.deepEqual(buildings.find(item => item.id === '214').typeIds, ['84A', '84C', '113', '192-P'])

  const type = unitTypes.find(item => item.id === '84B')
  assert.deepEqual([type.area, type.supplyArea, type.contractArea], [84.8855, 111.1943, 178.7931])
  assert.deepEqual(Object.fromEntries(unitTypes.map(item => [item.id, item.households])), {
    '63': 243, '74': 294, '84A': 1300, '84B': 311, '84C': 286, '99': 415, '113': 394,
    '152-P': 1, '171-P': 3, '192-P': 1, '197-P': 2,
  })
})
