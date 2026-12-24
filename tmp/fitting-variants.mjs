import {readFileSync} from 'node:fs'
import {modelTypes,usesPlanProfile} from '../frontend/src/unit/types.js'
import {getPlan} from '../frontend/src/plan/catalog.js'
import {buildModel} from '../frontend/src/unit/model.js'
import {roomViews,roomAt,clearAt,viewpoints} from '../frontend/src/unit/movement.js'
import {wallBlocks} from '../frontend/src/plan/wallBlocks.js'
let total=0,views=0,failed=0
for(const type of [...modelTypes].sort((a,b)=>parseInt(a)-parseInt(b))){
  const {paths,stacks}=JSON.parse(readFileSync('./frontend/src/plan/walls/'+type.split('-')[0]+'.json'))
  const seen=new Set()
  const variants=[[false,[]],[true,[]]]
  for(const bands of Object.values(stacks))for (const [,,indices] of bands) variants.push([true,wallBlocks(indices.map(i=>paths[i]))])
  for (const [expanded,blocks] of variants){
    const p=getPlan(type,expanded,false,blocks),key=p.geometry.solids.map(s=>s.depth).join(',')
    if(seen.has(key)) continue
    seen.add(key)
    total++
    const m=buildModel(p)
    try {
      m.show({inside:true})
      const poses=usesPlanProfile(p.key)?roomViews(p,m.obstacles):viewpoints(expanded,p.key)
      for(const [name,[x,z]] of Object.entries(poses)){
        views++
        if(!clearAt(x,z,m.obstacles) || (usesPlanProfile(p.key)&&roomAt(p,x,z)!==name)) {console.log(type,expanded,name,x,z,'blocked');failed++}
      }
      for(const mesh of m.root.children)if(mesh.userData.obstacles.some(a=>!a.every(Number.isFinite)||a[2]<0||a[3]<0)){console.log(type,expanded,mesh.name,'box');failed++}
    } finally {m.dispose()}
  }
  console.log(type,seen.size)
}
console.log({total,views,failed})
