import assert from 'node:assert/strict'
import test from 'node:test'
import { details } from '../details.js'
import { rectangle, toWorld } from '../geometry.js'
import * as parts from './index.js'

// How to place each part. A new part in index.js needs a line here.
const examples = {
  bench:(m,[x,z])=>parts.bench(m,[x,z],[x+3.35,z]),
  cafeTable:(m,p)=>parts.cafeTable(m,p),
  flowerBed:(m,[x,z])=>parts.flowerBed(m,[[x,z],[x+6,z+2],[x+9,z+8]],1.04,true),
  planter:(m,p)=>parts.planter(m,p),
  pavilion:(m,p)=>parts.pavilion(m,p),
  pergola:(m,[x,z])=>parts.pergola(m,[[x,z],[x+3,z],[x+6,z+1],[x+8,z+3]]),
  stream:(m,[x,z])=>parts.stream(m,[[x,z],[x+8,z+4],[x+18,z+2]],2.2),
  walkway:(m,[x,z])=>parts.walkway(m,[[x,z],[x+8,z],[x+16,z+5]],2.5,.05,'#f6f4ed','paver'),
  leafSculpture:(m,p)=>parts.leafSculpture(m,p),
  ringSculpture:(m,p)=>parts.ringSculpture(m,p),
  exerciseCourt:(m,p)=>parts.exerciseCourt(m,p),
  playground:(m,p)=>parts.playground(m,p,{colors:['#d7863b','#539794'],seesaw:'right'}),
  airShaft:(m,[x,z])=>parts.airShaft(m,[x,z,x+10,z+2]),
  bikeRack:(m,[x,z])=>parts.bikeRack(m,[x,z,x+10.6,z+1.8]),
  recyclingShelter:(m,[x,z])=>parts.recyclingShelter(m,rectangle(x,z,x+6.15,z+4.86)),
  lift:(m,p)=>parts.lift(m,p,-5.4),
  guardBooth:(m,p)=>parts.guardBooth(m,p),
  crosswalk:(m,[x,z])=>parts.crosswalk(m,[x,z],[x+12,z]),
  centreLine:(m,[x,z])=>parts.centreLine(m,[x,z],[x+12,z+3]),
  busBay:(m,[x,z])=>parts.busBay(m,[x,z],[x+8.8,z]),
}

// Finishes and lettering are drawn on a canvas, which Node does not have.
const blank = new Proxy(()=>blank,{
  get:(_,key)=>key===Symbol.toPrimitive ? ()=>1 : blank, set:()=>true,
})
globalThis.document = {createElement:()=>({getContext:()=>blank})}

// Every built corner and the root of every plant.
function points(draw,at) {
  const m = details()
  draw(m,at)
  const found = []
  m.build().traverse(mesh=>{
    if (!mesh.isMesh) return
    const {array} = mesh.isInstancedMesh ? mesh.instanceMatrix : mesh.geometry.attributes.position
    const [step,first] = mesh.isInstancedMesh ? [16,12] : [3,0]
    for (let i=first;i<array.length;i+=step) found.push([array[i],array[i+1],array[i+2]])
  })
  return found
}

test('부품마다 배치 예시가 하나씩 있다',()=>{
  assert.deepEqual(Object.keys(examples).sort(),Object.keys(parts).sort())
})

// 148 points is one planting cell, so the plants keep their grouping.
const from = [500,450], to = [648,302]
const [left,top] = toWorld(from), [right,bottom] = toWorld(to)
for (const [name,draw] of Object.entries(examples)) test('부품은 놓는 자리만 바꾸면 모양 그대로 옮겨진다 · '+name,()=>{
  const before = points(draw,from), after = points(draw,to)
  assert.ok(before.length)
  assert.equal(after.length,before.length)
  before.forEach(([x,y,z],i)=>{
    const [u,v,w] = after[i]
    const error = Math.hypot(u-x-(right-left),v-y,w-z-(bottom-top))
    assert.ok(error<.001,'점 '+i+'이 '+error+'m 어긋난다')
  })
})
