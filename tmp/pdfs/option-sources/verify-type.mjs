import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { optionSections, optionSource } from '../../../frontend/src/plan/optionsCatalog.js'
import { getPlan } from '../../../frontend/src/plan/catalog.js'
import { indoorUnits } from '../../../frontend/src/plan/airPositions.js'
import { buildModel } from '../../../frontend/src/unit/model.js'
import { finishes } from '../../../frontend/src/unit/finishes.js'

const typeId=process.argv[2]
const sections=optionSections(typeId)
const prices=new Set()
for (const entry of [false,true]) for (const kitchen of [false,true]) {
  for (const bedroom of [undefined,'storage']) for (const dress of [undefined,'wrap']) {
    for (const {groups} of optionSections(typeId,{entry,kitchen,bedroom,dress})) {
      for (const {choices} of groups) for (const {price} of choices) if (price>0) prices.add(price)
    }
  }
}
const {page}=optionSource(typeId)
const rows=readFileSync(new URL('price-rows-'+page+'.txt',import.meta.url),'utf8').trim().split('\n')
const source=new Set(rows.map(row=>Number(row.trim().split(/\s+/)[1].replaceAll(',',''))))
const missing=[...source].filter(price=>!prices.has(price))
const extra=[...prices].filter(price=>!source.has(price))
assert.deepEqual({missing,extra},{missing:[],extra:[]})

const features={entry:true,kitchen:true,bedroom:'storage',floor:'misty',worktop:'ceramic',
  air:'2-0',cooktop:'white',powder:'standing',wardrobeMove:true}
const plan=getPlan(typeId,true,false,[],features)
assert.deepEqual(getPlan(typeId,false,false,[],features).selection,{})
assert.equal(finishes(plan).wood[3],'미스티 그레이')
assert.ok(indoorUnits(plan).every(u=>u.room && u.model.startsWith('RNQ')))
assert.equal(indoorUnits(plan).length,optionSections(typeId,plan.selection).at(-1).groups[0].choices
  .find(choice=>choice.id===plan.selection.air).label.match(/ (\d)대/)[1]*1)
assert.deepEqual(getPlan(typeId,true,true,[],features).frame,plan.frame)
const model=buildModel(plan)
try {
  model.show({inside:true,layout:{shown:{},sizes:{}}})
  assert.ok(model.root.getObjectByName('air/roof').visible)
  assert.ok(model.root.getObjectByName('kitchen/base').visible)
  if (plan.selection.powder && plan.fittings.some(({item})=>item[5]==='powder'))
    assert.ok(model.root.getObjectByName('powder/base').visible)
} finally { model.dispose() }
console.log(typeId,sections.reduce((n,{groups})=>n+groups.length,0),'groups',rows.length,'priced rows matched')
