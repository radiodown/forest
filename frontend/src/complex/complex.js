import source from './complex.json' with { type: 'json' }
import { placements } from './placements.js'

const { id, name } = source

const buildings = source.buildings.map(({ householdsByType, ...building }) => ({
  ...building,
  placements: placements.filter(row => row.buildingId === building.id),
  households: Object.values(householdsByType).reduce((sum, count) => sum + count, 0),
  typeIds: source.unitTypes.filter(type => householdsByType[type.id]).map(type => type.id),
}))

const unitTypes = source.unitTypes.map(type => ({
  ...type,
  households: source.buildings.reduce((sum, building) => sum + (building.householdsByType[type.id] ?? 0), 0),
}))

export const complex = { id, name, buildings, unitTypes }
