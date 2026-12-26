// node tools/compare_models.mjs save           before a refactor
// node tools/compare_models.mjs check [84A]    afterwards, optionally filtered by name
// Build every home type, option and site level in Chrome and fingerprint the
// vertices, colours, canvas textures, shader inputs and plan data. A refactor
// that only moves code around must not change a single one of them.
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

const root = resolve(fileURLToPath(import.meta.url),'../..')
const file = join(root,'tmp/models.json')
const [mode,filter = ''] = process.argv.slice(2)
if (!['save','check'].includes(mode)) {
  console.error('사용법: node tools/compare_models.mjs save | check [이름 일부]')
  process.exit(2)
}

// A private server and cache, so that `npm run dev` and a second comparison
// can run at the same time.
const cacheDir = await mkdtemp(join(tmpdir(),'forest-compare-'))
const server = await createServer({
  root:join(root,'frontend'), configFile:join(root,'frontend/vite.config.js'), logLevel:'error',
  cacheDir,
  server:{port:20000+process.pid%20000,strictPort:false,hmr:false,watch:null},
  optimizeDeps:{noDiscovery:true,include:['three','three/addons/utils/BufferGeometryUtils.js',
    'three/addons/controls/OrbitControls.js']},
})
await server.listen()
const browser = await chromium.launch({channel:'chrome'})
let result
try {
  const page = await browser.newPage()
  page.on('pageerror',error=>console.error(error))
  await page.route('**/blank.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(server.resolvedUrls.local[0]+'blank.html')
  result = await page.evaluate(fingerprints,filter)
} finally {
  await browser.close()
  await server.close()
  await rm(cacheDir,{recursive:true,force:true})
}

if (mode==='save') {
  await mkdir(join(root,'tmp'),{recursive:true})
  await writeFile(file,JSON.stringify(result))
  console.log(Object.keys(result).length+'개 모델을 tmp/models.json에 저장했습니다.')
} else {
  const saved = JSON.parse(await readFile(file,'utf8').catch(()=>{
    console.error('저장된 기준이 없습니다. 수정 전 코드에서 save를 먼저 실행하세요.')
    process.exit(2)
  }))
  const names = [...new Set([...Object.keys(saved),...Object.keys(result)])].filter(name=>name.includes(filter))
  let changed = 0
  for (const name of names) {
    const before = saved[name] ?? {}, after = result[name] ?? {}
    const parts = [...new Set([...Object.keys(before),...Object.keys(after)])].filter(k=>before[k]!==after[k])
    if (!parts.length) continue
    changed++
    console.log(name)
    for (const k of parts) console.log('  '+k+': '+(before[k] ?? '없음')+' → '+(after[k] ?? '없음'))
  }
  console.log(changed ? `${names.length}개 중 ${changed}개 모델이 달라졌습니다.` : `${names.length}개 모델이 모두 같습니다.`)
  process.exitCode = changed ? 1 : 0
}

// Runs in the page, where the site can draw its canvas textures.
async function fingerprints(filter) {
  const load = path=>import('/src/'+path)
  const results = {}
  const wanted = name=>name.includes(filter)

  async function digest(data) {
    const bytes = typeof data==='string' ? new TextEncoder().encode(data) : data
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-1',bytes))
    return Array.from(hash.subarray(0,6),n=>n.toString(16).padStart(2,'0')).join('')
  }
  // Ignore rounding noise well below anything visible.
  const rounded = array=>Int32Array.from(array,n=>Math.round(n*1000))
  const plain = value=>JSON.stringify(value,(key,v)=>
    typeof v==='number' ? Math.round(v*1000)/1000 : v) ?? ''
  // Stringifying a texture would serialise its whole image. Photographs also
  // arrive at their own pace, so leave out the flags that announce them.
  const inputs = uniforms=>Object.entries(uniforms)
    .filter(([key,{value}])=>!value?.isTexture && !key.endsWith('Ready')).map(([key,{value}])=>[key,value])

  async function record(name,object,data={}) {
    const parts = {}, jobs = []
    const seen = {}, materials = new Set()
    function add(label,count,values) {
      const n = seen[label] = (seen[label] ?? 0)+1
      const key = n>1 ? label+' '+n : label
      jobs.push(digest(values).then(hash=>{ parts[key] = count+' · '+hash }))
    }
    object?.traverse(mesh=>{
      if (!mesh.isMesh) return
      const {attributes,index} = mesh.geometry
      const label = mesh.name || 'mesh'
      const lists = Object.keys(attributes).sort().map(k=>rounded(attributes[k].array))
      if (index) lists.push(Int32Array.from(index.array))
      if (mesh.isInstancedMesh) {
        lists.push(rounded(mesh.instanceMatrix.array))
        if (mesh.instanceColor) lists.push(rounded(mesh.instanceColor.array))
      }
      const joined = new Int32Array(lists.reduce((n,a)=>n+a.length,0))
      let offset = 0
      for (const list of lists) {
        joined.set(list,offset)
        offset += list.length
      }
      add(label,attributes.position.count*(mesh.count ?? 1),joined)
      const {obstacles,occluders,panes} = mesh.userData
      if (obstacles) add(label+' 충돌·그림자',obstacles.length+occluders.length,plain({obstacles,occluders,panes}))
      // Most parts of a home share one material. Name it after the first.
      if (materials.has(mesh.material)) return
      materials.add(mesh.material)
      const {uniforms,map,color,type,opacity} = mesh.material
      const values = uniforms ? inputs(uniforms) : [type,color?.getHex(),opacity]
      add(label+' 재질',values.length,plain(values))
      const image = map?.image
      if (image instanceof HTMLCanvasElement) {
        const pixels = image.getContext('2d').getImageData(0,0,image.width,image.height)
        add(label+' 텍스처',image.width+'x'+image.height,pixels.data)
      }
    })
    for (const [label,value] of Object.entries(data)) add(label,Array.isArray(value)?value.length:1,plain(value))
    await Promise.all(jobs)
    results[name] = parts
  }

  const [{modelTypes},{getPlan},{optionSections},{buildModel},{finishSheets}] = await Promise.all([
    load('unit/types.js'),load('plan/catalog.js'),load('plan/optionsCatalog.js'),
    load('unit/model.js'),load('unit/materials.js'),
  ])
  const sheets = finishSheets()
  for (const id of modelTypes) {
    const groups = optionSections(id).flatMap(s=>s.groups)
    // The first choice of each group together, then every choice by itself.
    const all = Object.fromEntries(groups.map(g=>[g.id,g.choices[0].id]))
    const last = Object.fromEntries(groups.map(g=>[g.id,g.choices.at(-1).id]))
    const cases = [['비확장',false,false,{}],['확장',true,false,{}],['확장 반전',true,true,{}],
      ['옵션 전체',true,false,all],['옵션 전체 반전',true,true,last],
      ...groups.flatMap(g=>g.choices.map(c=>[g.id+'='+c.id,true,false,{[g.id]:c.id}]))]
    for (const [title,expanded,mirrored,selection] of cases) {
      const name = id+' '+title
      if (!wanted(name)) continue
      const plan = getPlan(id,expanded,mirrored,[],selection)
      const {rooms,fittings,electrical,geometry,installation} = plan
      const model = buildModel(plan,sheets)
      await record(name,model.root,{'평면':[rooms,fittings,electrical,geometry,installation],'콘센트':model.sockets})
      model.dispose()
    }
  }

  const [{grounds},{basement},{towerGeometry},{neighborhood},{places,planFacility},{facilities},{complex}] =
    await Promise.all([
      load('site/three/grounds.js'),load('site/three/basement.js'),load('site/three/towers.js'),
      load('site/three/neighborhood.js'),load('site/three/places.js'),load('site/site.js'),
      load('complex/complex.js'),
    ])
  if (wanted('단지 지상')) await record('단지 지상',grounds())
  for (const level of ['B1','B2']) if (wanted('단지 '+level))
    await record('단지 '+level,basement(level,(await load('site/cad/'+level+'.json')).default))
  if (wanted('단지 주변')) await record('단지 주변',neighborhood().group)
  for (const {id} of complex.buildings) if (wanted('단지 '+id+'동')) {
    const {geometry} = towerGeometry(id)
    await record('단지 '+id+'동',{traverse:visit=>visit({isMesh:true,name:'외벽',geometry,material:{},userData:{}})})
  }
  if (wanted('단지 시설 목록')) await record('단지 시설 목록',null,{
    ...Object.fromEntries(facilities.map(p=>[p.id,p])),
    '순서':facilities.map(p=>p.id),
  })
  if (wanted('단지 카메라')) await record('단지 카메라',null,{
    ...Object.fromEntries(places.map(p=>{
      const {id,level,name,point,y,yaw,polar,w,h} = p
      return [id,{level,name,point,y,yaw,polar,w,h,facility:planFacility(p)}]
    })),
    '순서':places.map(p=>p.id),
  })
  return results
}
