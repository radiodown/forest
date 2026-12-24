import { normalizeOptions } from '../plan/optionsCatalog.js'
import { purchaseSettings } from './purchase.js'

// Use actual occupied floors. The top unit on a line can have a different type.
export function homesIn(building) {
  return building.placements.flatMap(stack =>
    Array.from({ length: stack.lastFloor - stack.firstFloor + 1 }, (_, index) => {
      const floor = stack.firstFloor + index
      return { ...stack, floor, number: floor * 100 + stack.line }
    })).sort((a, b) => a.number - b.number)
}

export function sameHome(a, b) {
  return Boolean(a && b && a.buildingId === b.buildingId && a.number === b.number)
}

export function contractFor(home, values = {}) {
  const { buildingId, number, typeId } = home
  const expanded = values.expanded !== false
  const costs = purchaseSettings(values.costs)
  return {
    buildingId, number, expanded,
    selection: normalizeOptions(typeId, expanded, values.selection),
    ...(Object.keys(costs).length ? { costs } : {}),
    memo: typeof values.memo === 'string' ? values.memo : '',
  }
}

export function restoreContract(complex, record) {
  const building = complex.buildings.find(item => item.id === record?.buildingId)
  const home = building && homesIn(building).find(item => item.number === record.number)
  return home ? contractFor(home, record) : null
}

// The two viewers share experiments by type, except for an exact contract or preview address.
export function viewerSettings(home, saved, preview, byType) {
  if (sameHome(home, preview)) return preview
  if (sameHome(home, saved)) return saved
  return byType[home.typeId] ?? {}
}
