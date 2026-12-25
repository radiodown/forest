import test from 'node:test'
import assert from 'node:assert/strict'
import { placements } from '../complex/placements.js'
import { amenities, heights } from './amenities.js'
import { annualDirectMinutes, daylightProfile, entrances, destinations, facade, gaps, metres, nearby,
  outlook, outlines, parkingNear, shadowPath, sunAt, sunlight, walk } from './siteMetrics.js'
import b1 from './cad/B1.json' with {type:'json'}
import b2 from './cad/B2.json' with {type:'json'}
import { locate } from './site.js'

const towers=Object.keys(outlines)
const subset=(floor,kind)=>amenities.filter(p=>p.floor===floor && p.category===kind)

test('추가 시설의 층·수량과 추정 구분이 원도 및 대조 결과와 일치한다',()=>{
  const counts={
    G:{door:90, pilotis:64, bins:25, racks:15, lift:6, stair:12, pickup:6, inlet:20, outlet:20},
    B1:{door:84, mail:59, electricRoom:25, lift:5, stair:8, inlet:20, outlet:20,
      waste:4, loading:4, moto:3, vehicle:4},
    B2:{door:90,lift:3,inlet:20,outlet:20,tank:5},
  }
  for (const [floor,expected] of Object.entries(counts)) {
    for (const [category,n] of Object.entries(expected)) {
      const points=subset(floor,category)
      assert.equal(points.length,n,floor+category)
      assert.equal(new Set(points.map(p=>[p.x,p.y].join(','))).size,n)
      for (const point of points) {
        assert.equal(Boolean(point.estimated),['bins','racks','mail'].includes(category))
        assert.ok(point.layer && !locate(point).detail)
      }
    }
  }
  for (const [floor,key] of [['G','bins'],['G','pilotis'],['B1','mail'],['B1','electricRoom']]) {
    assert.deepEqual(new Set(subset(floor,key).map(p=>p.tower)),new Set(towers))
  }
  assert.equal(subset('B1','waste').filter(p=>p.name.includes('근린생활')).length,3)
})

test('모든 동의 출입구에서 12개 지상 목적지까지 연결되며 최단 경로가 자동으로 선택된다',()=>{
  assert.equal(destinations.length,12)
  for (const id of towers) {
    const doors=entrances(id,'G')
    for (const stop of destinations) {
      const auto=walk(id,stop)
      const choices=doors.map(({index,x,y})=>{
        const route=walk(id,stop,index)
        assert.deepEqual(route.path[0],[x,y])
        let d=0
        for(let i=1;i<route.path.length;i++){
          const [a,b]=route.path[i-1], [u,v]=route.path[i]
          d+=Math.hypot(u-a,v-b)
        }
        assert.ok(Math.abs(route.distance-d*metres)<1e-6)
        return route.distance
      })
      assert.equal(auto.distance,Math.min(...choices))
      assert.ok(auto.distance>0 && auto.distance<1000)
    }
  }
})

test('동간 거리는 외곽선 간 최단거리이며 출발 동을 바꾸어도 같다',()=>{
  const pairs=Object.fromEntries(towers.map(id=>[id,gaps(id)]))
  for (const id of towers) {
    assert.equal(pairs[id].length,24)
    for(const [i,item] of pairs[id].entries()) {
      assert.ok(item.id!==id && item.distance>0)
      if(i) assert.ok(pairs[id][i-1].distance<=item.distance)
      const inverse=pairs[item.id].find(r=>r.id===id)
      assert.ok(Math.abs(item.distance-inverse.distance)<1e-6)
    }
    assert.equal(nearby(id).length,6)
    assert.ok(nearby(id).every(item=>Number.isFinite(item.distance) && item.distance>=0))
  }
  assert.equal(pairs[201][0].id,'202')
  assert.equal(pairs[201][0].distance.toFixed(1),'5.1')
})

test('211동 201호는 210동 모서리 대신 정면 외벽까지 재고 왼쪽 216동도 함께 보여 준다',()=>{
  const row=placements.find(p=>p.buildingId==='211' && p.line===1)
  const view=outlook(row,2)
  assert.equal(view.hit.id,'210')
  assert.equal(view.hit.distance.toFixed(1),'89.9')
  assert.deepEqual(view.path,[view.origin,[503.08,463]])
  assert.deepEqual(view.sides.map(t=>t.id),['216'])
  assert.ok(view.sides[0].angle<0)
  assert.equal(view.sides[0].distance.toFixed(1),'103.8')
  assert.equal(view.halfAngle,45)
  assert.equal(view.range,120)
})

test('정면이 비어도 옆 동은 남고 높은 층에서는 앞동 너머까지 보인다',()=>{
  const row=placements.find(p=>p.buildingId==='209' && p.line===4)
  const low=outlook(row,1), high=outlook(row,29)
  assert.equal(low.hit.id,'204')
  assert.equal(high.hit,undefined)
  assert.deepEqual(high.sides.map(t=>t.id),['203'])
  const west=placements.find(p=>p.buildingId==='212' && p.line===4)
  assert.equal(outlook(west,1).hit.id,'202')
  const far=outlook(west,29)
  assert.equal(far.hit.id,'203')
  assert.ok(far.hit.distance>120)
  assert.equal(far.range,far.hit.distance)
})

test('3,250세대의 거실 방향과 층별 정면 시선은 유한하며 동 단면 높이를 참조한다',()=>{
  assert.deepEqual(Object.keys(heights),towers)
  assert.equal(heights[201],57.4)
  assert.equal(heights[210],83.4)
  let homes=0
  for (const row of placements) {
    const f=facade(row)
    assert.ok(f.origin.every(Number.isFinite))
    assert.deepEqual(f.direction,row.orientation.azimuth===122?[1,0]:[0,1])
    for(let floor=row.firstFloor;floor<=row.lastFloor;floor++){
      const result=outlook(row,floor)
      assert.ok(result.path.flat().every(Number.isFinite))
      const seen=new Set([row.buildingId,result.hit?.id])
      for (const side of result.sides) {
        assert.ok(!seen.has(side.id))
        seen.add(side.id)
        assert.ok(side.distance>0 && side.distance<=result.range)
        assert.ok(side.angle && Math.abs(side.angle)<=result.halfAngle)
      }
      for (const [x,y] of result.edge) {
        const u=x-f.origin[0], v=y-f.origin[1]
        assert.ok(Math.hypot(u,v)*metres<=result.range+1e-8)
        assert.ok(f.direction[0] ? u>=Math.abs(v)-1e-8 : v>=Math.abs(u)-1e-8)
      }
      if(result.hit) assert.ok(result.hit.distance>0 && result.hit.id!==row.buildingId)
      homes++
    }
  }
  assert.equal(homes,3250)
})

test('한국 시각의 태양 고도, 방위, 밤과 계절에 따른 그림자가 구분된다',()=>{
  const summer=sunAt('2028-06-21',755), winter=sunAt('2028-12-21',750)
  assert.ok(summer.altitude>75 && summer.altitude<77)
  assert.ok(winter.altitude>28 && winter.altitude<30)
  assert.ok(Math.abs(winter.azimuth-180)<2)
  assert.ok(sunAt('2028-03-20',540).azimuth<180 && sunAt('2028-03-20',960).azimuth>180)
  assert.equal(shadowPath(sunAt('2028-06-21',0)),'')
  assert.notEqual(shadowPath(winter),shadowPath(summer))
  assert.doesNotMatch(shadowPath(winter),/NaN|Infinity/)
  const row=placements.find(p=>p.buildingId==='216' && p.line===1)
  assert.equal(sunlight(row,2,'2026-12-24',720).blocker.id,'209')
  assert.equal(sunlight(row,29,'2026-12-24',720).blocker,undefined)
  assert.ok(sunlight(row,2,'2026-12-24',60).night)
})

test('일조 시간대는 일출부터 일몰까지 이어지며 층별 직사광 합계와 연속 구간을 계산한다',()=>{
  const row=placements.find(p=>p.buildingId==='216' && p.line===1)
  const date='2026-12-24'
  const low=daylightProfile(row,2,date), high=daylightProfile(row,29,date)
  assert.equal(low.segments[0].start,low.sunrise)
  assert.equal(low.segments.at(-1).end,low.sunset)
  assert.ok(sunAt(date,low.sunrise-1).altitude<=0 && sunAt(date,low.sunrise).altitude>0)
  assert.ok(sunAt(date,low.sunset-1).altitude>0 && sunAt(date,low.sunset).altitude<=0)
  assert.ok(low.segments.every((part,i)=>i===0 || part.start===low.segments[i-1].end))
  assert.equal(low.directMinutes,50)
  assert.equal(low.longestMinutes,40)
  assert.ok(high.directMinutes>low.directMinutes)
  assert.ok(annualDirectMinutes(row,29,2028)>annualDirectMinutes(row,2,2028))
})

test('주차 반경에 포함된 도형은 출입구가 여러 개여도 한 번만 세고 B2 충전기는 표시하지 않는다',()=>{
  for(const [floor,cad,total,accessible] of [['B1',b1,2267,95],['B2',b2,2684,49]]) {
    const all=parkingNear('216',floor,cad,1000)
    assert.equal(all.available,total)
    assert.equal(all.accessible,accessible)
    assert.equal(all.charging,floor==='B1'?255:0)
    assert.equal(all.electric,floor==='B1'?259:0)
    for(const id of towers) {
      const combined=parkingNear(id,floor,cad,50)
      const unique=new Set()
      for(const {index} of entrances(id,floor)) {
        const one=parkingNear(id,floor,cad,50,index)
        one.stalls.split('Z').filter(Boolean).forEach(path=>unique.add(path))
      }
      assert.equal(combined.available,unique.size)
      assert.equal(Boolean(combined.closest),floor==='B1')
      assert.ok(combined.available<=parkingNear(id,floor,cad,75).available)
    }
  }
})
