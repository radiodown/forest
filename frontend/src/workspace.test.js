import test from 'node:test'
import assert from 'node:assert/strict'
import { decorTab, initialWorkspace, recent3D, overview, planTab, settingsTab, site3D, unitTab, workspaceReducer, workspaceSnapshot } from './workspace.js'

const first = { id: '101' }
const second = { id: '103' }
const initial = initialWorkspace({ buildings: [first, second] })
const plan59 = planTab({ id: '59A', name: '59A' })
const plan84 = planTab({ id: '84A', name: '84A' })
const open = (state, tab) => workspaceReducer(state, { type: 'open', tab })
const close = (state, tab, scope) => workspaceReducer(state, { type: 'close', id: tab.id, scope })
const reload = (complex, state) => initialWorkspace(complex, JSON.parse(JSON.stringify(workspaceSnapshot(state))))

test('기존 단지 뷰를 2D로 복원하고 바로 옆에 3D를 한 번만 고정한다', () => {
  const complex = { buildings:[first], unitTypes:[{id:'59A', name:'59A'}] }
  const migrated = initialWorkspace(complex, {tabIds:['overview','plan-59A'], activeId:'overview'})
  assert.deepEqual(migrated.tabs.map(t=>t.name), ['단지 2D','단지 3D','59A 도면'])
  assert.equal(migrated.active, overview)
  const model = open(open(migrated,site3D),site3D)
  assert.deepEqual(model.tabs, [overview,site3D,plan59])
  assert.deepEqual(reload(complex,model),model)
  const settings = reload(complex,open(model,settingsTab))
  assert.equal(close(settings,settingsTab).active,site3D)
  assert.equal(workspaceReducer(model,{type:'building', building:second}).active,overview)
  const selected = workspaceReducer(model,{type:'building', building:second, keep3D:true})
  assert.equal(selected.active,site3D)
  assert.equal(selected.building,second)
  assert.equal(selected.tabs,model.tabs)
})

test('닫기 범위와 관계없이 단지 탭 두 개는 고정되고 3D가 선택된 상태도 유지된다', () => {
  const state = open(open(initial,plan59),site3D)
  for (const tab of state.tabs) {
    for (const scope of ['single','left','right','others','all']) {
      const result = close(state,tab,scope)
      assert.deepEqual(result.tabs.slice(0,2), [overview,site3D])
      assert.equal(result.active, site3D)
    }
  }
  assert.equal(close(state,site3D),state)
})

test('새로고침 후 탭 순서와 활성 탭, 선택한 동, 설정에서 돌아갈 탭을 복원한다', () => {
  const type = { id: '59A', name: '59A' }
  const complex = { buildings: [first, second], unitTypes: [type] }
  let state = workspaceReducer(initial, { type: 'building', building: second })
  state = open(open(open(state, plan59), unitTab(type)), plan59)
  assert.deepEqual(reload(complex, state), state)
  const restored = reload(complex, open(state, settingsTab))
  assert.equal(restored.active, settingsTab)
  assert.deepEqual(close(restored, settingsTab), state)
})

test('모든 탭을 닫고 새로고침해도 기본 도면이 다시 열리지 않는다', () => {
  const complex = {
    buildings: [{ id: '216', typeIds: ['84B'] }],
    unitTypes: [{ id: '84B', name: '84B' }],
  }
  const state = initialWorkspace(complex)
  assert.equal(state.active.id, 'plan-84B')
  const restored = reload(complex, close(state, state.active, 'all'))
  assert.deepEqual(restored.tabs, [overview,site3D])
  assert.equal(restored.active, overview)
  assert.deepEqual(initialWorkspace(complex, { tabIds: 'invalid' }), state)
})

test('저장된 중복 탭과 사라진 타입은 건너뛰고 최신 이름을 사용한다', () => {
  const type = { id: '59A', name: '새 이름' }
  const state = initialWorkspace({ buildings: [first], unitTypes: [type] }, {
    buildingId: second.id, tabIds: ['plan-59A', 'overview', 'plan-59A', 'plan-84A', null],
    activeId: 'plan-84A', returnTabId: 'plan-59A',
  })
  assert.deepEqual(state.tabs, [overview, site3D, planTab(type)])
  assert.equal(state.active, overview)
  assert.equal(state.returnTab, null)
  assert.equal(state.building, first)
})

test('216동 84B 기준 도면을 처음부터 한 탭으로 연다', () => {
  const building = { id: '216', typeIds: ['84A', '84B'] }
  const type = { id: '84B', name: '84B' }
  const state = initialWorkspace({ buildings: [first, building], unitTypes: [type] })
  assert.equal(state.building, building)
  assert.equal(state.active.id, 'plan-84B')
  assert.deepEqual(open(state, planTab(type)).tabs, [overview, site3D, planTab(type)])
  assert.equal(close(state, state.active).active, overview)
})

test('설정 탭을 다시 열어도 하나만 유지하고 닫으면 직전 탭으로 돌아간다', () => {
  let state = open(open(initial, plan59), plan84)
  state = open(state, plan59)
  state = open(open(state, settingsTab), settingsTab)
  assert.equal(state.tabs.length, 5)
  assert.equal(state.active, settingsTab)
  assert.equal(close(state, settingsTab).active, plan59)
  state = close(state, plan59)
  assert.equal(close(state, settingsTab).active, overview)
})

test('세대 타입과 도면은 동 선택과 관계없이 각각 탭 하나를 사용한다', () => {
  const type = { id: '59A', name: '59A' }
  let state = open(initial, unitTab(type))
  state = open(state, plan59)
  state = workspaceReducer(state, { type: 'building', building: second })
  state = open(state, unitTab(type))
  state = open(state, planTab(type))
  assert.deepEqual(state.tabs.map(tab => tab.id), ['overview', 'site-3d', 'unit-59A', 'plan-59A'])
  assert.ok(state.tabs.every(tab => !('building' in tab)))
  state = close(state, plan59)
  assert.equal(state.active.id, 'unit-59A')
  state = close(state, state.active)
  assert.equal(state.active, overview)
  assert.equal(state.building, second)
})

test('서로 다른 도면을 전환하고 닫으면 고정된 단지 뷰로 돌아간다', () => {
  let state = open(open(initial, plan59), plan84)
  assert.equal(state.active.name, '84A 도면')
  state = open(state, plan59)
  assert.equal(state.active.name, '59A 도면')
  state = close(state, plan84)
  assert.equal(state.active, plan59)
  state = close(state, plan59)
  assert.deepEqual(state.tabs, [overview, site3D])
  assert.equal(state.active, overview)
})

test('우클릭한 탭을 기준으로 양쪽 탭을 닫고 남은 활성 탭은 유지한다', () => {
  const state = open(open(open(initial, plan59), plan84), settingsTab)
  const left = close(state, plan84, 'left')
  assert.deepEqual(left.tabs, [overview, site3D, plan84, settingsTab])
  assert.equal(left.active, settingsTab)
  assert.equal(close(left, settingsTab).active, plan84)

  const right = close(state, plan84, 'right')
  assert.deepEqual(right.tabs, [overview, site3D, plan59, plan84])
  assert.equal(right.active, plan84)
  assert.equal(right.returnTab, null)
  assert.equal(close(open(state, plan59), plan84, 'right').active, plan59)
})

test('다른 탭 닫기는 고정 탭과 대상 탭만 남기고 설정의 복귀 탭을 갱신한다', () => {
  const state = open(open(open(initial, plan59), plan84), settingsTab)
  const plans = close(state, plan59, 'others')
  assert.deepEqual(plans.tabs, [overview, site3D, plan59])
  assert.equal(plans.active, plan59)
  const settings = close(state, settingsTab, 'others')
  assert.deepEqual(settings.tabs, [overview, site3D, settingsTab])
  assert.equal(close(settings, settingsTab).active, overview)
})

test('모두 닫아도 단지 뷰는 남고 대상이 없으면 상태가 바뀌지 않는다', () => {
  const state = open(open(initial, plan59), settingsTab)
  for (const target of [overview, site3D, plan59, settingsTab]) {
    const result = close(state, target, 'all')
    assert.deepEqual(result.tabs, [overview, site3D])
    assert.equal(result.active, overview)
    assert.equal(result.returnTab, null)
  }
  assert.equal(close(state, overview), state)
  assert.equal(close(state, plan59, 'left'), state)
  assert.equal(close(state, settingsTab, 'right'), state)
  assert.equal(close(state, plan84, 'others'), state)
  assert.equal(close(initial, overview, 'all'), initial)
})

test('최근에 본 3D 탭만 한도까지 불러 둔 채 유지하고 닫은 탭은 바로 내려놓는다', () => {
  const [unit59, unit84A, unit84B] = ['59A','84A','84B'].map(id => unitTab({ id, name:id }))
  let state = initial, loaded = []
  const step = (next, limit = 2) => {
    state = next
    loaded = recent3D(loaded, state, limit)
    return loaded
  }
  assert.deepEqual(step(state), [])
  assert.deepEqual(step(open(state, unit84A)), [unit84A.id])
  // Tabs without a 3D view neither count nor push one out.
  for (const tab of [plan84, unit59, overview, settingsTab]) assert.deepEqual(step(open(state, tab)), [unit84A.id])
  assert.deepEqual(step(open(state, site3D)), [site3D.id, unit84A.id])
  assert.deepEqual(step(open(state, unit84B)), [unit84B.id, site3D.id])
  // Settings lead back to the view they were opened from.
  assert.deepEqual(step(open(state, settingsTab)), [unit84B.id, site3D.id])
  assert.deepEqual(step(open(state, site3D)), [site3D.id, unit84B.id])
  assert.deepEqual(step(close(state, unit84B)), [site3D.id])
  assert.deepEqual(step(open(state, unit84A), 1), [unit84A.id])
})

test('한 번 본 3D 탭은 모두 기억하고 밀려난 탭은 다시 볼 때만 불러온다', () => {
  const [unit84A, unit84B] = ['84A','84B'].map(id => unitTab({ id, name:id }))
  let state = initial, opened = [], loaded = []
  const step = next => {
    state = next
    opened = recent3D(opened, state)
    loaded = recent3D(loaded, state, 2)
    return [opened, loaded]
  }
  for (const tab of [unit84A, unit84B]) step(open(state, tab))
  assert.deepEqual(step(open(state, site3D)), [[site3D.id, unit84B.id, unit84A.id], [site3D.id, unit84B.id]])
  // A place that becomes free does not load a view that nobody looks at.
  assert.deepEqual(step(close(state, unit84B)), [[site3D.id, unit84A.id], [site3D.id]])
  assert.deepEqual(step(open(state, unit84A)), [[unit84A.id, site3D.id], [unit84A.id, site3D.id]])
})

test('집꾸미기 탭은 하나만 열리고 새로고침해도 남으며 3D 보기로 센다', () => {
  const complex = { buildings: [first] }
  const state = open(open(open(initial, decorTab), overview), decorTab)
  assert.deepEqual(state.tabs, [overview, site3D, decorTab])
  assert.deepEqual(reload(complex, state).active, decorTab)
  assert.deepEqual(recent3D([site3D.id], state, 2), [decorTab.id, site3D.id])
  // It stays loaded behind the settings.
  assert.deepEqual(recent3D([decorTab.id], open(state, settingsTab), 1), [decorTab.id])
  assert.equal(close(state, decorTab).active, overview)
})
