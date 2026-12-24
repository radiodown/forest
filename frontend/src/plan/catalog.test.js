import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import complex from '../../../backend/src/complex.json' with { type: 'json' }
import { placements } from '../../../backend/src/placements.js'
import { checkRegions } from './checkRegions.js'
import { getPlan } from './catalog.js'
import { socketCounts, visibleSymbols } from './model.js'
import { resolveHome } from './placement.js'
import { wallBlocks } from './wallBlocks.js'

const buildings = complex.buildings.map(b => ({ ...b, placements:placements.filter(p => p.buildingId === b.id) }))
const read = path => JSON.parse(readFileSync(new URL(path,import.meta.url)))

test('25개 동의 모든 호수에 타입, 방위, 배치, 층별 벽선이 연결된다', () => {
  const addresses = new Set()
  const walls = Object.fromEntries(complex.unitTypes.map(({id})=>[id,read('./walls/'+id.split('-')[0]+'.json')]))
  let bands = 0
  for (const building of buildings) {
    const counts = {}
    for (const stack of building.placements) {
      const {buildingId,line,typeId,firstFloor,lastFloor,orientation,mirrored} = stack
      assert.equal(typeof mirrored,'boolean')
      assert.deepEqual([orientation.siteRotation,orientation.compass,orientation.azimuth],
        orientation.compass === 'SE' ? [-90,'SE',122] : [0,'SW',212])
      assert.ok(firstFloor>=1 && firstFloor<=lastFloor && lastFloor<=building.floors)
      const {paths,stacks} = walls[typeId]
      const rows = stacks[buildingId+'-'+line]
      assert.equal(rows[0][0], firstFloor)
      for (const [floor,page,indices] of rows) {
        assert.ok(floor<=lastFloor && page>0 && indices.length>30)
        assert.ok(indices.every(i=>paths[i]?.startsWith('M')))
        assert.ok(wallBlocks(indices.map(i => paths[i])).length > 0)
        bands++
      }
      for (let floor=firstFloor; floor<=lastFloor; floor++) {
        const home = resolveHome({buildings},typeId,{buildingId,line,floor})
        const address = buildingId+'-'+home.number
        assert.ok(!addresses.has(address),address)
        addresses.add(address)
        counts[typeId]=(counts[typeId]??0)+1
      }
    }
    assert.deepEqual(counts,building.householdsByType)
  }
  assert.equal(addresses.size,3250)
  assert.equal(bands,570)
})

test('기본 평면은 벽 양면이 겹치는 구간만 채우고 원도 잔선을 제외한다', () => {
  assert.deepEqual(wallBlocks(['M100 0L100 1200','M300 200L300 1500','M100 0L300 0',
    'M1500 500L4000 500','M2000 400L3000 400','M1100 100L1100 800']), [[100,200,200,1000]])
})

test('같은 타입의 반전, 필로티, 펜트하우스와 동 변경', () => {
  const pick = (id,buildingId,line,floor) => resolveHome({buildings},id,{buildingId,line,floor})
  assert.equal(pick('84B','216',4,1).mirrored,false)
  assert.equal(pick('84B','202',4,1).mirrored,true)
  assert.equal(pick('84B','202',4,1).number,204)
  assert.equal(pick('84A','216',5,29).number,2405)
  assert.equal(pick('84A','216',1,3).mirrored,false)
  assert.equal(pick('84A','216',2,3).mirrored,true)
  assert.equal(pick('197-P','213',5,26).number,2902)
  assert.equal(pick('197-P','210',2,29).number,2605)
  assert.equal(pick('84C','218',3,10).mirrored,true)
})

test('건축도 바깥 치수선 및 분양표 대조 (mm, ㎡)',()=>{
  // 197-P spans the 10,865 mm main run plus the 2,320 mm terrace.
  const reference={
    '63':[12990,9100,63.8043,84.0414,134.8521],
    '74':[13990,9965,74.9086,98.4338,158.0875],
    '84A':[14290,10305,84.5227,109.7726,177.0825],
    '84B':[10675,15500,84.8855,111.1943,178.7931],
    '84C':[14290,11600,84.9890,112.3254,180.0066],
    '99':[15590,10485,99.3062,128.3033,207.3861],
    '113':[17900,10865,113.6508,147.8026,238.3089],
    '152-P':[28580,10305,152.5880,200.6666,322.1806],
    '171-P':[31180,10485,171.7503,224.4802,361.2543],
    '192-P':[50205,10865,192.7418,257.1742,410.6649],
    '197-P':[51300,10865+2320,197.1512,262.4435,419.4458],
  }
  for (const {id,area,supplyArea,contractArea} of complex.unitTypes) {
    for (const e of [true,false]) {
      const p=getPlan(id,e,false)
      assert.deepEqual([p.width,p.height,area,supplyArea,contractArea],reference[id])
      assert.deepEqual(p.floorAreas,getPlan(id,e,true).floorAreas)
    }
  }
})

// Witness lines in the building PDFs, after tools/extract_plans.py has
// converted sheet points to mm at 1:300. Offsets select the dimension rows.
// The 63 and 99 vertical references are full-height strokes on the plan.
test('동별 건축도 원선에서 읽은 두 축 길이와 표기 총치수를 대조한다', () => {
  const guides = { '63':[10598,9290], '74':[13732,15796], '84A':[13570,16050], '84B':[16999,12176],
    '84C':[15599,16135], '99':[11986,15589], '113':[14684,20006], '152':[13570,-1759],
    '171':[14303,-1788], '192':[12363,-1756], '197':[14684,-1778] }
  for (const { id } of complex.unitTypes) {
    const { key,width,height } = getPlan(id,true,false)
    const [row, column] = guides[key]
    const paths = Object.values(read('./cad/'+key+'.json').expanded)
    const xs = [], ys = []
    for (const path of paths) {
      for (const match of path.matchAll(/(?=[ML](-?\d+) (-?\d+)L(-?\d+) (-?\d+))/g)) {
        const [x,y,r,b] = match.slice(1).map(Number)
        if (x===r && (y===row || b===row) && Math.abs(y-b)>450) xs.push(x)
        if (key==='63' || key==='99') {
          if (x===r && x===column && Math.min(y,b)>=0 && Math.abs(y-b)>8000) {
            ys.push(y,b)
            if (key==='99') xs.push(x)
          }
        } else if (y===b && Math.min(x,r)<=column && Math.max(x,r)>=column &&
                   Math.abs(x-r)>500) ys.push(y)
      }
    }
    for (const [length,marks] of [[width,xs],[height,ys]]) {
      // Adjacent units may share the same row. A missing witness must fail.
      const axis = marks.filter(pos=>pos>=-90 && pos<=length+90)
      const measured = Math.max(...axis) - Math.min(...axis)
      assert.ok(Math.abs(measured-length)<=2, [id,measured,length].join(' / '))
    }
  }
})

for (const type of complex.unitTypes) {
  test(type.id+' 확장 및 기본형의 치수선, 면적, 공간·전기 집계', () => {
    assert.ok(type.contractArea>type.supplyArea && type.supplyArea>type.area)
    for (const expanded of [true,false]) {
      const p=getPlan(type.id,expanded,false)
      const mirror=getPlan(type.id,expanded,true)
      assert.deepEqual(mirror.xAxes,p.xAxes.map(x=>p.width-x).reverse())
      assert.ok(p.xAxes.at(-1)===p.width && p.yAxes.at(-1)===p.height)
      const areas=p.floorAreas
      assert.ok(areas.service>areas.added && areas.remaining>0)
      assert.equal(areas.indoor>type.area,expanded)
      const cad=read('./cad/'+p.key+'.json')
      assert.ok(cad.expanded.line.length>100)
      if (!['84B','171','197'].includes(p.key)) assert.ok(cad.basic.line.length>100)
      const names = new Set(p.rooms.map(r=>r.room))
      assert.equal(names.size,p.rooms.length)
      for (const room of p.rooms) {
        assert.ok(room.area>0 && room.width>0 && room.height>0)
      }
      checkRegions(p)
      assert.deepEqual(mirror.rooms,p.rooms)
      if (!expanded) continue
      if (!p.electrical) {
        assert.ok(['171','197'].includes(p.key))
        continue
      }
      const symbols = visibleSymbols({revised:true,panel:true,equipment:true,outlets:true},p.electrical)
      for (const {symbol} of symbols) {
        assert.ok(names.has(symbol.room),symbol.room)
        if (symbol.location.includes('설치 지점 미확인')) {
          assert.equal(p.key,'84B')
          continue
        }
        assert.ok(symbol.x>=0 && symbol.y>=0 && symbol.x<=p.width && symbol.y<=p.height)
      }
      for (const [key,value] of Object.entries(socketCounts(null,p.electrical))) {
        assert.equal(p.rooms.reduce((n,r)=>n+socketCounts(r.room,p.electrical)[key],0),value)
      }
    }
  })
}
