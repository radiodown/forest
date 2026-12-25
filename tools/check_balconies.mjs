// Run with node tools/check_balconies.mjs. Inspection only. All coordinates
// are mm in the drawing's dimension frame. No official area is used as input.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import complex from '../frontend/src/complex/complex.json' with { type:'json' }
import { spans } from '../frontend/src/plan/checkRegions.js'
import { areaBasis } from '../frontend/src/plan/exclusiveArea.js'
import { drawingDatum } from '../frontend/src/plan/drawingDatum.js'

// Reconstruct the placement missing from the width/depth table. For each
// face, give the edge, start along it and the outside coordinate of each run.
// B = bottom, T = top, R = right. The audit assumes the indicated anchors,
// especially at 197-P where only the expanded sheet is available.
const anchors = {
  '63':  [['B',0,9100],['T',4145,0],['T',11290,995]],
  '74':  [['B',0,9965],['T',6250,0,0,985]],
  '84A': [['B',0,10305],['T',4180,1200,1200,0,0]],
  '84B': [['B',0,15500],['R',10655,8760],['R',5460,10675],['R',0,8355]],
  '84C': [['B',0,11600],['R',0,12660],['T',9835,2675]],
  '99':  [['B',0,10485],['T',4545,0]],
  '113': [['B',0,10865],['T',5210,0,0,860],['B',15915,10865]],
  '152': [['B',3380,10305],['B',12260,10305],['B',22035,10305],
    ['T',0,0,0,0,1200],['T',18465,1200,0]],
  '171': [['B',2950,10485],['B',13330,10485],['B',24035,10485],
    ['T',0,0],['T',20475,0]],
}
const common = [['B',6255,10865],['B',14710,10865],['B',29565,10865],
  ['T',6255,0],['T',26695,0,0,860]]
anchors['192'] = [...common,['B',44590,10865],['T',48275,1940]]
anchors['197'] = [...common,['R',4280,51300]]

// Lines observed on the source sheets, independent of the estimates.
// Each [x,y,x,y] refers to a continuous part of a stroke, not necessarily
// its endpoints. Their existence does not establish an approved boundary.
const kitchen = [[26700,2140,31045,2140],[30930,1760,35795,1760]]
const references = {
  '63': [[4150,2040,6470,2040],[6500,1600,9250,1600]],
  '74': [[6260,1605,9440,1605],[9440,2090,13990,2090]],
  '84A': [[4180,2500,6590,2500],[6595,2080,12255,2080]],
  '84B': [[7330,10655,7330,15500],[8445,5460,8445,7570],[8750,7660,8750,10655]],
  '84C': [[9840,0,9840,3805],[9840,3805,12475,3805],[12475,3805,12475,4175]],
  '99': [[4545,2160,8850,2160],[13260,1530,15585,1530]],
  '113': [[8625,1500,11840,1500],[11840,2140,14700,2140],[14700,1960,17900,1960]],
  '152': [[7165,3065,9510,3065],[9510,1205,9510,3065],[20845,2080,24605,2080]],
  '171': [[2320,2160,4785,2160],[7865,1950,11045,1950],[11045,0,11045,1950],
    [20135,0,20135,1500],[20135,1500,26025,1500],[26025,2160,31180,2160]],
  '192': [...kitchen,[30930,1760,30930,2140]],
  '197': [...kitchen,[49700,2510,49700,7925],[49700,4230,51300,4230]],
}

function inspectLines(key) {
  const cad = JSON.parse(readFileSync(new URL('../frontend/src/plan/cad/'+key+'.json',import.meta.url)))
  const [dx,dy] = drawingDatum(key,!cad.basic)
  const strokes = []
  for (const path of Object.values(cad.basic ?? cad.expanded)) {
    for (const m of path.matchAll(/(?=[ML](-?\d+) (-?\d+)L(-?\d+) (-?\d+))/g)) {
      const [x,y,r,b] = m.slice(1).map(Number)
      if (x===r || y===b) strokes.push([Math.min(x,r)-dx,Math.min(y,b)-dy,Math.max(x,r)-dx,Math.max(y,b)-dy])
    }
  }
  // The printed scans and vector exports are registered to whole mm.
  for (const [x,y,r,b] of references[key]) {
    assert.ok(strokes.some(([l,t,u,v]) => (x===r ? l===u : t===v) &&
      l<=x+5 && t<=y+5 && u>=r-5 && v>=b-5), key+' 원도에서 선을 찾을 수 없음 '+[x,y,r,b])
  }
}

function box([l,t,r,b]) {
  return [[l,t],[r,t],[r,b],[l,b]]
}

function check(key) {
  const { rings, cutoutRings, faces, inner, total } = areaBasis(key)
  assert.equal(faces.length,anchors[key].length,key)
  const pieces = []
  const net = faces.map(() => 0)
  const contact = faces.map(() => 0)
  for (const [i,f] of faces.entries()) {
    const [side,start,...outer] = anchors[key][i]
    assert.ok(outer.length===1 || outer.length===f.sections.length,key)
    let a = start
    for (const [j,[width,depth,length=width]] of f.sections.entries()) {
      const b = a+width, end = outer[outer.length===1 ? 0 : j]
      const rect = side==='B' ? [a,end-depth,b,end] : side==='T' ? [a,end,b,end+depth] : [end-depth,a,end,b]
      pieces.push({ face:i, ring:box(rect) })
      // Only the projecting corner continues beyond the end of its wall.
      // Read the stop from the 84B front dimension (y=14,000) independently
      // of the optional contact supplied by the calculation being checked.
      const stop = key==='84B' && side==='R' && end===8760 ? 14000 : b
      const touching = Math.max(0,Math.min(b,stop)-a)
      assert.equal(length,touching,key+' '+f.name+' '+(j+1)+'번 구간의 접한 길이')
      contact[i] += touching
      a = b
    }
  }
  // Scan the combined partition. A shaft straddling two pieces must be
  // deducted only once. Count cells from coordinates, independently of
  // the model's polygon formula, face area products and shaft assignments.
  const contours = [...rings,...cutoutRings,...pieces.map(p=>p.ring)]
  const ticks = axis => [...new Set(contours.flat().map(p=>p[axis]))].sort((a,b)=>a-b)
  const xs = ticks(0), ys = ticks(1)
  let inside = 0
  for (let j=1;j<ys.length;j++) {
    const y = (ys[j-1]+ys[j])/2
    const filled = paths => {
      const bands = spans(paths,y)
      return x => bands.some(([l,r])=>l<x && x<r)
    }
    const room = filled(rings), shafts = cutoutRings.map(p=>filled([p]))
    const slices = pieces.map(p=>filled([p.ring]))
    for (let i=1;i<xs.length;i++) {
      const x = (xs[i-1]+xs[i])/2
      const size = (xs[i]-xs[i-1])*(ys[j]-ys[j-1])
      const at = key+' '+[x,y]
      const hits = pieces.filter((p,k)=>slices[k](x))
      const excluded = shafts.filter(f=>f(x)).length
      assert.ok(hits.length<=1 && !(room(x) && hits.length),at+' 면적 중복')
      assert.ok(excluded<=hits.length,at+' 발코니 밖 설비 공간 또는 중복 차감')
      if (room(x)) inside+=size
      if (hits.length && !excluded) net[hits[0].face]+=size
    }
  }
  const mm2 = area => Math.round(area*1e6)
  assert.equal(inside,mm2(inner),key)
  let sum = inside
  for (const [i,f] of faces.entries()) {
    assert.equal(net[i],mm2(f.area),key+' '+f.name)
    assert.equal(contact[i],Math.round(f.length*1000),key+' '+f.name)
    const add = Math.max(0,net[i]-1500*contact[i])
    assert.equal(add,mm2(f.excess),key+' '+f.name)
    sum+=add
  }
  assert.equal(sum,mm2(total),key)
  inspectLines(key)
  return [faces.length,pieces.length,cutoutRings.length,references[key].length]
}

const counts = [0,0,0,0]
for (const { id } of complex.unitTypes) {
  const result = check(id.split('-')[0])
  result.forEach((n,i)=>{counts[i]+=n})
  console.log(id+'  발코니 묶음 '+result[0]+'  구간 '+result[1]+'  설비 제외 '+result[2]+'  원도 대조선 '+result[3])
}
console.log(complex.unitTypes.length+'개 타입 합계',counts)
