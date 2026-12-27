import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { getPlan } from '../plan/catalog.js'
import { buildModel } from '../unit/model.js'
import { planViews } from '../unit/movement.js'
import { builds } from './builds.js'
import { catalog, families, groups, memberOf, members } from './catalog.js'
import { cover } from './cover.js'
import { furnishing, shapeOf } from './furnish.js'
import { lampUniforms, maxLamps } from './lampLight.js'
import { sculpt } from './shapes.js'

const pictures=new URL('./pictures/',import.meta.url)
const firstLook=id=>Object.keys(catalog[id].looks)[0]
// One look for each shape of a product: a flag or another part in its paint
// changes more than the colour.
const shapeLooks=id=>[...new Map(Object.entries(catalog[id].looks).reverse().map(([look,{paint}])=>
  [JSON.stringify(Object.entries(paint).map(([part,value])=>Array.isArray(value) ? part : [part,value])),look])).values()]
const extent=({min,max})=>[max.x-min.x,max.z-min.z,max.y-min.y]

test('목록의 제품마다 치수, 제품번호, 가격, 그림과 형태가 있다',()=>{
  assert.deepEqual(Object.keys(builds).sort(),Object.keys(catalog).sort())
  const articles=new Map()
  for (const [id,{maker,group,name,size,looks,lamp,foot,reach,beams,family,cells}] of Object.entries(catalog)) {
    assert.ok(name && groups.some(([g])=>g===group),id)
    assert.ok(size.length===3 && size.every(n=>Number.isInteger(n) && n>0 && n<3100),id)
    assert.equal(!!lamp,group==='lamp')
    // A lamp with arms names its reach, any other one keeps its size.
    if (lamp) assert.ok(foot>0 && (reach ? reach>size[2] : maker==='IKEA'),id)
    const s=sculpt()
    builds[id](s,Object.values(looks)[0].paint)
    assert.equal(s.lamps.length,lamp ? beams ?? 1 : 0,id)
    for (const [look,{name,article,price,page,chip,paint}] of Object.entries(looks)) {
      const at=id+'/'+look
      assert.ok(name && /^#[0-9a-f]{6}$/.test(chip),at)
      // Apart from colours, bestaDoors says which kind of front it has.
      for (const [hex,kind] of Object.values(paint).filter(Array.isArray)) assert.ok(/^#[0-9a-f]{6}$/.test(hex) && kind in cover,at)
      if (maker==='IKEA') {
        assert.match(article,/^\d{3}\.\d{3}\.\d{2}$/,at)
        // The address ends with the article number.
        assert.ok(page.replace(/-s?(\d+)$/,'$1').endsWith(article.replaceAll('.','')),at)
        assert.ok(price===null || (Number.isInteger(price) && price>5000 && price<3e6),at)
      } else {
        assert.match(article,maker==='Artemide' ? /^A\d{6}$/ : /^[A-Z0-9][A-Za-z0-9 ]+$/,at)
        // No prices and no links for the others.
        assert.ok(price===null && page===null,at)
      }
      // The same loudspeaker comes with and without its stand, and a shelf
      // can lie on its side.
      const known=articles.get(article+look)
      assert.ok(group==='audio' || !known || (family && known===family+cells),at)
      articles.set(article+look,family+cells)
      assert.ok(existsSync(new URL(id+'-'+look+'.webp',pictures)),at)
    }
  }
  const all=Object.values(catalog).reduce((n,{looks})=>n+Object.keys(looks).length,0)
  assert.equal(readdirSync(pictures).length,all)
})

test('가구는 제조사가 공개한 치수 그대로다',()=>{
  let total=0
  for (const [id,{size,lamp,reach,foot,looks,flips,parts}] of Object.entries(catalog)) for (const look of shapeLooks(id)) {
    // As built by hand. What is left over is only the swell of a cushion.
    const s=sculpt()
    builds[id](s,looks[look].paint)
    if (!reach) extent(s.finish().geometry.boundingBox).forEach((n,i)=>
      assert.ok(Math.abs(n-size[i])<Math.max(12,size[i]*.02),[id,i,n,size[i]].join(' ')))
    for (const flip of flips ? [false,true] : [false]) {
      const {geometry,occluders,obstacles}=shapeOf({product:id,look,flip}), {boundingBox}=geometry
      if (!reach) {
        extent(boundingBox).forEach((n,i)=>assert.ok(Math.abs(n-size[i])<.5,[id,i,n,size[i]].join(' ')))
        assert.ok(Math.abs(boundingBox.min.y)<.1 && (foot || Math.abs(boundingBox.min.x+boundingBox.max.x)<.5),id)
      }
      for (const {array} of Object.values(geometry.attributes)) assert.ok(array.every(Number.isFinite),id)
      const {uv1}=geometry.attributes, count=geometry.index.count/3
      for (let i=0;i<uv1.count;i++) assert.ok(uv1.getX(i)>=0 && uv1.getX(i)<=1,id)
      assert.ok(count<19000,id+' '+count)
      if (!flip && look===firstLook(id)) total+=count
      assert.ok(occluders.length,id)
      if (!lamp && size[2]>60) assert.ok(obstacles.length,id)
      if (parts) assert.deepEqual(obstacles,parts,id)
    }
  }
  assert.ok(total/Object.keys(catalog).length<9000,String(total))
})

// Surfaces only show their front. Where the back of one is in view, there is
// a hole in the shape.
test('어느 쪽에서 보아도 가구의 안쪽이 드러나지 않는다',()=>{
  const n=260, depth=new Float32Array(n*n), back=new Uint8Array(n*n), rad=Math.PI/180
  for (const id of Object.keys(catalog)) for (const look of shapeLooks(id)) {
    const {geometry}=shapeOf({product:id,look}), p=geometry.attributes.position.array, index=geometry.index.array
    geometry.computeBoundingSphere()
    const {center,radius}=geometry.boundingSphere, x=new Float32Array(p.length/3), y=x.slice(), z=x.slice()
    for (const [turn,pitch] of [[25,20],[115,20],[205,20],[295,20],[340,55],[160,55],[70,86]]) {
      const [s,c,t,k]=[Math.sin(turn*rad),Math.cos(turn*rad),Math.sin(pitch*rad),Math.cos(pitch*rad)], scale=n/2/radius
      for (let i=0;i<x.length;i++) {
        const [a,b,d]=[p[3*i]-center.x,p[3*i+1]-center.y,p[3*i+2]-center.z], ahead=a*s+d*c
        x[i]=n/2+(a*c-d*s)*scale
        y[i]=n/2-(b*k-ahead*t)*scale
        z[i]=ahead*k+b*t
      }
      depth.fill(-Infinity)
      back.fill(0)
      for (let i=0;i<index.length;i+=3) {
        const [e,f,g]=[index[i],index[i+1],index[i+2]], area=(x[f]-x[e])*(y[g]-y[e])-(x[g]-x[e])*(y[f]-y[e])
        if (Math.abs(area)<1e-9) continue
        const x1=Math.floor(Math.max(x[e],x[f],x[g])-.5), y1=Math.floor(Math.max(y[e],y[f],y[g])-.5)
        for (let v=Math.ceil(Math.min(y[e],y[f],y[g])-.5);v<=y1;v++) for (let u=Math.ceil(Math.min(x[e],x[f],x[g])-.5);u<=x1;u++) {
          const q=((x[f]-u-.5)*(y[g]-v-.5)-(x[g]-u-.5)*(y[f]-v-.5))/area, r=((x[g]-u-.5)*(y[e]-v-.5)-(x[e]-u-.5)*(y[g]-v-.5))/area
          if (q<0 || r<0 || q+r>1) continue
          const at=q*z[e]+r*z[f]+(1-q-r)*z[g]
          if (at>depth[v*n+u]) { depth[v*n+u]=at; back[v*n+u]=area>0 ? 1 : 0 }
        }
      }
      const seen=back.reduce((sum,b)=>sum+b,0)
      assert.ok(seen<=8,[id,look,turn,pitch,seen].join(' '))
    }
  }
})

test('묶은 제품은 크기와 설치 방법을 모두 고를 수 있고, 벽걸이는 화면만의 치수다',()=>{
  for (const [family,{first,sizes,unit,turns,ways}] of Object.entries(families)) {
    const kin=members(family)
    assert.ok(kin.some(([id])=>id===first) && sizes && typeof unit==='string',family)
    for (const [id,{cells,way,name,maker}] of kin) {
      assert.equal(memberOf(family,cells,way),id)
      assert.ok(way===null || (turns && ways.includes(way)),id)
      assert.ok(name.includes(families[family].name.split(' ')[0]) && maker,id)
    }
  }
  for (const family of ['oled','frame']) for (const cells of new Set(members(family).map(([,p])=>p.cells))) {
    const [stood,hung]=['스탠드','벽걸이'].map(way=>catalog[memberOf(family,cells,way)])
    assert.ok(stood.table && !stood.hung && hung.hung>=600 && !hung.table)
    assert.ok(stood.size[0]===hung.size[0] && stood.size[1]>hung.size[1] && stood.size[2]>hung.size[2])
    // The width of a picture of 16:9 is .8716 of its diagonal.
    const picture=Number(cells)*25.4*.8716
    assert.ok(hung.size[0]>picture && hung.size[0]<picture+45,family+cells)
    // Room for the ceiling.
    assert.ok(hung.hung+hung.size[2]<2000)
  }
})

test('KALLAX는 배열과 방향으로 고르고, 눕히면 폭과 높이만 바뀐다',()=>{
  for (const [family,{first}] of Object.entries(families)) assert.equal(catalog[first].family,family)
  const kin=members('kallax'), of=cells=>kin.filter(([,p])=>p.cells===cells)
  assert.deepEqual([...new Set(kin.map(([,p])=>p.cells))],['1×4','2×2','2×3','2×4','3×3','3×4','4×4','5×5'])
  for (const [id,{cells,way,size:[w,d,h],looks}] of kin) {
    const [columns,rows]=cells.split('×').map(Number)
    assert.equal(memberOf('kallax',cells,way),id)
    assert.equal(d,390)
    assert.equal(way,columns===rows ? null : h>w ? '세로' : '가로',id)
    if (columns===rows) { assert.equal(of(cells).length,1); continue }
    const [,other]=of(cells).find(([key])=>key!==id)
    assert.deepEqual([other.size,other.looks],[[h,d,w],looks],id)
  }
  // A square one has no way of its own.
  assert.equal(memberOf('kallax','2×2','가로'),'kallax22')
  assert.equal(memberOf('kallax','2×4',null),'kallax24')
})

test('톨로미오와 티지오는 공개된 자세의 높이와 폭에 맞는다',()=>{
  const high=(product,pose)=>shapeOf({product,look:firstLook(product),pose}).geometry.boundingBox.max.y
  // One arm upright and one level: 1620 mm high. Both upright: 2260 mm.
  assert.ok(Math.abs(high('tolomeoFloor',{lower:0,upper:Math.PI/2,tilt:.5})-1620)<60)
  assert.ok(Math.abs(high('tolomeoFloor',{lower:0,upper:0,tilt:Math.PI*.85})-2260)<120)
  assert.ok(Math.abs(high('tolomeoTable',{lower:0,upper:Math.PI/2,tilt:.5})-645)<60)
  assert.ok(Math.abs(high('tizio',{lower:0,upper:Math.PI/2})-660)<40)
  assert.ok(Math.abs(high('tizio35',{lower:0,upper:Math.PI/2})-560)<40)
})

test('돌려 놓은 가구가 같은 자리를 막고, 치우면 원래대로 돌아간다',()=>{
  const plan=getPlan('84A',true,false,[],{}), model=buildModel(plan)
  const decor=furnishing({},{...model.root.children[0].material.uniforms,...lampUniforms()})
  try {
    model.show({inside:true})
    const before=model.obstacles.length, views=Object.keys(planViews(plan,model.obstacles))
    const area=()=>model.obstacles.slice(before).reduce((sum,[,,w,d])=>sum+w*d,0)
    const place=turn=>decor.show(model,plan,{items:[{id:1,product:'kivik',x:8200,z:7600,turn}]})
    assert.ok(place(0))
    const straight=area()
    assert.ok(Math.abs(straight-2280*950)<2280*10)
    place(90)
    assert.ok(Math.abs(area()-straight)<1)
    place(37)
    assert.ok(Math.abs(area()/straight-1)<.12)
    assert.deepEqual(Object.keys(planViews(plan,model.obstacles)),views)
    const items=[]
    decor.show(model,plan,{items})
    assert.equal(model.obstacles.length,before)
    assert.equal(decor.show(model,plan,{items}),false)
  } finally {
    model.dispose()
  }
})

test('바뀐 가구만 다시 만들고, 켜진 스탠드가 먼저 빛을 받는다',()=>{
  const plan=getPlan('84A',true,false,[],{}), model=buildModel(plan)
  const decor=furnishing({},{...model.root.children[0].material.uniforms,...lampUniforms()})
  const lampOf=id=>Math.max(...decor.placed.get(id).mesh.geometry.attributes.uv1.array.filter((_,i)=>i%2))
  try {
    model.show({inside:true})
    const lamp=(id,x,on)=>({id,product:'tolomeoFloor',x,z:8000,turn:0,...(on===false ? {on} : {})})
    const sofa={id:9,product:'kivik',x:8200,z:7600,turn:0}
    decor.show(model,plan,{items:[lamp(1,7000,false),lamp(2,8000),sofa]})
    assert.deepEqual([lampOf(1),lampOf(2)],[1,0])
    const {mesh}=decor.placed.get(9), other=decor.placed.get(2).mesh
    decor.show(model,plan,{items:[lamp(1,7000),lamp(2,8000),{...sofa,x:8300}]})
    assert.deepEqual([lampOf(1),lampOf(2)],[0,1])
    assert.equal(decor.placed.get(9).mesh,mesh)
    assert.equal(decor.placed.get(2).mesh,other)
    assert.equal(mesh.position.x,8300)
    decor.show(model,plan,{items:[{...sofa,x:8300,look:'leather'}]})
    assert.notEqual(decor.placed.get(9).mesh,mesh)
    assert.equal(decor.placed.size,1)
    assert.equal(maxLamps,4)
  } finally {
    model.dispose()
  }
})
