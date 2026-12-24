import {getPlan} from '../frontend/src/plan/catalog.js'
import {buildModel} from '../frontend/src/unit/model.js'
import {roomViews,clearAt,roomAt,insideRing} from '../frontend/src/unit/movement.js'
import {modelTypes,shellOnly} from '../frontend/src/unit/types.js'
for(const id of modelTypes.filter(shellOnly)) for(const expanded of [true,false]){
 const p=getPlan(id,expanded,false),m=buildModel(p)
 m.show({inside:true})
 const poses=roomViews(p,m.obstacles)
 const bad=Object.entries(poses).filter(([name,[x,z]])=>!clearAt(x,z,m.obstacles)||roomAt(p,x,z)!==name)
 const badGeo=m.root.children.some(c=>!c.geometry.attributes.position.array.every(Number.isFinite))
 console.log(id,expanded,badGeo,bad.map(([name])=>name),p.geometry.openings.filter(o=>!o.exterior&&o.kind==='glass').map(o=>o.end-o.start))
 m.dispose()
}
