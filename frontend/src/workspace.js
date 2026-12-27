import { hasModel } from './unit/types.js'

// Keep the original id so saved workspaces open their existing map in 2D.
export const overview = { id: 'overview', name: '단지 2D', pinned: true, hash: '#site' }
export const site3D = { id: 'site-3d', name: '단지 3D', pinned: true, hash: '#site-3d' }
export const siteTabs = [overview, site3D]
export const myHomeTab = { id: 'my-home', name: '내집', kind: 'home', hash: '#my-home' }
export const decorTab = { id: 'decor', name: '집꾸미기', kind: 'decor', hash: '#decor' }
export const settingsTab = { id: 'settings', name: '화면 설정', kind: 'settings' }
const isPanel = tab => tab.kind === 'settings' || tab.kind === 'home'

export function unitTab(type) {
  return { id: 'unit-' + type.id, kind: 'unit', typeId: type.id, name: type.name + ' 3D' }
}

export function planTab(type) {
  return { id: 'plan-' + type.id, kind: 'plan', typeId: type.id, name: type.name + ' 도면' }
}

export function workspaceSnapshot({ building, tabs, active, returnTab }) {
  return {
    buildingId: building.id,
    tabIds: tabs.map(tab => tab.id),
    activeId: active.id,
    returnTabId: returnTab?.id ?? null,
  }
}

export function initialWorkspace(complex, saved) {
  const reference = complex.buildings.find(item => item.id === '216' && item.typeIds?.includes('84B'))
  const building = reference ?? complex.buildings[0]
  if (Array.isArray(saved?.tabIds) && saved.tabIds.includes(overview.id)) {
    const available = [settingsTab, myHomeTab, decorTab, ...(complex.unitTypes ?? []).flatMap(type => [unitTab(type), planTab(type)])]
    const byId = new Map(available.map(tab => [tab.id, tab]))
    const tabs = [...siteTabs]
    for (const id of new Set(saved.tabIds)) {
      if (byId.has(id)) tabs.push(byId.get(id))
    }
    const active = tabs.find(tab => tab.id === saved.activeId) ?? overview
    const previous = tabs.find(tab => tab.id === saved.returnTabId && !isPanel(tab))
    return {
      building: complex.buildings.find(item => item.id === saved.buildingId) ?? building,
      tabs,
      active,
      returnTab: isPanel(active) ? previous ?? overview : null,
    }
  }
  const type = reference && complex.unitTypes.find(item => item.id === '84B')
  const plan = type && planTab(type)
  return {
    building,
    tabs: plan ? [...siteTabs, plan] : [...siteTabs],
    active: plan ?? overview,
  }
}

export function remainingTabs(tabs, id, scope = 'single') {
  const target = tabs.findIndex(tab => tab.id === id)
  if (target < 0) return tabs
  return tabs.filter((tab, index) => {
    if (tab.pinned) return true
    switch (scope) {
      case 'single': return index !== target
      case 'others': return index === target
      case 'left': return index >= target
      case 'right': return index <= target
      case 'all': return false
      default: return true
    }
  })
}

// The open tabs whose 3D view has been shown, the last one first. With a
// limit, an older one comes back only when it is shown again. `before` is the
// previous result.
export function recent3D(before, { tabs, active, returnTab }, limit) {
  const shown = (returnTab ?? active).id
  const open = tabs.filter(tab => tab.id === site3D.id || tab.kind === 'decor' || (tab.kind === 'unit' && hasModel(tab.typeId))).map(tab => tab.id)
  return [shown, ...before.filter(id => id !== shown)].filter(id => open.includes(id)).slice(0, limit)
}

export function workspaceReducer(state, action) {
  switch (action.type) {
    case 'building':
      return { ...state, building: action.building, active: action.keep3D ? site3D : overview, returnTab: null }
    case 'open': {
      const { tab } = action
      const exists = state.tabs.some(item => item.id === tab.id)
      return {
        ...state,
        tabs: exists ? state.tabs : [...state.tabs, tab],
        active: tab,
        returnTab: isPanel(tab) ? state.returnTab ?? state.active : null,
      }
    }
    case 'close': {
      const tabs = remainingTabs(state.tabs, action.id, action.scope)
      if (tabs.length === state.tabs.length) return state
      const kept = item => tabs.some(tab => tab.id === item?.id)
      if (kept(state.active)) {
        const returnTab = state.returnTab && !kept(state.returnTab) ? overview : state.returnTab
        return { ...state, tabs, returnTab }
      }
      const index = state.tabs.findIndex(tab => tab.id === action.id)
      // Closing the last document returns to the site plan.
      const previous = tabs[index - 1]
      const active = action.scope === 'all' ? overview
        : tabs.find(tab => tab.id === action.id) ?? state.returnTab ?? tabs[index]
          ?? (previous?.pinned ? overview : previous)
      return { ...state, tabs, active, returnTab: isPanel(active) ? overview : null }
    }
    default:
      return state
  }
}
