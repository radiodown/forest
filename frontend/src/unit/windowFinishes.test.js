import assert from 'node:assert/strict'
import test from 'node:test'
import { getPlan } from '../plan/catalog.js'
import { roomAt } from '../plan/pointInRoom.js'
import { barePVC, finishes, windowFinish, windowSwatches } from './finishes.js'
import { batch } from './geometry.js'
import { finish } from './materials.js'
import { cut } from './structure.js'
import { modelTypes } from './types.js'
import { windowBay } from './windowBay.js'

test('창틀 견본은 각 타입의 시트와 실제 시공 범위에 따라 단창과 시스템창을 구분한다',()=>{
  for (const id of modelTypes) for (const expanded of [false,true]) {
    for (const windows of expanded?[undefined,'living','full']:[undefined]) {
      const plan=getPlan(id,expanded,false,[],{windows})
      const f=finishes(plan)
      const code=['63','74','84A','84B','84C'].includes(id)?'YQ2906-G3':'YQ4801-L8'
      assert.equal(f.window[3],code,id)
      assert.equal(f.window[1],'windowPVC')
      assert.equal(f.turningDoor[3],code)
      if (id.startsWith('84')) assert.equal(f.roomDoor[3],'P1MK5T')
      const swatches=windowSwatches(plan,f).map(([,paint])=>paint)
      assert.ok(swatches.includes(f.window))
      assert.equal(swatches.includes(barePVC),expanded,id)
      assert.equal(swatches.length,1+Number(expanded)+Number(!!windows),id)
      for (const {opening,upgrade,room} of plan.installation.glazing) {
        if (!upgrade) continue
        const paint=windowFinish(f,opening,room,true)
        assert.ok(swatches.includes(paint))
        assert.equal(paint[2],-1)
        assert.notEqual(paint,barePVC)
      }
    }
  }
})

// Check the geometry before it is merged into the shell. A film on the sill
// or on a reverse track would otherwise be hard to distinguish from the jamb.
test('창짝과 창턱의 실제 재질, 세로틀과 가로틀의 결 방향, 유상 선택 후 남는 기본 시트 검사',()=>{
  for (const [id,windows] of [['84A'],['84B'],['113'],['84A','living'],['84B','full']]) {
    const plan=getPlan(id,true,id==='84B',[],{windows})
    const f=finishes(plan)
    for (const o of plan.geometry.openings.filter(o=>['glass','grille'].includes(o.kind))) {
      const {vertical,axis,start,end,depth,exterior}=o
      const at=(start+end)/2
      let room,side
      for (const sign of [-1,1]) {
        const n=axis+sign*(depth/2+3)
        const adjacent=vertical?roomAt(plan,n,at):roomAt(plan,at,n)
        if (adjacent && (!room || room.includes('발코니'))) {room=adjacent;side=sign}
      }
      const layers={base:batch(),upper:batch(),glass:batch(),slice:batch()}
      const bay=windowBay(layers,o,plan,f,cut,{room,side})
      const upgrade=plan.installation.glazing.some(g=>g.opening===o && g.upgrade)
      const plain=exterior && /발코니|다용도실/.test(room)
      const wrapped=o.kind==='glass' && !upgrade && !plain
      const axes=new Set()
      let hasPVC=false, hasBare=false
      for (const group of [layers.base,layers.upper,...(bay?.sashes??[]).map(s=>s.frame)]) {
        if (group.empty) continue
        const mesh=group.mesh()
        const {surface,swatch,position,normal,uv,uv1}=mesh.geometry.attributes
        for (let i=0;i<surface.count;i++) {
          assert.notEqual(surface.getX(i),finish.sheet)
          if (surface.getX(i)!==finish.windowPVC) continue
          hasPVC=true
          if (swatch.getX(i)<0) {hasBare=true;continue}
          assert.equal(swatch.getX(i),f.window[2])
          const facing=normal.getComponent(i,vertical?0:2)*side
          if (facing<-.99) assert.equal(uv1.getX(i),-1)
          if (facing>.99) assert.ok(uv1.getX(i)>=0)
          const length=uv.getY(i)*2500
          if (Math.abs(length-position.getY(i))<.01) axes.add('post')
          else {
            assert.ok(Math.abs(length-position.getComponent(i,vertical?2:0))<.01)
            axes.add('rail')
          }
        }
        mesh.geometry.dispose()
      }
      const context=[id,room,windows].join(' ')
      assert.equal(hasPVC,o.kind==='glass',context)
      assert.equal(axes.size,wrapped?2:0,context)
      if (bay?.outer || plain || upgrade) assert.ok(hasBare,context)
    }
  }
})
