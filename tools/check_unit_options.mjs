// node tools/check_unit_options.mjs [first building] [last building]
// Exercise the real stack and floor selector in building order. Build each
// different 3D wall band once. Repeated floors reuse exactly the same model.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { placements } from '../backend/src/placements.js'
import { getPlan } from '../frontend/src/plan/catalog.js'
import { wallBlocks } from '../frontend/src/plan/wallBlocks.js'
import { checkRegions } from '../frontend/src/plan/checkRegions.js'
import { airInstallation } from '../frontend/src/plan/optionsCatalog.js'
import { wallPanel } from '../frontend/src/plan/optionLayout.js'
import { buildModel } from '../frontend/src/unit/model.js'
import { clearAt, planViews, kitchenView } from '../frontend/src/unit/movement.js'
import { preset } from '../frontend/src/unit/options.js'
import { roomFaces } from '../frontend/src/unit/roomSurfaces.js'

const start=Number(process.argv[2]??201),end=Number(process.argv[3]??225)
assert.ok(201<=start && start<=end && end<=225)
const sheets=new Map()
let total=0,models=0
for (let building=start;building<=end;building++) {
  const types=new Set()
  let homes=0,bands=0
  for (const stack of placements.filter(p=>+p.buildingId===building)) {
    const {typeId:id,line,firstFloor,lastFloor,mirrored}=stack
    types.add(id)
    const key=id.split('-')[0]
    if (!sheets.has(id)) sheets.set(id,JSON.parse(readFileSync(
      new URL('../frontend/src/plan/walls/'+key+'.json',import.meta.url),'utf8')))
    const {paths,stacks}=sheets.get(id)
    const rows=stacks[building+'-'+line]
    const selected={
      entry:true,bedroom:'storage',dress:id==='113'?'multi':true,dress4:true,wardrobeMove:true,
      kitchen:true,entryFinish:true,hall:true,living:true,worktop:'ceramic',floor:'misty',
      fridge:'collectionTrio',dishwasher:'die6',cooktop:'white',hood:true,tap:true,bowl:true,
      lightLiving:id==='113'||id.endsWith('-P')?'livingKitchen':'living',lightBedroom:true,
      lightBath:true,downlight:true,air:'3-0',ventilation:true,curtains:'full',closer:true,
      bidet:true,fan:true,windows:'full',
    }
    let previous
    for (let floor=firstFloor;floor<=lastFloor;floor++) {
      const address=building+'동 '+(100*floor+line)+'호 '+id
      try {
        const row=rows.findLast(([from])=>from<=floor)
        assert.ok(row,'벽 도면')
        const blocks=wallBlocks(row[2].map(i=>paths[i]))
        const p=getPlan(id,true,mirrored,blocks,selected)
        const {fridge,dishwasher,entries,air,ceiling,glazing}=p.installation
        assert.equal(fridge.length,3)
        assert.equal(dishwasher?.width,600,'식기세척기')
        assert.equal(entries.length,['192','197'].includes(key)?2:1,'현관')
        assert.equal(air.length,airInstallation(id,p.selection).indoor.length,'에어컨')
        const n=k=>ceiling.filter(c=>c.kind===k).length
        assert.equal(n('cove'),selected.lightLiving==='living'?1:2,'간접등')
        assert.equal(n('amber'),p.rooms.filter(r=>/^(침실 [1-4]|멀티룸|스터디룸|알파룸)$/.test(r.room)).length,'앰버등')
        for (const kind of ['sensor','fan'])
          assert.equal(n(kind),p.rooms.filter(r=>r.room.startsWith('욕실')).length,kind)
        assert.ok(glazing.some(g=>g.track && g.room==='거실') && glazing.some(g=>g.upgrade),'창호')
        homes++
        if (row===previous) continue
        previous=row
        checkRegions(p)
        const panels=roomFaces(p).map(face=>wallPanel(p,face))
        assert.ok(panels.includes('entrySheet') && panels.includes('hall') && panels.includes('living'),'벽 마감')
        const layout=getPlan(id,true,mirrored,blocks,{
          kitchen:true,entry:true,dress:selected.dress,dress4:true,bedroom:'storage',wardrobeMove:true,
        })
        assert.deepEqual(p.floorAreas,layout.floorAreas)
        const m=buildModel(p)
        try {
          m.show({inside:true,layout:{shown:preset('basic',key),sizes:{}}})
          const poses=planViews(p,m.obstacles)
          const feature=kitchenView(p)
          if (feature) poses[feature.name]=feature.pose
          for (const [room,[x,z]] of Object.entries(poses))
            assert.ok(clearAt(x,z,m.obstacles),room+' 시점 충돌')
          for (const mesh of m.root.children) {
            assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite),mesh.name)
          }
          assert.equal(m.root.scale.x,mirrored?-1:1)
          m.show({inside:false})
          assert.ok(!m.root.getObjectByName('shell/roof').visible)
        } finally { m.dispose() }
        bands++
      } catch (e) { throw new Error(address+' '+e.message,{cause:e}) }
    }
  }
  console.log([building,homes,bands,[...types].join(' · ')].join(' | '))
  total+=homes
  models+=bands
}
if (start===201 && end===225) assert.equal(total,3250)
console.log(total+'세대 / '+models+'개 층별 모델')
