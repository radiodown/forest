// Run from the project root. --json also supplies exact values for printouts.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import complex from '../frontend/src/complex/complex.json' with { type: 'json' }
import { getPlan } from '../frontend/src/plan/catalog.js'
import { areaBasis, areaText, signedPercent } from '../frontend/src/plan/exclusiveArea.js'
import { wallBlocks } from '../frontend/src/plan/wallBlocks.js'

function measure(plan) {
  const { rooms, floorAreas } = plan
  const sum = rooms.reduce((n,r) => n + r.area, 0)
  assert.ok(Math.abs(floorAreas.total - sum) < 1e-8, plan.typeId)
  assert.ok(Math.abs(floorAreas.indoor + floorAreas.service - floorAreas.added - sum) < 1e-8)
  return floorAreas
}

const range = values => [Math.min(...values), Math.max(...values)]
const results = complex.unitTypes.map(({id,area}) => {
  const basic = getPlan(id, false, false)
  const {key,width,height} = basic
  const {inner,voidArea,excess,total,faces,innerDelta,delta,percent} = areaBasis(key, area)
  const raw = {inner,voidArea,excess,total,faces}
  const households = complex.buildings.reduce((n,b) => n + (b.householdsByType[id] ?? 0), 0)
  assert.ok(Number.isFinite(percent))
  const {paths,stacks} = JSON.parse(readFileSync(new URL('../frontend/src/plan/walls/'+key+'.json', import.meta.url)))
  const floors = Object.values(stacks).flat().map(([,,indices]) => {
    const blocks = wallBlocks(indices.map(i => paths[i]))
    const plan = getPlan(id, true, false, blocks)
    return measure(plan)
  })
  assert.ok(floors.length)
  return {id,area,width,height,households,raw,innerDelta,delta,percent,
    basic:measure(basic), bands:floors.length, indoor:range(floors.map(f=>f.indoor)),
    service:range(floors.map(f=>f.service))}
})

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(results))
} else {
  const mm = x => Math.round(x).toLocaleString('ko-KR')
  const dims = r => mm(r.width)+' × '+mm(r.height)
  const interval = values => [...new Set(values.map(x=>x.toFixed(2)))].join('–')
  const row = (...values) => console.log('| '+values.join(' | ')+' |')
  row('타입','공고 전용','원도 내부선','발코니 산입','원도 전용 추정','추정 − 공고','공고 대비')
  console.log('|---|---:|---:|---:|---:|---:|---:|')
  for (const {id,area,raw,delta,percent} of results) {
    row(id,area.toFixed(4),areaText(raw.inner),areaText(raw.excess),areaText(raw.total),
      areaText(delta,true),signedPercent(percent))
  }
  const mean = fn => results.reduce((s,r)=>s+fn(r),0) / results.length
  const max = results.reduce((a,b)=>Math.abs(a.percent)>=Math.abs(b.percent) ? a : b)
  const households = results.reduce((s,r)=>s+r.households,0)
  const weighted = results.reduce((s,r)=>s+r.households*Math.abs(r.percent),0) / households
  console.log('\n타입별 평균 절대오차율 '+mean(r=>Math.abs(r.percent)).toFixed(2)+'% · 최대 '+
    Math.abs(max.percent).toFixed(2)+'% ('+max.id+') · 평균 차이율 '+signedPercent(mean(r=>r.percent)))
  console.log('공고 초과 '+results.filter(r=>r.delta>0).length+'개 · 미달 '+results.filter(r=>r.delta<0).length+
    '개 · '+mm(households)+'세대 기준 가중 평균 절대오차율 '+weighted.toFixed(2)+'%')
  for (const r of results.filter(r=>r.innerDelta>0)) {
    console.log(r.id+' 타입은 발코니 산입 전에도 공고보다 '+areaText(r.innerDelta)+' ㎡ 큽니다.')
  }
  console.log()
  row('타입','원도 외곽','비확장 실내','비확장 서비스','확장 실내','확장 서비스','동·층 구간')
  console.log('|---|---:|---:|---:|---:|---:|---:|')
  for (const r of results) {
    row(r.id,dims(r),r.basic.indoor.toFixed(2),r.basic.service.toFixed(2),
      interval(r.indoor),interval(r.service),r.bands)
  }
  console.log('\n동·층 구간 합계 '+results.reduce((s,r)=>s+r.bands,0)+'개')
}
