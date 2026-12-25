import { readFileSync } from 'node:fs'
import complex from '../../../frontend/src/complex/complex.json' with { type:'json' }
import { getPlan } from '../../../frontend/src/plan/catalog.js'
import { checkRegions } from '../../../frontend/src/plan/checkRegions.js'
import { wallBlocks } from '../../../frontend/src/plan/wallBlocks.js'

for (const {id} of complex.unitTypes) {
  const key=id.split('-')[0]
  const {paths,stacks}=JSON.parse(readFileSync(new URL(
    '../../../frontend/src/plan/walls/'+key+'.json',import.meta.url),'utf8'))
  const families=new Map()
  for (const items of Object.values(stacks)) for (const [,,indices] of items) {
    const fingerprint=indices.join()
    if (!families.has(fingerprint)) families.set(fingerprint,wallBlocks(indices.map(i=>paths[i])))
  }
  const combined={entry:true,kitchen:true,wardrobeMove:true,cooktop:'white',air:'2-0'}
  const selections=id==='113'
    ? ['multi','wrap','split'].map(dress=>({...combined,dress,powder:'standing'}))
    : [{...combined,bedroom:'storage',dress:true,dress4:true},{...combined,bedroom:'closet',powder:'standing'}]
  let checked=0
  for (const blocks of families.values()) for (const selection of selections) {
    checkRegions(getPlan(id,true,false,blocks,selection))
    checked++
  }
  console.log(id,checked,'floor wall and option combinations')
}
