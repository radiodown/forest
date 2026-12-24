import { airInstallation } from './optionsCatalog.js'
import { roomAt } from './pointInRoom.js'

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
    if (!room) return []
    const width=unit.model.includes('K2')?760:1040
    const {x,y}=room
    const offsets=unit.space==='거실'?[1320,1050,800,-850]:[-780,780,-550,550]
    const fits=dz=>[-1,1].every(i=>[-1,1].every(j=>
      roomAt(plan,x+i*width/2,y+dz+j*155)===unit.space))
    const dz=offsets.find(fits)??0
    return [{...unit,x,z:y+dz}]
  })
}
