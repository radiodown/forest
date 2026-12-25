import complex from '../../../frontend/src/complex/complex.json' with {type:'json'}
import {getPlan} from '../../../frontend/src/plan/catalog.js'
import {readFileSync} from 'node:fs'
import {wallBlocks} from '../../../frontend/src/plan/wallBlocks.js'
import {buildWalls} from '../../../frontend/src/plan/wallGeometry.js'
let n=0, rooms=0,tiled=0,edges=0,configs=0
for(const {id} of complex.unitTypes){
 const row=[id]
 for (const expanded of [true,false]){
 const p=getPlan(id,expanded,false)
 const {solids,openings}=p.geometry
 row.push([solids.length,openings.filter(o=>o.kind==='door').length,openings.filter(o=>o.kind==='glass').length].join('/'))
 const t=p.rooms.filter(r=>r.tiled)
 tiled+=t.length
 rooms+=p.rooms.length
 edges+=t.flatMap(r=>r.rings).flat().length
 if(expanded){
 const {stacks,paths}=JSON.parse(readFileSync('frontend/src/plan/walls/'+p.key+'.json'))
 const ids=new Set([solids.map(s=>s.depth).join(',')])
 for(const [,,indices] of Object.values(stacks).flat()){
 const blocks=wallBlocks(indices.map(i=>paths[i]))
 ids.add(buildWalls(p.frame,blocks).solids.map(s=>s.depth).join(','))
 }
 configs+=ids.size
 }
 else configs++
 }
 console.log(...row)
}
console.log({rooms,tiled,edges,configs})
