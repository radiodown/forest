const viewKinds = ['unit', 'plan']

export function migrateFavorites(buildings, buildingIds, typeIds) {
  const saved = new Set(Array.isArray(buildingIds) ? buildingIds : [])
  for (const id of Array.isArray(typeIds) ? typeIds : []) {
    // Older type favorites did not record a building. Keep one copy in complex order.
    const matches = buildings.filter(item => item.typeIds.includes(id))
    const building = matches.find(item => saved.has(item.id)) ?? matches[0]
    if (building) saved.add(building.id + '/' + id)
  }
  return [...saved]
}

export function buildingTree(complex, favorites, favoritesOnly) {
  const branches = []
  for (const building of complex.buildings) {
    const allTypes = !favoritesOnly || favorites.has(building.id)
    const types = []
    for (const type of complex.unitTypes) {
      if (!building.typeIds.includes(type.id)) continue
      const path = building.id + '/' + type.id
      const savedViews = viewKinds.filter(kind => favorites.has(path + '/' + kind))
      const allViews = allTypes || favorites.has(path)
      if (!allViews && !savedViews.length) continue
      types.push({
        type, path,
        views: allViews ? viewKinds : savedViews,
        expanded: favoritesOnly && savedViews.length > 0,
      })
    }
    if (allTypes || types.length) branches.push({ building, types })
  }
  return branches
}
