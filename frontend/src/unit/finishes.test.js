import assert from 'node:assert/strict'
import test from 'node:test'
import { Color, Raycaster, Texture, TextureLoader, Vector3 } from 'three'
import { getPlan } from '../plan/catalog.js'
import { ceilingHeightFor } from '../plan/ceilingLayout.js'
import { openingSides } from '../plan/doors.js'
import { boardSize, floorTile, floorTiles, wideBoards } from '../plan/flooring.js'
import atlas from './finishes.json' with { type:'json' }
import details from './finishDetails.json' with { type:'json' }
import { finishes, sample, tileSize } from './finishes.js'
import { clad, kitchenTiles, roomFaces } from './roomSurfaces.js'
import { finish, finishSheets, surfaceMaterial } from './materials.js'
import { buildModel } from './model.js'
import { preset } from './options.js'
import { modelTypes } from './types.js'
import { bathroomSpec } from './bathroom.js'
import { panelFinish } from './installedServices.js'
import { furnishedOpening } from '../plan/paidOptions.js'

// Check the actual vertices, including the two poses used by the floor plan.
function checkLeaf(door,[tone,,index,code]) {
  const expected=new Color(tone)
  const crop=mesh=>{
    const {surface,swatch,uv,color}=mesh.geometry.attributes
    assert.equal(uv.count,surface.count)
    assert.ok(surface.array.includes(finish.satin))
    const first=surface.array.indexOf(finish.leaf)
    assert.ok(first>=0)
    assert.equal(new Color().fromBufferAttribute(color,first).getHex(),expected.getHex(),code)
    let left=1,right=0,bottom=1,top=0
    for (let i=0;i<surface.count;i++) {
      if (surface.getX(i)!==finish.leaf) continue
      assert.equal(swatch.getX(i),index,door.rooms.join('/')+' '+code)
      left=Math.min(left,uv.getX(i))
      right=Math.max(right,uv.getX(i))
      bottom=Math.min(bottom,uv.getY(i))
      top=Math.max(top,uv.getY(i))
    }
    assert.ok(0<left && left<right && right<1 && 0<bottom && bottom<top && top<1)
    return [left,right,bottom,top]
  }
  const full=crop(door.closed), low=crop(door.closedLow)
  // Rounding the bevel on the slightly shorter open leaf can shift the
  // bounds by a fraction of a texel. The crop must stay within 0.1 pixel.
  const {columns,width,height}=details.films
  const same=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])*(i<2?width/columns:height)<.1)
  assert.ok(same(crop(door.open),full))
  assert.ok(same(crop(door.openLow),low))
  assert.deepEqual(full.slice(0,3),low.slice(0,3))
  assert.ok(full[3]>low[3])
  return full
}

test('문과 창호, 선반과 복도에서 같은 PVC 품번은 결 방향과 무관하게 바탕색이 같다',()=>{
  for (const key of ['74','84A','113']) {
    const f=finishes({key},{hall:'sheet'})
    for (const [door,other] of [[f.roomDoor,f.trim],[f.turningDoor,f.window]]) {
      const [tone,kind,index,code]=door
      assert.equal(kind,'doorFilm')
      assert.equal(index,other[2])
      if (other===f.window) assert.deepEqual(other,[tone,'windowPVC',index,code])
      else assert.deepEqual(other,[tone,'stile',index,code])
      const {r,g,b}=new Color(tone).convertLinearToSRGB()
      assert.ok(r>=g && g>=b && (r-b)*255<7,code)
    }
    assert.deepEqual(f.room('복도').wall,[f.trim[0],'wallPanel',f.trim[2],f.trim[3],'hallWall'])
    assert.deepEqual(f.rack,f.roomDoor)
    assert.deepEqual(f.cabinet,sample(f.cabinet[3],'sheet'))
  }
})

test('실내 걸레받이는 방문 시트, 현관은 천연석, 발코니는 벽면 도장으로 구분한다',()=>{
  for (const type of modelTypes) for (const expanded of [true,false]) {
    const plan=getPlan(type,expanded)
    for (const options of [{},{hall:'sheet',living:'ceramic',floor:'kencha'}]) {
      const f=finishes(plan,options)
      for (const name of ['거실','침실 1','주방','복도']) assert.deepEqual(f.room(name).skirt,f.roomDoor)
      assert.deepEqual(f.room('현관').skirt,sample('지정 천연석','stone'))
      assert.equal(f.room('욕실 1').skirt,undefined)
      for (const name of ['발코니','다용도실','실외기실'])
        assert.deepEqual(f.room(name).skirt,sample('HB0180'))
    }
  }
  const f=finishes({key:'84A'})
  const face={vertical:false,axis:0,side:1,start:0,end:1000}
  for (const [room,art,depth] of [['거실',false,11],['현관',false,11],['발코니',false,2],
    ['욕실 1',false,0],['거실',true,0]]) {
    const layer=()=>({boxes:[],box(...args){this.boxes.push(args)}})
    const base=layer(), upper=layer(), slice=layer()
    clad({base,upper,slice},[{...face,room,art}],f,1050,2400)
    assert.deepEqual(base.boxes,depth?[[0,0,0,1000,depth,65,f.room(room).skirt]]:[])
    for (const [part,top] of [[upper,2400],[slice,1050]]) {
      const [,,bottom,,wallDepth,height]=part.boxes[0]
      assert.equal(bottom,room==='발코니'?65:0)
      assert.equal(bottom+height,top)
      if (room==='발코니') assert.equal(wallDepth,depth)
    }
  }
})

test('벽 타일·세라믹·가구의 확대 견본과 문·벽지의 사진 번호가 겹치지 않는다',()=>{
  const {panels,films,papers}=details
  const photos=[...panels.codes,...films.codes,...papers.codes]
  assert.equal(new Set(photos).size,photos.length)
  for (const code of photos) assert.ok(atlas.cells[code],code)
  for (const id of modelTypes) {
    const plan=getPlan(id,true)
    for (const selection of [{},{living:'ceramic',kitchen:'ceramic',doors:'special'}]) {
      const f=finishes(plan,selection)
      const faces=[f.art,f.splash,f.room('욕실 1').wall,f.room('욕실 2').wall]
      if (selection.kitchen) faces.push(f.top)
      for (const paint of faces) assert.ok(panels.codes.includes(paint[3]),paint[3])
    }
  }
})

test('복도특화의 침실 쪽 시트와 신발장·팬트리 쪽 PET 패널을 따로 적용한다',()=>{
  for (const id of ['84A','99','113']) {
    const plan=getPlan(id,true,false,[],{hall:true})
    const f=finishes(plan)
    const faces=roomFaces(plan).filter(face=>face.room==='복도' && !face.vertical)
    const side=x=>faces.find(face=>face.side===1 && face.start<x && x<face.end)
    const bedroom=faces.find(face=>face.side===-1 && face.end-face.start>1800)
    assert.equal(panelFinish(plan,bedroom,f),undefined)
    assert.equal(f.room('복도').wall[1],'wallPanel')
    assert.equal(panelFinish(plan,side(2040),f)[3],id==='84A'?'KAEL8-SR':'NCAC1-SR')
    assert.equal(panelFinish(plan,side(4700),f)[3],id==='84A'?'KAEL8-SR':'KAEA2-SR')
  }
})

test('주방·드레스룸 특화 후에도 팬트리 안쪽은 PVC 선반, 바깥쪽은 PET 도어다',()=>{
  for (const id of modelTypes) {
    const plan=getPlan(id,true,true,[],{kitchen:true,fridge:'collectionTrio',hood:true,
      dress:id==='113'?'split':true,dress4:true,bedroom:'storage'})
    const f=finishes(plan)
    const small=['63','74'].includes(id), medium=id.startsWith('84')
    const pvc=small?'YQ2906-G3':medium?'P1MK5T':'YQ4801-L8'
    const pet=small?'KWH203EMT':medium?'KAEL8-SR':'KAEA2-SR'
    assert.equal(f.rack[3],pvc)
    assert.equal(f.kitchenPantry[3],pet)
    assert.equal(f.hood[3],small||medium?'실버':'브론즈')
    const model=buildModel(plan)
    try {
      model.show({inside:true,layout:{shown:preset('basic',plan.key)}})
      const parts=model.root.children.filter(m=>/^(?:pantry\d|kitchenPantry|dress(?:Extra|\d)?)\//.test(m.name))
      const axes=new Set()
      for (const mesh of parts) {
        const {surface,swatch}=mesh.geometry.attributes
        const id=mesh.name.split('/')[0]
        const upgraded=plan.fittings.some(r=>r.item[5]===id && ['dress','dress4'].includes(r.option))
        const code=upgraded?f.shelf[3]:pvc
        for (let i=0;i<surface.count;i++) {
          const kind=surface.getX(i)
          if (kind!==finish.shelfX && kind!==finish.shelfZ) continue
          axes.add(kind)
          assert.equal(swatch.getX(i),atlas.cells[code].index,plan.key+' '+mesh.name)
        }
        if (id.includes('antry')) {
          assert.ok(surface.array.includes(finish.metal),mesh.name)
          assert.ok(!swatch.array.includes(f.pantry[2]),mesh.name)
        }
      }
      assert.equal(axes.size,2,id)
      for (const raw of plan.geometry.openings) {
        const o=furnishedOpening(plan,raw)
        if (!o.pantry) continue
        const mid=(o.start+o.end)/2
        const door=model.doors.find(d=>d.at[0]===(o.vertical?o.axis:mid) && d.at[1]===(o.vertical?mid:o.axis))
        for (const pose of [door.open,door.closed]) assert.ok(pose.geometry.attributes.swatch.array.includes(atlas.cells[pet].index))
      }
      const glass=model.root.getObjectByName('fridge/base').geometry.attributes
      const tone=new Color(f.fridgeDoor[0])
      assert.ok(glass.surface.array.includes(finish.applianceGlass))
      for (let i=0;i<glass.surface.count;i++) if (glass.surface.getX(i)===finish.applianceGlass)
        assert.equal(new Color().fromBufferAttribute(glass.color,i).getHex(),tone.getHex())
      if (id==='192-P' || id==='197-P') {
        assert.equal(plan.selection.hood,true)
        const {color,surface}=model.root.getObjectByName('overhead/upper').geometry.attributes
        assert.ok(surface.array.some((k,i)=>k===finish.metal &&
          new Color().fromBufferAttribute(color,i).getHexString()==='a78b73'),id)
      }
    } finally { model.dispose() }
  }
})

test('벽지 색 보정 후에도 방별 품번과 견본의 밝기, 천장지와 수납공간 마감이 유지된다',()=>{
  const luminance=hex=>{
    const {r,g,b}=new Color(hex)
    return .2126*r+.7152*g+.0722*b
  }
  for (const [keys,living,master,bedroom,storage] of [
    [['63','74'],'BC6322-2','4250-1','10362-3','88263-6'],
    [['84A','84B','84C'],'360-2','C5200-1','10348-7','88244-6'],
    [['99','113','152','171','192','197'],'4240-3','10450-5','BC6327-2','7085-18'],
  ]) for (const key of keys) {
    const f=finishes({key})
    assert.deepEqual(f.ceiling,sample('R82187-2','wall'))
    for (const name of ['드레스룸','팬트리 1'])
      assert.deepEqual(f.room(name).wall,sample(storage,'wall'))
    for (const [name,code] of [['거실',living],['복도',living],['침실 1',master],['침실 2',bedroom]]) {
      const [tone,kind,index,sku]=f.room(name).wall
      const original=sample(code,'wall')
      assert.deepEqual([kind,index,sku],original.slice(1))
      assert.ok(Math.abs(luminance(tone)-luminance(original[0]))<.01,code)
      if (code==='BC6322-2' || code==='C5200-1') assert.equal(tone,original[0])
      else {
        const {r,g,b}=new Color(tone).convertLinearToSRGB()
        assert.ok(r>=g && g>=b && (g-b)*255<8,code)
      }
    }
  }
})

test('타입별 바닥 견본과 유상 마루 두 색상은 문·벽지와 타일을 바꾸지 않는다',()=>{
  assert.deepEqual(boardSize,{oak:[95,900],wideOak:[161,1215]})
  assert.deepEqual(floorTiles,{entryTile:[600,600],bathTile:[300,300],balconyTile:[200,200]})
  const check=([,kind,index,code],surface,expected)=>{
    assert.equal(kind,surface)
    assert.equal(code,expected)
    assert.equal(details.floors.codes[index],expected)
  }
  for (const id of modelTypes) {
    const plan=getPlan(id,true,false)
    const {key}=plan
    const small=['63','74'].includes(key), medium=key.startsWith('84')
    const plain=finishes(plan)
    check(plain.wood,'oak','강마루 '+(small?key:medium?'84':'99'))
    check(finishes(plan,{floor:'wide'}).wood,'wideOak','광폭 강마루 '+(small?'63':medium?'84':'99'))
    check(plain.room('현관').floor,'entryTile',small?'IR BOLD WHITE':medium?'IR VILLY WHITE':'IR CROBA WHITE')
    check(plain.room('욕실 1').floor,'bathTile','IR SPO WHITE')
    for (const name of ['침실 1 발코니','실외기실','다용도실'])
      check(plain.room(name).floor,'balconyTile','NDD8454')
    for (const [floor,label] of Object.entries(wideBoards)) {
      const preview=finishes(plan,{floor})
      const applied=finishes(getPlan(id,true,false,[],{floor}),{floor:'wide'})
      check(applied.wood,'wideOak',label)
      assert.deepEqual(preview.wood,applied.wood)
      assert.ok(applied.groups.find(g=>g.id==='floor').installed)
      assert.deepEqual(applied.roomDoor,plain.roomDoor)
      for (const {room} of plan.rooms) {
        const ref=plain.room(room), actual=applied.room(room)
        assert.deepEqual(actual.wall,ref.wall)
        assert.deepEqual(actual.floor,floorTile(room)?ref.floor:applied.wood)
      }
    }
  }
})

test('크기가 다른 공용 견본이 캐시에 남아도 문·벽지와 바닥의 무늬가 섞이지 않는다',t=>{
  const loads=new Map()
  t.mock.method(TextureLoader.prototype,'load',(url,ready)=>{
    loads.set(new URL(url).pathname.split('/').pop(),ready)
  })
  const original=globalThis.document
  globalThis.document={}
  let sheets,surface,next
  try {
    sheets=finishSheets()
    surface=surfaceMaterial(getPlan('84A',true,false),sheets)
    const {uniforms}=surface.material
    const stale=new Texture({width:atlas.columns*384,height:(atlas.rows+1)*160})
    loads.get('finishes.jpg')(stale)
    assert.equal(uniforms.samples.value,null)
    assert.equal(uniforms.samplesReady.value,false)
    loads.get('wallpapers.jpg')(new Texture(details.papers))
    loads.get('door-films.jpg')(new Texture(details.films))
    assert.ok(uniforms.filmsReady.value && uniforms.papersReady.value)
    loads.get('flooring.jpg')(new Texture(details.papers))
    assert.equal(uniforms.floorsReady.value,false)
    loads.get('flooring.jpg')(new Texture(details.floors))
    assert.equal(uniforms.floorsReady.value,true)
    loads.get('panels.jpg')(new Texture(details.papers))
    assert.equal(uniforms.panelsReady.value,false)
    loads.get('panels.jpg')(new Texture(details.panels))
    assert.equal(uniforms.panelsReady.value,true)
    assert.equal(uniforms.samplesReady.value,false)
    loads.get('finishes.jpg')(new Texture({width:atlas.columns*384,height:atlas.rows*160}))
    assert.equal(uniforms.samplesReady.value,true)
    // Changing an option builds another material without loading again.
    assert.equal(TextureLoader.prototype.load.mock.callCount(),5)
    next=surfaceMaterial(getPlan('84A',true,false,[],{kitchen:true}),sheets)
    surface.dispose()
    assert.equal(TextureLoader.prototype.load.mock.callCount(),5)
    for (const name of ['samples','films','papers','floors','panels','grain'])
      assert.equal(next.material.uniforms[name],uniforms[name],name)
    assert.ok(next.material.uniforms.samplesReady.value)
  } finally {
    surface?.dispose()
    next?.dispose()
    sheets?.dispose()
    if (original===undefined) delete globalThis.document
    else globalThis.document=original
  }
})

test('84A 주방에서 다용도실 유리를 눌러 문을 열고 낮은 벽 보기로 전환한다',()=>{
  const model=buildModel(getPlan('84A',true,false))
  try {
    model.show({inside:true})
    model.root.updateMatrixWorld()
    const door=model.doors.find(d=>d.rooms.includes('다용도실'))
    const ray=new Raycaster(new Vector3(8000,1400,1565),new Vector3(1,0,0))
    assert.ok(model.toggleDoor(door))
    assert.ok(door.closedGlass.visible && !door.openGlass.visible)
    assert.ok(!ray.intersectObject(door.closed,false).length)
    assert.equal(model.pickDoor(ray),door)
    assert.ok(model.toggleDoor(door))
    assert.notEqual(model.pickDoor(ray),door)
    assert.ok(!door.closedGlass.visible && door.openGlass.visible)
    model.show({cutaway:true})
    assert.ok(door.openLow.visible && !door.openGlass.visible && !door.closedGlass.visible)
  } finally { model.dispose() }
})

test('기본시공의 규격과 타입별 품번',()=>{
  assert.deepEqual(tileSize.entryTile,[600,600])
  assert.deepEqual(tileSize.bathTile,[300,300])
  assert.deepEqual(tileSize.balconyTile,[200,200])
  assert.deepEqual(tileSize.artWall,[1200,600])
  for (const [key,entry,top,wall,trim] of [
    ['63','IR BOLD WHITE','ST-012','BC6322-2','YQ2906-G3'],
    ['84B','IR VILLY WHITE','LV562','360-2','P1MK5T'],
    ['113','IR CROBA WHITE','LV562','4240-3','YQ4801-L8'],
  ]) {
    const f=finishes({key})
    assert.equal(f.room('현관').floor[3],entry)
    assert.equal(f.top[3],top)
    assert.equal(f.room('거실').wall[3],wall)
    assert.equal(f.trim[3],trim)
  }
  assert.equal(finishes({key:'99'}).room('알파룸').wall[3],'BC6327-2')
  assert.equal(finishes({key:'171'}).room('알파룸').wall[3],'10450-5')
  assert.equal(finishes({key:'171'}).room('침실 4').wall[3],'BC6327-2')
  assert.equal(finishes({key:'192'}).room('침실 4').wall[3],'10450-5')
  assert.equal(finishes({key:'84B'}).room('침실 1 발코니').wall[3],'YA541')
  assert.equal(finishes({key:'113'}).tall[3],'KAEA2-SR')
  assert.equal(finishes({key:'171'}).upper[3],'KAEA2-SR')
  assert.equal(finishes({key:'152'}).upper[3],'멜라민 상부장')
})

test('기본시공은 전시 가구·유상 옵션과 도면 표기를 분리한다',()=>{
  const basic=preset('basic','84A')
  for (const id of ['entry','overhead','kitchen','bath','closet','equipment']) assert.ok(basic[id],id)
  for (const id of ['washer','ceiling','air','appliances','sofa','bathDecor','partition'])
    assert.ok(!(id in basic),id)
  assert.ok(!preset('plan').closet && !preset('plan').equipment)
  assert.ok(!preset('basic','74').closet3 && preset('basic','99').closet3)
})

test('63 주방은 조리대 옆면까지 타일이 이어지고 창을 가리지 않는다',()=>{
  const plan=getPlan('63',true,false)
  const tiles=[]
  const upper={box:(...args)=>tiles.push(args)}
  kitchenTiles({upper,slice:{box(){}}},plan,roomFaces(plan),finishes(plan).splash,1050,()=>1050)
  const covers=(x,z,y)=>tiles.some(([a,b,c,w,d,h])=>
    x>=a && x<=a+w && z>=b && z<=b+d && y>=c && y<=c+h)
  assert.ok(covers(9150,660,1100) && covers(9150,1400,1100))
  assert.ok(covers(7770,210,970) && !covers(7770,210,1100))
})

// Probe both steps on the finished face, including the side of the lintel
// that can be concealed by the upper panels of a fitted pantry.
function checkDoorHeads(plan,model,f) {
  const upper=model.root.getObjectByName('shell/upper')
  model.root.updateMatrixWorld(true)
  const ceiling=ceilingHeightFor(plan)
  for (const o of plan.geometry.openings) {
    if (o.kind!=='door' && o.kind!=='screen' && o.kind!=='cabinet') continue
    const mid=(o.start+o.end)/2
    for (const {room,face,sign} of openingSides(plan,o)) {
      const {skirt}=f.room(room)
      if (!skirt || skirt[3]==='HB0180') continue
      const n=face+sign*65
      const [x,z]=o.vertical?[n,mid]:[mid,n]
      const normal=o.vertical?new Vector3(-sign,0,0):new Vector3(0,0,-sign)
      normal.transformDirection(model.root.matrixWorld)
      for (const [below,depth] of [[17,22],[38,13]]) {
        const origin=new Vector3(x,ceiling-below,z).applyMatrix4(model.root.matrixWorld)
        const hit=new Raycaster(origin,normal).intersectObject(upper)[0]
        assert.ok(Math.abs(hit?.distance-(65-depth))<.1,[room,o.axis,mid,below].join(' '))
      }
    }
  }
}

// Verify the actual GPU buffers for both expansion states. An enabled
// surface needs the correct shader branch AND its own atlas coordinates.
for (const id of modelTypes) test(id+' 기본시공의 벽 양면과 실별 바닥, 주방 및 욕실 마감',()=>{
  for (const expanded of [true,false]) {
    const plan=getPlan(id,expanded,!expanded)
    const f=finishes(plan)
    const faces=roomFaces(plan)
    assert.ok(faces.some(face=>face.art && face.room==='거실'))
    assert.ok(faces.some(face=>face.threshold && face.room==='현관'))
    const model=buildModel(plan)
    const shown=preset('basic',plan.key)
    try {
      model.show({inside:true,layout:{shown}})
      checkDoorHeads(plan,model,f)
      const small=['63','74'].includes(id)
      const wood=small?'YQ2906-G3':id.startsWith('84')?'P1MK5T':'YQ4801-L8'
      const utility=small || id.startsWith('84')?'YQ2906-G3':'YQ4801-L8'
      assert.equal(f.trim[3],wood)
      assert.equal(f.rack[3],wood)
      const shelf=model.root.getObjectByName('pantry1/base').geometry.attributes
      assert.ok(shelf.surface.array.some((v,i)=>(v===finish.shelfX || v===finish.shelfZ)
        && shelf.swatch.getX(i)===f.rack[2]),id)
      assert.equal(f.roomDoor[3],wood)
      assert.equal(f.turningDoor[3],utility)
      for (const code of [wood,utility]) assert.ok(details.films.codes.includes(code))
      for (const name of ['거실','드레스룸','침실 1','침실 2'])
        assert.ok(details.papers.codes.includes(f.room(name).wall[3]))
      const bedrooms=[]
      for (const door of model.doors) {
        const turning=door.rooms.includes('다용도실')
        assert.equal(Boolean(door.closedGlass),turning)
        const paired=door.closed.userData.obstacles.length===2
        let film=turning?f.turningDoor:f.roomDoor
        if (paired && door.rooms.some(r=>r.includes('팬트리')))
          film=door.rooms.some(r=>/주방|조리대/.test(r))?f.kitchenPantry:f.pantry
        else if (paired && door.rooms.some(r=>r.includes('드레스룸'))) film=f.cabinet
        const crop=checkLeaf(door,film)
        if (door.rooms.some(r=>/^침실 [23]$/.test(r))) bedrooms.push(crop)
      }
      if (bedrooms.length>1) assert.notDeepEqual(bedrooms[0],bedrooms[1])
      const has=(name,[,kind,index=-1,code])=>{
        const mesh=model.root.getObjectByName(name)
        assert.ok(mesh?.visible,name)
        const {surface,swatch}=mesh.geometry.attributes
        assert.equal(surface.count,swatch.count)
        assert.ok(surface.array.some((v,i)=>v===finish[kind] && swatch.array[i]===index),
          [id,expanded,name,kind,code].join(' '))
      }
      has('shell/base',f.wood)
      has('shell/base',f.room('거실').skirt)
      has('shell/base',f.room('발코니').skirt)
      has('shell/base',[f.roomDoor[0],'stile',f.roomDoor[2]])
      has('shell/upper',f.roomDoor)
      has('shell/base',f.natural)
      has('shell/upper',f.art)
      has('shell/roof',f.ceiling)
      has('kitchen/base',f.top)
      has('kitchen/base',f.lower)
      has('shell/upper',f.splash)
      has('overhead/upper',f.upper)
      if (plan.fittings.some(({item})=>item[5]==='tall')) has('tall/upper',f.tall)
      assert.ok(model.root.getObjectByName('equipment/upper').visible)
      assert.equal(!!model.root.getObjectByName('equipment/roof')?.visible,expanded || !id.endsWith('-P'))
      for (const {room} of plan.rooms) {
        const m=f.room(room)
        has('shell/base',m.floor)
        has('shell/upper',m.wall)
        has('shell/roof',m.ceiling)
        if (room.startsWith('욕실')) {
          const wide=['192','197'].includes(plan.key)?3:['113','152','171'].includes(plan.key)?2:1
          assert.equal(m.wall[1],room==='욕실 '+wide?'bathWide':'bathTall')
        }
      }
      const toilets=plan.fittings.filter(({item})=>item[0]==='wc')
      assert.equal(toilets.filter(({item})=>bathroomSpec(plan,item).bidet).length,
        ['192','197'].includes(plan.key)?2:1)
      model.show({layout:{shown:preset('empty')}})
      has('shell/slice',f.art)
      has('shell/slice',f.splash)
      assert.ok(!model.root.getObjectByName('kitchen/base').visible)
      assert.ok(!model.root.getObjectByName('equipment/upper').visible)
    } finally { model.dispose() }
  }
})
