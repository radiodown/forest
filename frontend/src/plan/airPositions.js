import { airInstallation } from './optionsCatalog.js'

export function indoorUnits(plan) {
  const installation=airInstallation(plan.typeId,plan.selection??{})
  return (installation?.indoor??[]).flatMap(unit=>{
    // 171-P models the kitchen and dining room as one space. Its eighth
    // cassette is shown separately at the dining end of the catalog plan.
    if (plan.key==='171') {
      if (unit.space==='식당') return [{...unit,x:6130,z:4670}]
      if (unit.space==='주방') return [{...unit,space:'보조주방',x:6380,z:1660}]
    }
    const room=plan.rooms.find(item=>item.room===unit.space)
    return room ? [{...unit,x:room.x,z:room.y}] : []
  })
}
