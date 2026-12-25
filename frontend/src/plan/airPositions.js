import { airInstallation } from './optionsCatalog.js'
import { roomAt } from './pointInRoom.js'
import { ceilingTrays } from './ceilingLayout.js'

const length=model=>model.includes('K2')?760:1040

export function indoorUnits(plan,trays=ceilingTrays(plan)) {
  const installation=airInstallation(plan.typeId,plan.selection??{})
  return (installation?.indoor??[]).flatMap(unit=>{
    if (unit.space==='거실') {
      const {x,z,d}=trays[0]
      return [{...unit,x,z:z+d/2+400}]
    }
    // Run parallel to the dining recess between its edge and the tall
    // cabinets. These units stay in place when only lighting changes.
    if (unit.space==='주방') {
      if (plan.key==='113') return [{...unit,x:11070,z:3930,vertical:true}]
      if (plan.key==='192'||plan.key==='197') return [{...unit,x:32120,z:3530,vertical:true}]
    }
    // 171-P models the kitchen and dining room as one space. Its eighth
    // cassette is shown separately at the dining end of the catalog plan.
    if (plan.key==='171') {
      if (unit.space==='식당') return [{...unit,x:6130,z:4670}]
      if (unit.space==='주방') return [{...unit,space:'보조주방',x:6380,z:1660}]
    }
    const room=plan.rooms.find(item=>item.room===unit.space)
    if (!room) return []
    const width=length(unit.model)
    const {x,y}=room
    const offsets=[-780,780,-550,550]
    const fits=dz=>[-1,1].every(i=>[-1,1].every(j=>
      roomAt(plan,x+i*width/2,y+dz+j*155)===unit.space))
    const dz=offsets.find(fits)??0
    return [{...unit,x,z:y+dz}]
  }).map(unit=>{
    const span=length(unit.model)
    return {...unit,w:unit.vertical?304:span,d:unit.vertical?span:304}
  })
}
