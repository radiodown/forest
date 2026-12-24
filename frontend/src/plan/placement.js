export function resolveHome(complex, typeId, saved = {}, preferredBuilding) {
  const choices = complex.buildings.flatMap(b => b.placements.filter(p => p.typeId === typeId))
  const buildingId = preferredBuilding ?? saved.buildingId
  const stack = choices.find(p => p.buildingId === buildingId && p.line === saved.line)
    ?? choices.find(p => p.buildingId === buildingId) ?? choices[0]
  if (!stack) return null
  const floor = Math.max(stack.firstFloor, Math.min(stack.lastFloor, Number.isInteger(saved.floor) ? saved.floor : 3))
  return { ...stack, floor, number: floor * 100 + stack.line }
}
