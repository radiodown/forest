// node tools/check_wall_steps.mjs [84B] [--json]
// --json includes the coordinate ranges of nearby straight CAD segments.
// These may include grid lines and fixtures. Confirm the finish on the
// architectural plan before calling a step an error.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import complex from '../frontend/src/complex/complex.json' with {type:'json'}
import {getPlan} from '../frontend/src/plan/catalog.js'
import {optionSections} from '../frontend/src/plan/optionsCatalog.js'
import {paidOptions} from '../frontend/src/plan/paidOptions.js'
import {wallBlocks} from '../frontend/src/plan/wallBlocks.js'
import {drawingDatum} from '../frontend/src/plan/drawingDatum.js'

const read=(folder,key)=>JSON.parse(readFileSync(new URL('../frontend/src/plan/'+folder+'/'+key+'.json',import.meta.url)))
const ids=complex.unitTypes.map(t=>t.id)
export const order=['84B',...ids.filter(id=>id!=='84B')]

function selections(id) {
  const groups=paidOptions(id)
  if (optionSections(id).some(s=>s.groups.some(g=>g.id==='wardrobeMove'))) groups.push({id:'wardrobeMove'})
  return groups.reduce((sets,g)=>{
    const values=g.choices?.map(([v])=>v)??[true]
    return sets.flatMap(o=>[o,...values.map(v=>({...o,[g.id]:v}))])
  },[{}])
}

// A-B and C-D must face the same room on the same side. Check support
// immediately beside B and C. Doorways, virtual cuts and glazing cannot
// impersonate solid wall faces. Balcony parapets are included.
export function steps(plan) {
  const found=[]
  for (const {room,rings} of plan.rooms) for (const ring of rings) {
    for (let i=0;i<ring.length;i++) {
      let [a,b,c,d]=[0,1,2,3].map(k=>ring[(i+k)%ring.length])
      const vertical=b[0]!==c[0], u=vertical?1:0, n=1-u
      if ((b[u]-a[u])*(d[u]-c[u])<=0) continue
      const positive=vertical?b[u]<a[u]:b[u]>a[u]
      const side=vertical?(positive?'L':'R'):(positive?'T':'B')
      if (a[u]>d[u]) [a,b,c,d]=[d,c,b,a]
      const at=b[u]
      function supports(face,before) {
        return plan.geometry.solids.find(s=>{
          const box=s.box, lo=box[u], hi=lo+box[u+2]
          return s.vertical===vertical && box[n]+(positive?box[n+2]:0)===face &&
            (before?lo<at && at<=hi:lo<=at && at<hi)
        })
      }
      const first=supports(b[n],true), last=supports(c[n],false)
      if (!first || !last) continue
      const shift=Math.abs(c[n]-b[n])
      const same=first.axis===last.axis
      if (same) assert.equal(shift,Math.abs(first.depth-last.depth)/2)
      // Also record offset axes that meet directly or via a short return.
      // Larger intentional room jogs are outside this secondary check.
      if (!same && shift>265) continue
      found.push({room,side,at,from:b[n],to:c[n],shift,axes:[first.axis,last.axis],
        ends:[first.end,last.start],
        depths:[first.depth,last.depth],lengths:[at-a[u],d[u]-at],same})
    }
  }
  return found
}

// Keep CAD linework in the PlanViewer coordinate frame. Use only straight
// segments; Bezier controls and text outlines are not dimension witnesses.
export function drawingLines(key,expanded) {
  const drawing=read('cad',key)[expanded?'expanded':'basic']
  if (!drawing) return []
  const correction=drawingDatum(key,true).map((v,i)=>v-drawingDatum(key,expanded)[i])
  const lines=[]
  for (const layer of ['wall','line','detail']) {
    let p,start
    for (const [,op,data] of (drawing[layer]??'').matchAll(/([MLCZ])([^MLCZ]*)/g)) {
      const coords=op==='Z'?start:data.trim().split(/\s+/).map((v,i)=>+v+correction[i%2])
      for (let i=op==='C'?coords.length-2:0;i<coords.length;i+=2) {
        const q=coords.slice(i,i+2)
        if (op==='M' && !i) start=q
        else if (p && op!=='C' && (p[0]===q[0] || p[1]===q[1])) {
          const u=p[0]===q[0]?1:0
          if (p[u]!==q[u]) lines.push([u,p[1-u],Math.min(p[u],q[u]),Math.max(p[u],q[u]),layer])
        }
        p=q
      }
    }
  }
  return lines
}

export function audit(id) {
  const key=id.split('-')[0]
  const {paths,stacks}=read('walls',key)
  const bands=Object.entries(stacks).flatMap(([stack,rows])=>rows.map(([start,page,indices])=>
    ({name:stack+'@'+start,page,blocks:wallBlocks(indices.map(i=>paths[i]))})))
  const choices=selections(id)
  const sites=new Map(), shapes=new Set()
  function record(plan,band,choice) {
    const mode=plan.expanded?(choice?'option':'expanded'):'basic'
    const signature=JSON.stringify([plan.geometry.solids.map(s=>s.box),plan.rooms.map(r=>[r.room,r.rings])])
    shapes.add(signature)
    for (const s of steps(plan)) {
      // Identify the junction by its two centreline endpoints. Changing
      // a return's thickness can move its visible face on another floor.
      const k=[mode==='basic'?'B':'E',s.side,...s.axes,...s.ends].join('/')
      if (!sites.has(k)) sites.set(k,{key:k,variants:[]})
      const site=sites.get(k)
      let row=site.variants.find(r=>r.room===s.room && r.at===s.at && r.from===s.from && r.to===s.to)
      if (!row) {
        row={...s,bands:[],options:new Set(),sample:band}
        site.variants.push(row)
      }
      if (choice) row.options.add(choice)
      else row.bands.push(band)
    }
  }
  for (const {name,blocks} of bands) {
    for (const [index,selection] of choices.entries()) {
      record(getPlan(id,true,false,blocks,selection),name,index)
    }
  }
  record(getPlan(id,false,false),'basic',0)
  const rows=Array.from(sites.values())
  for (const site of rows) {
    for (const row of site.variants) row.options=[...row.options]
    site.mode=site.key.startsWith('B')?'B':site.variants.some(r=>r.bands.length)?'E':'O'
  }
  return {id,key,bands:bands.map(({name,page})=>[name,page]),choices,shapes:shapes.size,sites:rows}
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const args=process.argv.slice(2).filter(s=>s!=='--json')
  const targets=args.length?args:order
  for (const id of targets) assert.ok(order.includes(id),'Unknown type '+id)
  const results=targets.map(audit)
  if (process.argv.includes('--json')) {
    for (const {key,sites} of results) {
      const drawings={E:drawingLines(key,true),B:drawingLines(key,false)}
      for (const {mode,variants} of sites) for (const s of variants) {
        const u=Number('LR'.includes(s.side))
        s.lines=(drawings[mode]??[]).filter(([dir,x,a,b])=>dir===u &&
          x>=Math.min(s.from,s.to)-250 && x<=Math.max(s.from,s.to)+250 &&
          a<s.at && b>s.at && b-a>=100).map(([,axis,start,end,layer])=>({axis,start,end,layer}))
      }
    }
    console.log(JSON.stringify(results))
  }
  else for (const {id,bands,choices,shapes,sites} of results) {
    console.log(id,bands.length+' bands',choices.length+' selections',shapes+' shapes')
    for (const {mode,key,variants} of sites) {
      const s=variants[0]
      const span=prop=>[...new Set(variants.map(r=>r[prop]))].join(',')
      console.log(mode,s.same?'=':'+',key,span('room'),s.from+'→'+s.to,span('shift')+' mm',
        'lengths',s.lengths.join('/'),'bands',variants.reduce((n,v)=>n+v.bands.length,0))
    }
  }
}
