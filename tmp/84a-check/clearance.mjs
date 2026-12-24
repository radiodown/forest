import {getPlan} from '../../frontend/src/plan/catalog.js'
import {buildModel} from '../../frontend/src/unit/model.js'
import {furniture,preset} from '../../frontend/src/unit/options.js'
import {wallBlocks} from '../../frontend/src/plan/wallBlocks.js'
import walls from '../../frontend/src/plan/walls/84A.json' with {type:'json'}
for (let e of [true,false]){
  let p=getPlan('84A',e,false)
  let m=buildModel(p)
  m.show({inside:true,layout:{shown:preset('showroom'),sizes:Object.fromEntries(furniture.map(f=>[f.id,f.max]))}})
  const obs=m.root.children.filter(x=>x.visible).flatMap(m=>m.userData.obstacles.map(r=>[m.name.split('/')[0],...r]))
  let ids=furniture.map(f=>f.id)
  const results={}
  const rooms=[]
  let count=0
  for(const [apt,bands] of Object.entries(walls.stacks)){
    for(let [first,pg,paths] of bands) {
      let plan=getPlan('84A',e,false,wallBlocks(paths.map(i=>walls.paths[i])))
      count++
      const rects=plan.geometry.solids.map(({box})=>['walls',...box])
      const fr=plan.fittings.map(f=>f.rings?.[0]).filter(Boolean)
      rects.push(...fr.map(r=>{const x=r.map(([x])=>x),z=r.map(([,z])=>z);return ['fixed',Math.min(...x),Math.min(...z),Math.max(...x)-Math.min(...x),Math.max(...z)-Math.min(...z)]}))
      for(const [a,x,z,w,d] of obs.filter(([id])=>ids.includes(id)||['fridge','air','shelves'].includes(id))){
        for(const [b,u,v,i,j] of [...rects,...obs.filter(([id])=>id!=='shell')]){
          if(a===b) continue
          let dx=Math.min(x+w,u+i)-Math.max(x,u),dz=Math.min(z+d,v+j)-Math.max(z,v)
          const key=a+' vs '+(b||'door')
          if(dx>.01&&dz>.01 && (!results[key]||dx*dz>results[key][0]))results[key]=[dx*dz,dx,dz,apt,first,[x,z,w,d],[u,v,i,j]]
        }
      }
      if(!e)break
    }
    if(!e)break
  }
  console.log(e,count,results)
  m.dispose()
}
