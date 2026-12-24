import assert from 'node:assert/strict'
import test from 'node:test'
import { getPlan } from './catalog.js'
import { spans } from './checkRegions.js'
import { drawingDatum } from './drawingDatum.js'
import { areaBasis } from './exclusiveArea.js'
import { serviceOverlay } from './floorRegions.js'

// Points on the former inside faces, in printed dimensions (mm).
// Test from both sides inside continuous rooms, including the short returns.
const commonPH = {
  top: [[8000,1690],[34000,1945]],
  bottom: [[9000,9175],[16500,9175],[33500,9175]],
}
const faces = {
  '84B': {right:[[6025,1600],[7235,4300],[8570,9000],[7140,12000]],
    top:[[6500,3040]],bottom:[[7600,10460],[5600,13810]]},
  '63': {top:[[8000,1790],[12000,2685]],bottom:[[6600,7410]]},
  '74': {top:[[8000,1795],[13000,2280]],bottom:[[6900,8275]]},
  '84A': {top:[[5000,2690],[8000,2265],[13000,1685]],bottom:[[7600,8615]]},
  '84C': {top:[[13000,4365]],right:[[9655,2500]],bottom:[[7600,9910]]},
  '99': {top:[[6200,2345],[9000,2345],[14000,1720]],bottom:[[8000,8795]]},
  '113': {top:[[6000,1685],[8500,1685],[16000,2150]],bottom:[[8000,9175],[17000,9175]]},
  '152-P': {top:[[5600,1570],[22000,2265],[27700,2265]],right:[[6975,2200]],
    bottom:[[6100,8615],[14200,8615],[24000,8615]]},
  '171-P': {top:[[6000,1690],[10300,2120],[22000,1690],[30000,2350]],
    bottom:[[6000,8795],[15000,8795],[26000,8795]]},
  '192-P': {top:[...commonPH.top,[49000,3625]],bottom:[...commonPH.bottom,[46000,9120]]},
  '197-P': {...commonPH,right:[[49560,4400],[49510,6000]]},
}

const directions = {top:[0,-1],bottom:[0,1],right:[1,0]}
const inside = (rings,x,y) => spans(rings,y).some(([l,r])=>x>=l && x<r)

test('84C 기본형 주방 자리의 확장형 다용도실은 미확장 바닥에만 포함된다',()=>{
  const plan=getPlan('84C',true,false)
  const [dx,dy]=drawingDatum(plan.key,true)
  const utility=plan.rooms.find(r=>r.room==='다용도실')
  assert.ok(inside(areaBasis(plan.key).rings,9000,900))
  assert.ok(inside(utility.rings,9000+dx,900+dy))
  const {kept,floor}=serviceOverlay(plan)
  assert.equal(kept.split(utility.path).length-1,1)
  assert.ok(!floor.includes(utility.path))
})

for (const [id,runs] of Object.entries(faces)) {
  test(id+' 확장 바닥에서 원도 내부선과 서비스 면적 경계가 맞닿는다',()=>{
    const plan=getPlan(id,true,false)
    const [dx,dy]=drawingDatum(plan.key,true)
    const [outline]=areaBasis(plan.key).rings
    const {limitsPath,floor}=serviceOverlay(plan)
    const limits=limitsPath.split('M').slice(1).map(d=>
      d.match(/-?[\d.]+/g).slice(0,4).map((v,i)=>Number(v)-(i%2?dy:dx)))
    for (const [l,t,r,b] of limits) {
      assert.ok(l<r && t<b)
      const cuts=[t,b,...outline.map(p=>p[1]).filter(y=>t<y&&y<b)].sort((a,b)=>a-b)
      for (let i=1;i<cuts.length;i++) {
        if (cuts[i]===cuts[i-1]) continue
        for (const [x,a] of spans([outline],(cuts[i]+cuts[i-1])/2))
          assert.ok(x>=r || a<=l,'실내 편입분과 원도 내부선 중복')
      }
    }
    for (const [side,points] of Object.entries(runs)) for (const [x,y] of points) {
      const [u,v]=directions[side]
      for (const step of [-1,1]) {
        const a=x+step*u, b=y+step*v
        const room=plan.rooms.find(r=>inside(r.rings,a+dx,b+dy))
        assert.ok(room && floor.includes(room.path),'확장 실내 바닥 누락 '+[a,b])
        assert.equal(inside([outline],a,b),step<0)
        const hits=limits.filter(([l,t,r,bottom])=>l<=a && a<r && t<=b && b<bottom)
        assert.equal(hits.length,step>0?1:0,'편입 경계 오류 '+[a,b])
      }
    }
    assert.equal(serviceOverlay(getPlan(id,true,true)).limitsPath,limitsPath)
    assert.equal(serviceOverlay(getPlan(id,false,false)).limitsPath,undefined)
  })
}
