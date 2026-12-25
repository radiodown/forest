import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Raycaster, Vector3 } from 'three'
import { getPlan } from '../plan/catalog.js'
import { socketSpecs } from '../plan/model.js'
import { paidOptions } from '../plan/paidOptions.js'
import { wallBlocks } from '../plan/wallBlocks.js'
import { buildModel } from './model.js'
import { roomAt } from './movement.js'
import { preset } from './options.js'
import { powerPoints, powerView } from './powerPoints.js'
import { modelTypes } from './types.js'

const counts={'63':26,'74':26,'84A':27,'84B':27,'84C':26,'99':28,'113':31,
  '152-P':38,'171-P':26,'192-P':33,'197-P':33}

for (const id of modelTypes) {
  test(id+' 확장·비확장형 전기 설비의 벽면, 높이, 실내 시야',()=>{
    const layouts=[[true],[false]]
    // The enlarged pantry in 99 adds a front over two outlet positions.
    if (id==='99') layouts.push([true,{kitchen:true}])
    for (const [expanded,selection] of layouts) {
      const plan=getPlan(id,expanded,!expanded,[],selection)
      const model=buildModel(plan)
      try {
        const {root,sockets}=model
        // Only the expanded 99 plan has the alpha room's two terminals.
        assert.equal(sockets.length,id==='99' && !expanded?26:counts[id])
        if (expanded && plan.electrical)
          assert.deepEqual(sockets.map(p=>p.kind),Object.values(plan.electrical).flat().map(p=>p.kind))
        assert.equal(sockets.filter(p=>p.kind==='panel').length,1)
        assert.ok(sockets.some(p=>p.room==='거실' && p.kind==='multimedia'))
        const layout={shown:preset('basic',plan.key)}
        model.show({inside:true,layout})
        assert.ok(root.getObjectByName('electrical/bidetCord')?.visible)
        model.show({inside:true,layout:{...layout,powerOnly:true}})
        root.updateMatrixWorld(true)
        const visible=root.children.filter(m=>m.visible)
        const world=(x,y,z)=>new Vector3(plan.mirrored?plan.width-x:x,y,z)
        for (const point of sockets) {
          const {face,u,width,kind,room,x,z,elevation}=point
          const label=[id,expanded,room,kind].join(' ')
          assert.ok(!face.rail && !face.threshold && u-width/2>=face.start && u+width/2<=face.end,label)
          const probe=face.axis+face.side*200
          assert.equal(roomAt(plan,face.vertical?probe:u,face.vertical?u:probe),room,label)
          if (socketSpecs[kind].height) assert.equal(elevation,socketSpecs[kind].height,label)
          const eye=powerView(plan,point,model.obstacles)
          assert.ok(eye,label)
          const from=world(eye.x,eye.y,eye.z)
          const direction=world(x,elevation,z).sub(from).normalize()
          const hit=new Raycaster(from,direction).intersectObjects(visible,false)[0]
          assert.ok(hit?.object.name.startsWith('electrical/'),label+' '+hit?.object.name)
        }
      } finally { model.dispose() }
    }
  })
}

test('동·층별 벽 두께와 유상 옵션이 달라져도 각 설비를 벽에 배치할 수 있다',()=>{
  for (const id of modelTypes) {
    const key=id.split('-')[0]
    const data=JSON.parse(readFileSync(new URL('../plan/walls/'+key+'.json',import.meta.url),'utf8'))
    function check(plan) {
      const points=powerPoints(plan)
      assert.equal(points.length,counts[id],id+' '+JSON.stringify(plan.paid))
      for (const point of points) assert.ok(powerView(plan,point,[]),id+' '+point.room+' '+point.kind)
    }
    for (const bands of Object.values(data.stacks)) for (const [,,paths] of bands)
      check(getPlan(id,true,true,wallBlocks(paths.map(i=>data.paths[i]))))
    let choices=[{}]
    for (const group of paidOptions(id)) {
      const values=group.choices?.map(([v])=>v) ?? [true]
      choices=choices.flatMap(o=>[o,...values.map(v=>({...o,[group.id]:v}))])
    }
    for (const choice of choices) check(getPlan(id,true,false,[],choice))
  }
})

test('벽 절단, 가구 및 전기 표시 설정에 따라 기기와 전원 코드를 함께 표시한다',()=>{
  const model=buildModel(getPlan('84A',true,false))
  const visible=level=>model.root.getObjectByName('electrical/'+level).visible
  const shown=preset('basic','84A')
  const layout={shown}
  try {
    model.show({layout})
    assert.ok(visible('base') && !visible('upper'))
    assert.equal(model.root.getObjectByName('electrical/washerCord'),undefined)
    assert.ok(visible('bidetCord'))
    model.show({layout:{...layout,powerOnly:true},inside:true})
    assert.ok(visible('base') && visible('upper'))
    assert.ok(!visible('bidetCord'))
    model.show({layout:{...layout,shown:{...shown,bath:false}},inside:true})
    assert.ok(!visible('bidetCord'))
    model.show({layout:{...layout,shown:{...shown,electrical:false}},inside:true})
    for (const mesh of model.root.children.filter(m=>m.name.startsWith('electrical/'))) {
      assert.equal(mesh.visible,false)
      assert.deepEqual(mesh.userData.obstacles,[])
    }
    model.show({layout,inside:true})
    assert.ok(visible('bidetCord') && visible('upper'))
  } finally { model.dispose() }
})
