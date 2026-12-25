import assert from 'node:assert/strict'
import test from 'node:test'
import { Raycaster, Vector3 } from 'three'
import { bathPanel, bathroomProducts } from '../plan/bathroomLayout.js'
import { getPlan } from '../plan/catalog.js'
import { roomAt } from '../plan/pointInRoom.js'
import { bathroomSpec } from './bathroom.js'
import { finish } from './materials.js'
import { buildModel } from './model.js'
import { clearAt } from './movement.js'
import { preset } from './options.js'
import { roomFaces } from './roomSurfaces.js'
import { modelTypes } from './types.js'

for (const id of modelTypes) test(id+' 욕실 벽과 거울장, 하부 센서등 및 기본 천장등 위치',()=>{
  for (const expanded of [true,false]) {
    const p=getPlan(id,expanded,!expanded,[],{lightBath:true,fan:true})
    const {vanities,ceiling}=p.installation
    const faces=roomFaces(p)
    const rooms=p.rooms.filter(r=>r.room.startsWith('욕실'))
    assert.equal(vanities.filter(c=>c.main).length,rooms.length)
    assert.equal(ceiling.filter(o=>o.kind==='sensor').length,expanded?rooms.length:0)
    for (const {item} of p.fittings) {
      if (item[0]==='wc') assert.ok(bathroomSpec(p,item,faces).paper)
    }
    for (const c of vanities) {
      const {room,start,width,item,wall,side,transposed,under}=c
      const point=(d,u)=>transposed?[u,wall+side*d]:[wall+side*d,u]
      assert.ok(bathroomSpec(p,item,faces).bar)
      assert.equal(under,id.endsWith('-P') && ['욕실 2','욕실 3'].includes(room))
      if (!under) {
        assert.ok(width>1400)
        assert.ok(start<c.toilet && c.toilet<start+width)
      } else if (c.toilet!==undefined) {
        assert.ok(start>c.toilet+300 || start+width<c.toilet-300)
      }
      for (const u of [start,start+width]) for (const d of [2,203]) {
        const [x,z]=point(d,u)
        assert.equal(roomAt(p,x,z),room)
        for (const {item:[kind,a,b,w,h]} of p.fittings) {
          if (kind==='bath'||kind==='shower') assert.ok(x<a || x>a+w || z<b || z>b+h)
        }
      }
      if (!c.main || !expanded) continue
      const sensor=ceiling.find(o=>o.kind==='sensor' && o.room===room)
      assert.deepEqual([sensor.x,sensor.z],point(124,start+width/2))
      assert.equal(sensor.y+22,c.bottom)
      assert.equal(transposed?sensor.w:sensor.d,width-84)
      const lamp=bathPanel(c),fan=ceiling.find(o=>o.kind==='fan' && o.room===room)
      for (const {x,z,w,d} of [lamp,sensor,fan]) {
        for (const a of [-1,1]) for (const b of [-1,1])
          assert.equal(roomAt(p,x+a*w/2,z+b*d/2),room)
      }
      assert.ok(Math.abs(lamp.x-fan.x)>=(lamp.w+fan.w)/2 || Math.abs(lamp.z-fan.z)>=(lamp.d+fan.d)/2)
    }
  }
})

test('마감표의 양변기, 세면기와 휴지걸이가 욕실별 기본 사양과 선택 옵션을 따른다',()=>{
  const p=getPlan('84A',true,false)
  assert.match(bathroomProducts(p,'욕실 1').toilet,/C-1055F/)
  assert.match(bathroomProducts(p,'욕실 2').toilet,/TCB-7000/)
  assert.match(bathroomProducts(p,'욕실 2').basin,/DL-522GN/)
  const ph=getPlan('197-P',true,false)
  assert.match(bathroomProducts(ph,'욕실 3').basin,/DL-631GN/)
  assert.match(bathroomProducts(ph,'욕실 4').toilet,/TCB-7000/)
  assert.match(bathroomProducts(ph,'욕실 4').holder,/SR933NTS/)
  assert.match(bathroomProducts(ph,'욕실 2').holder,/SR934NT/)
  const selected=getPlan('113',true,false,[],{bidet:true})
  for (const c of selected.installation.vanities)
    assert.match(bathroomProducts(selected,c.room).toilet,/플랫내추럴/)
})

test('욕실 살균 조명을 선택해도 기본 천장등을 유지하고 거울장과 함께 표시한다',()=>{
  for (const lightBath of [false,true]) {
    const p=getPlan('84A',true,false,[],{lightBath})
    const model=buildModel(p)
    try {
      const layout={sizes:{},shown:preset('basic',p.key)}
      model.show({inside:true,layout})
      const cabinet=model.root.getObjectByName('vanity/upper')
      assert.equal(cabinet.geometry.attributes.surface.array.includes(finish.light),lightBath)
      const {uniforms}=cabinet.material
      const strips=uniforms.vanityStrip.value
      assert.equal(strips.filter(s=>s.z!==0).length,lightBath?2:0)
      const roof=model.root.getObjectByName('shell/roof')
      for (const c of p.installation.vanities) {
        const {x,z}=bathPanel(c)
        const ray=new Raycaster(new Vector3(x,1800,z),new Vector3(0,1,0))
        const hit=ray.intersectObject(roof,false)[0]
        assert.equal(roof.geometry.attributes.surface.getX(hit.face.a),finish.light)
      }
      layout.shown=preset('empty')
      model.show({inside:true,layout})
      assert.equal(uniforms.vanityOn.value,lightBath)
      model.show({inside:true,layout:{...layout,powerOnly:true}})
      assert.ok(!cabinet.visible && !uniforms.vanityOn.value)
    } finally { model.dispose() }
  }
})

test('113 부부욕실은 욕조 수납부가 세면대 쪽을 향하고 레인샤워는 샤워실에만 있다',()=>{
  const p=getPlan('113',true,false)
  const tubs=p.fittings.filter(f=>f.item[0]==='bath').map(f=>bathroomSpec(p,f.item))
  assert.equal(tubs.length,2)
  assert.equal(tubs.filter(t=>t.reverseApron).length,1)
  assert.ok(tubs.every(t=>!t.rain))
  assert.ok(bathroomSpec(p,p.fittings.find(f=>f.item[0]==='shower').item).rain)
})

test('197-P 욕실 4 세로 샤워부스의 출입구에 고정 유리가 없다',()=>{
  const p=getPlan('197-P',true,false)
  const model=buildModel(p)
  try {
    model.show({inside:true})
    for (let x=44800;x>=44000;x-=50) assert.ok(clearAt(x,5025,model.obstacles))
  } finally { model.dispose() }
})
