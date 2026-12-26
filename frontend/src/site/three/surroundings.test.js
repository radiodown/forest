import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { placements } from '../../complex/placements.js'
import { getPlan } from '../../plan/catalog.js'
import { buildModel } from '../../unit/model.js'
import { clearAt, outlookView, roomAt } from '../../unit/movement.js'
import { modelTypes } from '../../unit/types.js'
import { Color, Texture, Vector3 } from 'three'
import { perimeter } from '../landscape.js'
import { nearest } from '../siteMetrics.js'
import envelopes from '../cad/envelopes.json' with { type:'json' }
import neighborhood from '../cad/neighborhood.json' with { type:'json' }
import { contains, toWorld } from './geometry.js'
import { roofClearance } from './neighborhood.js'
import { plannedSites } from '../neighborhoodMap.js'
import { blocks, crowns, heightAt, patchAt, terrain } from './surroundings.js'
import { homeStack, outerFaces, outerRing } from '../../unit/stack.js'
import { placeHome, restOfBuilding, stackHeights } from './ownBuilding.js'
import { floorBase, homeWindow, towerGeometry } from './towers.js'

const data = JSON.parse(readFileSync(new URL('../cad/surroundings.json',import.meta.url)))
const site = perimeter.map(toWorld)

test('지형은 단지 바닥 아래에 있고, 심학산은 남서쪽에 한강은 서쪽에 있다',()=>{
  for (const point of site) assert.ok(heightAt(patchAt(data,...point),...point)<-3)
  assert.ok(heightAt(data.inner,0,0)<-7)
  // Azimuths are clockwise from north. The top of the plan points to 33 degrees.
  const at = (azimuth,distance)=>{
    const a = (azimuth-33)*Math.PI/180
    return [Math.sin(a)*distance,-Math.cos(a)*distance]
  }
  let peak = {h:-Infinity}
  for (let azimuth=0;azimuth<360;azimuth+=3) for (let d=500;d<2000;d+=50) {
    const p = at(azimuth,d), h = heightAt(patchAt(data,...p),...p)
    if (h>peak.h) peak = {h,azimuth}
  }
  assert.ok(peak.h>150 && peak.h<185,String(peak.h))
  assert.ok(peak.azimuth>195 && peak.azimuth<265,String(peak.azimuth))
  const river = at(270,2800)
  assert.ok(heightAt(patchAt(data,...river),...river)<-12)
})

test('지형 조각의 경계가 맞물린다',()=>{
  for (const [fine,coarse] of [['inner','near'],['near','far']]) {
    const {size,posts} = data[fine]
    for (let i=0;i<posts;i++) {
      const u = (i/(posts-1)-.5)*size
      for (const p of [[u,-size/2],[u,size/2],[-size/2,u],[size/2,u]])
        assert.ok(Math.abs(heightAt(data[fine],...p)-heightAt(data[coarse],...p))<.25)
    }
  }
  const {size,posts} = data.near, cells = (posts-1)**2, cell = size/(posts-1)
  assert.equal(terrain(data.near,data.inner.size).index.count,(cells-(data.inner.size/cell)**2)*6)
})

test('주변 건물은 단지 밖에 있고 바깥을 향한다',()=>{
  for (const [height,x,z] of data.buildings) {
    assert.ok(height>0 && height<460)
    assert.ok(!contains(site,[x/2,z/2]))
  }
  const box = {inner:{size:1200,posts:2,heights:[0,0,0,0]},buildings:[[60,0,0,0,40,40,0,0,-40]]}
  const {position,normal} = blocks(box).attributes
  for (let i=0;i<16;i++) {
    const out = (position.getX(i)-10)*normal.getX(i)+(position.getZ(i)-10)*normal.getZ(i)
    assert.ok(out>0,'벽 '+i)
  }
  assert.equal(position.getY(16),30)
})

test('나무는 숲에만 심는다',()=>{
  const mesh = crowns(data,x=>x>1000,1200)
  assert.ok(mesh.count>50)
  for (let i=0;i<mesh.count;i++) assert.ok(mesh.instanceMatrix.array[i*16+12]>1000)
})

test('고품질 산림은 수목 위치를 유지하고 구역별로 같은 메시와 잎 텍스처를 공유한다',()=>{
  const wooded=(x,z)=>x>1000 || z>1000
  const standard=crowns(data,wooded,1200)
  const map=new Texture()
  const {children}=crowns(data,wooded,1200,map)
  const positions=mesh=>Array.from({length:mesh.count},(_,i)=>
    mesh.instanceMatrix.array.slice(i*16+12,i*16+15).join())
  assert.ok(children.length>1)
  assert.deepEqual(children.flatMap(positions).sort(),positions(standard).sort())
  for (const child of children) {
    assert.ok(child.frustumCulled)
    assert.equal(child.geometry,children[0].geometry)
    assert.equal(child.material.map,map)
  }
})

test('단지 약도에는 창밖 풍경과 위치·높이가 같은 가까운 건물만 남는다',()=>{
  const nearby = []
  for (const [height,...path] of data.buildings) {
    const ring = []
    let x = 0, z = 0
    for (let i=0;i<path.length;i+=2) ring.push([x+=path[i]/2,z+=path[i+1]/2])
    if (ring.every(p=>Math.hypot(...p)<=600)) nearby.push([height/2,ring])
  }
  assert.deepEqual(neighborhood.buildings,nearby)
  assert.ok(nearby.length>0)
  for (const [,ring] of nearby) assert.ok(ring.every(p=>!contains(site,p)))
})

function widthsAt(point,verge=0) {
  return neighborhood.roads.filter(([width,line])=>line.some((p,i)=>
    i>0 && nearest(point,[line[i-1],p]).d<width/2+verge)).map(([width])=>width).sort((a,b)=>a-b)
}

test('213동 앞 사거리에서 심학산로와 24m 도로가 중복 없이 양쪽으로 이어진다',()=>{
  assert.deepEqual(widthsAt([-402,-31]),[20,31])
  for (const point of [[-464,8],[-347,-72],[-316,-96],[-275,-125]])
    assert.deepEqual(widthsAt(point),[31])
  for (const point of [[-420,-60],[-365,25]]) assert.deepEqual(widthsAt(point),[20])
})

test('주출입구 1 앞 20m 도로 양쪽에 연구단지와 학교가 있고 그 옆으로 바이오융복합단지가 이어진다',()=>{
  const at = (x,z)=>plannedSites.find(({lot})=>contains(lot,[x,z]))
  assert.equal(at(-353,161).name,'혁신의료연구단지 예정지')
  assert.equal(at(-138,245).name,'혁신의료연구단지 예정지')
  const school = at(-22,249)
  assert.equal(school.name,'초등학교 예정지')
  assert.ok(contains(school.field,[-45,260]))
  for (const x of [93,193]) assert.equal(at(x,249).name,'바이오융복합단지 예정지')
  assert.deepEqual(widthsAt([-79,191]),[16,20,20])
  assert.deepEqual(widthsAt([-80,250]),[16])
  assert.deepEqual(widthsAt([-81,363]),[15,16])
})

test('계획 부지의 건물과 운동장은 부지 안에 있고 차도나 단지 안으로 들어오지 않는다',()=>{
  for (const {name,lot,buildings,field} of plannedSites) {
    const rings = buildings.map(([,ring])=>ring)
    if (field) rings.push(field)
    const points = rings.flat()
    for (const point of points) assert.ok(contains(lot,point),name)
    for (const point of [...lot,...points]) {
      assert.ok(!contains(site,point),name)
      assert.deepEqual(widthsAt(point,2),[],name)
    }
  }
})

test('낮은 시점에서 단지를 가리는 쪽의 주변 건물만 평면으로 전환한다',()=>{
  const above = new Vector3(0,-1,0)
  const fromNorth = new Vector3(0,-.2,1).normalize()
  const fromSouth = new Vector3(0,-.2,-1).normalize()
  const clear = roofClearance(40,[[-10,-210],[-10,-190],[10,-190],[10,-210]])
  assert.ok(clear(above))
  assert.ok(clear(fromSouth))
  assert.ok(!clear(fromNorth))
  assert.ok(clear(new Vector3(0,-1,1).normalize()))
})

test('모든 세대에 풍경을 볼 창이 있고 창가 시점이 비어 있다',()=>{
  for (const row of placements) for (const floor of new Set([row.firstFloor,row.lastFloor]))
    assert.ok(homeWindow({...row,floor}),row.buildingId+' '+row.line)
  for (const type of modelTypes) for (const expanded of [true,false]) for (const mirrored of [true,false]) {
    const plan = getPlan(type,expanded,mirrored), model = buildModel(plan)
    try {
      model.show({inside:true})
      const pose = outlookView(plan,model.windows,model.obstacles)
      assert.ok(pose,[type,expanded].join())
      assert.ok(roomAt(plan,pose[0],pose[1]).startsWith(expanded ? '거실' : '발코니'),type)
      assert.ok(clearAt(pose[0],pose[1],model.obstacles))
      // In front of a pane, not of the stile between two of them.
      for (const {opening:{vertical,axis,start,exterior},dividers} of model.windows) {
        const [n,u] = vertical ? pose : [pose[1],pose[0]]
        if (exterior && Math.abs(n-axis)<1400) for (const at of dividers)
          assert.ok(Math.abs(u-start-at)>250,[type,expanded,'창틀 앞',Math.round(u-start),at].join())
      }
    } finally { model.dispose() }
  }
})

test('세대는 외곽선의 창틀에 맞춰 놓이고 외곽선이 창을 덮지 않는다',()=>{
  for (const row of placements) for (const expanded of [true,false]) {
    const id = row.buildingId, name = [id,row.line,expanded].join()
    const floors = [row.firstFloor,...envelopes[id].map(step=>step.top)]
    for (const floor of new Set(floors.filter(f=>f>=row.firstFloor && f<=row.lastFloor))) {
      const plan = getPlan(row.typeId,expanded,row.mirrored), {misses,toHome,toSite} = placeHome(plan,{...row,floor})
      assert.ok(misses.reduce((a,b)=>a+b,0)/misses.length<.5,name+' '+misses.map(n=>n.toFixed(2)))
      const back = toHome(toSite([3,4]))
      assert.ok(Math.hypot(back[0]-3,back[1]-4)<1e-6,name)
      const ring = envelopes[id].find(step=>step.top>=floor).ring.map(toWorld)
      for (const {vertical,side,axis,openings} of outerFaces(plan)) for (const {kind,start,end} of openings) {
        if (kind!=='glass') continue
        const n = axis+side*1500, u = (start+end)/2, [x,z] = vertical ? [n,u] : [u,n]
        assert.ok(!contains(ring,toSite([(plan.mirrored ? plan.width-x : x)/1000,z/1000])),name+' 막힌 창 '+axis+' '+start)
      }
    }
  }
})

test('자기 동의 나머지 벽은 세대 안이나 창 바로 앞에 서지 않는다',()=>{
  const towers = {}
  for (const row of placements) for (const expanded of [true,false])
    for (const floor of new Set([row.firstFloor,row.lastFloor])) {
      const home = {...row,floor}, id = row.buildingId, name = [id,row.line,floor,expanded].join()
      const plan = getPlan(row.typeId,expanded,row.mirrored)
      const across = x=>plan.mirrored ? plan.width-x : x
      const ring = outerRing(plan).map(([x,z])=>[across(x),z])
      const {attributes:{position},index} = restOfBuilding(towers[id] ??= towerGeometry(id).geometry,plan,home,()=>new Color(1,1,1))
      const walls = []
      for (let i=0;i<index.count;i+=3) {
        const at = [0,1,2].map(k=>new Vector3().fromBufferAttribute(position,index.getX(i+k)))
        // Only what stands on the storey of the home.
        if (Math.min(...at.map(p=>p.y))>1500 || Math.max(...at.map(p=>p.y))<1500) continue
        const [p,q] = [at[0],at.reduce((a,b)=>Math.hypot(b.x-at[0].x,b.z-at[0].z)>Math.hypot(a.x-at[0].x,a.z-at[0].z)?b:a)]
        const middle = [(p.x+q.x)/2,(p.z+q.z)/2]
        assert.ok(!contains(ring,middle),name+' 안쪽 벽 '+middle)
        walls.push([p,q])
      }
      for (const {vertical,side,axis,openings} of outerFaces(plan)) for (const {start,end,kind} of openings) {
        if (kind!=='glass') continue
        const out = vertical && plan.mirrored ? -side : side, mid = (start+end)/2
        const [n,u] = vertical ? [across(axis),mid] : [axis,across(mid)]
        for (const [p,q] of walls) {
          const [a,b,c,d] = vertical ? [p.x,p.z,q.x,q.z] : [p.z,p.x,q.z,q.x]
          if (Math.min(b,d)>u || Math.max(b,d)<u || Math.abs(d-b)<1) continue
          const ahead = (a+(c-a)*(u-b)/(d-b)-n)*out
          assert.ok(ahead<0 || ahead>2500,name+' 창 앞 '+Math.round(ahead))
        }
      }
    }
})

test('위아래 층은 세대의 외벽선 그대로 이어지고 창을 막지 않는다',()=>{
  for (const type of modelTypes) for (const expanded of [true,false]) for (const mirrored of [true,false]) {
    const plan = getPlan(type,expanded,mirrored)
    const openings = plan.geometry.openings.filter(o=>o.exterior && o.kind!=='gap')
    const faces = outerFaces(plan), placed = faces.flatMap(face=>face.openings)
    assert.equal(placed.length,openings.length,type)
    assert.deepEqual(new Set(placed),new Set(openings),type)
    const mesh = homeStack(plan,{storeys:[-2800,2800],low:-3450,high:5600,light:()=>new Color(1,1,1)})
    const {position} = mesh.geometry.attributes
    for (let i=0;i<position.count;i+=4) {
      const [x,y,z] = [0,2].reduce((sum,k)=>[sum[0]+position.getX(i+k)/2,sum[1]+position.getY(i+k)/2,sum[2]+position.getZ(i+k)/2],[0,0,0])
      for (const {vertical,axis,openings} of faces) {
        if (Math.abs((vertical ? x : z)-axis)>50) continue
        for (const o of openings) if (o.kind==='glass' && y>1300 && y<2000)
          assert.ok(o.start>(vertical ? z : x) || o.end<(vertical ? z : x),[type,expanded,x,y,z].join())
      }
    }
  }
})

test('자기 동의 층 높이는 바닥에서 지붕까지 이어진다',()=>{
  for (const row of placements) for (const floor of new Set([row.firstFloor,row.lastFloor])) {
    const {storeys,low,high} = stackHeights({...row,floor}), name = row.buildingId+' '+row.line
    assert.equal(low,-Math.round(floorBase(floor,row.buildingId)*1000))
    assert.ok(high>2500,name)
    assert.equal(storeys.filter(y=>y<0).length,floor-1)
    assert.ok(storeys.every(y=>y>low && y<high),name)
  }
})
