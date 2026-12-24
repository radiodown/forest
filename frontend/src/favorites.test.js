import test from 'node:test'
import assert from 'node:assert/strict'
import { buildingTree, migrateFavorites } from './favorites.js'

const complex = {
  buildings: [
    { id: '202', typeIds: ['84A', '84B'] },
    { id: '203', typeIds: ['84A', '84C'] },
  ],
  unitTypes: ['84A', '84B', '84C'].map(id => ({ id })),
}
const savedTree = (...paths) => buildingTree(complex, new Set(paths), true)

test('같은 타입도 동과 3D·도면별로 독립적으로 저장한다', () => {
  const branches = savedTree('203/84A/plan', '202/84A/unit')
  assert.deepEqual(branches.map(item => item.building.id), ['202', '203'])
  assert.deepEqual(branches.flatMap(item => item.types.map(entry => [entry.path, entry.views])), [
    ['202/84A', ['unit']], ['203/84A', ['plan']],
  ])
  assert.deepEqual(savedTree(), [])
  assert.deepEqual(savedTree('202/84A/plan')[0].types[0].views, ['plan'])
})

test('동과 타입을 함께 저장해도 경로를 중복하지 않고 하위 항목을 보존한다', () => {
  const tree = savedTree('202', '202/84A', '202/84A/unit', '202/84A/plan')
  assert.equal(tree.length, 1)
  assert.deepEqual(tree[0].types.map(entry => entry.path), ['202/84A', '202/84B'])
  assert.deepEqual(tree[0].types[0].views, ['unit', 'plan'])
  assert.equal(tree[0].types[0].expanded, true)
  const typeOnly = savedTree('202/84A')[0].types
  assert.equal(typeOnly.length, 1)
  assert.deepEqual(typeOnly[0].views, ['unit', 'plan'])
})

test('기존 타입은 즐겨찾기한 동을 우선해 한 번만 옮긴다', () => {
  assert.deepEqual(migrateFavorites(complex.buildings, ['203'], ['84A', '84B', '84A']),
    ['203', '203/84A', '202/84B'])
  assert.deepEqual(migrateFavorites(complex.buildings, null, null), [])
})
