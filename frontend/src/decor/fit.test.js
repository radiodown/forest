import assert from 'node:assert/strict'
import test from 'node:test'
import { getPlan } from '../plan/catalog.js'
import { roomAt } from '../plan/pointInRoom.js'
import { buildModel } from '../unit/model.js'
import { preset } from '../unit/options.js'
import { modelTypes } from '../unit/types.js'
import { catalog } from './catalog.js'
import { bounds, clear, freeSpot, gaps, hang, resized, riders, roomOf, silhouette, snap, support, surroundings, trouble } from './fit.js'

const empty={boxes:[],doors:[],shut:[]}
const at=(id,product,x,z,turn=0,y=0)=>({id,product,x,z,turn,y})

test('겹침, 벽과 문 자리를 알려 주고 러그와 의자는 겹쳐도 된다',()=>{
  const around={boxes:[[0,0,100,5000]],doors:[[2000,0,900,900]],shut:[]}
  const sofa=at(1,'kivik',1300,3000)
  assert.deepEqual(trouble(sofa,[sofa],around),[])
  assert.deepEqual(trouble({...sofa,x:1200},[],around),['wall'])
  assert.deepEqual(trouble({...sofa,z:800},[],around),['door'])
  assert.deepEqual(trouble(sofa,[at(2,'gladom',1300,3000)],around),['item'])
  assert.deepEqual(trouble(sofa,[at(2,'stoense200',1300,3000)],around),[])
  // A turned sofa reaches further than its middle.
  assert.deepEqual(trouble({...sofa,turn:45},[at(2,'gladom',2150,2200)],empty),['item'])
  assert.deepEqual(trouble(sofa,[at(2,'gladom',2150,2200)],empty),[])
})

test('의자는 등받이가 상판에 닿기 전까지만 식탁 밑에 들어간다',()=>{
  const table=at(1,'lisabo',0,0), chair=z=>at(2,'lisaboChair',0,z,180)
  const edge=catalog.lisabo.size[1]/2, [,deep]=catalog.lisaboChair.size
  assert.deepEqual(trouble(chair(edge+deep/2-300),[table],empty),[])
  assert.deepEqual(trouble(chair(edge+deep/2-420),[table],empty),['item'])
  assert.deepEqual(trouble(table,[chair(edge+deep/2-420)],empty),['item'])
  // Not under a coffee table.
  assert.deepEqual(trouble(chair(300),[at(1,'lackLarge',0,0)],empty),['item'])
})

test('DOCKSTA 네 방향에 PINNTORP가 식탁을 향해 들어간다',()=>{
  const plan=getPlan('84A',true,false,[],{}), model=buildModel(plan)
  try {
    model.show({inside:true,layout:{shown:preset('basic','84A')}})
    const around=surroundings(model), items=[]
    for (const product of ['docksta','pinntorp','pinntorp','pinntorp','pinntorp']) {
      const item={...freeSpot(product,undefined,items,around,plan),id:items.length+1}
      assert.deepEqual(trouble(item,items,around),[])
      items.push(item)
    }
    const [table,...chairs]=items
    assert.equal(new Set(chairs.map(c=>c.turn)).size,4)
    for (const {x,z,turn} of chairs) {
      const a=turn*Math.PI/180, distance=Math.hypot(table.x-x,table.z-z)
      assert.ok(Math.abs(x+Math.sin(a)*distance-table.x)<1 && Math.abs(z+Math.cos(a)*distance-table.z)<1)
      // The front lies under the top, clear of the 600 mm pedestal.
      const front=distance-catalog.pinntorp.size[1]/2
      assert.ok(front>300 && front<catalog.docksta.size[0]/2)
    }
  } finally {
    model.dispose()
  }
})

test('풋스툴은 윙체어 앞에, 서로 다른 협탁은 침대 양옆에 놓인다',()=>{
  const plan=getPlan('84A',true,false,[],{}), model=buildModel(plan)
  try {
    model.show({inside:true,layout:{shown:preset('basic','84A')}})
    const around=surroundings(model), items=[]
    const add=product=>{
      const item={...freeSpot(product,undefined,items,around,plan),id:items.length+1}
      assert.deepEqual(trouble(item,items,around),[],product)
      items.push(item)
      return item
    }
    const chair=add('strandmon'), foot=add('strandmonStool'), a=chair.turn*Math.PI/180
    assert.equal(foot.turn,chair.turn)
    assert.ok(Math.abs(foot.x-chair.x-800*Math.sin(a))<1 && Math.abs(foot.z-chair.z-800*Math.cos(a))<1)
    const bed=add('malm150'), first=add('brimnes'), second=add('nordkisa')
    const right=({x,z})=>(x-bed.x)*Math.cos(bed.turn*Math.PI/180)-(z-bed.z)*Math.sin(bed.turn*Math.PI/180)
    assert.ok(right(first)*right(second)<0)
    assert.equal(second.turn,bed.turn)
    const lamp=add('naevlinge')
    assert.equal(lamp.y,675)
    assert.deepEqual(riders(second,items),[lamp])
  } finally {
    model.dispose()
  }
})

test('벽과 옆 가구에 달라붙고, 벽에 걸리면 밖으로 밀려난다',()=>{
  const around={boxes:[[0,0,100,5000]],doors:[],shut:[]}
  const [w]=catalog.billyTall.size
  assert.equal(snap(at(1,'billyTall',100+w/2+40,2000),[],around).x,100+w/2)
  assert.equal(snap(at(1,'billyTall',100+w/2+200,2000),[],around).x,100+w/2+200)
  const next=snap(at(2,'billyTall',2000+w+30,2020),[at(1,'billyTall',2000,2000)],empty)
  assert.deepEqual([next.x,next.z],[2000+w,2000])
  const out=clear(at(1,'billyTall',300,2000),around)
  assert.ok(Math.abs(bounds(out)[0]-100)<1)
})

test('빈 거리는 벽, 가구와 닫힌 문까지 잰다',()=>{
  const around={boxes:[[0,0,100,5000]],doors:[],shut:[[4000,0,50,5000]]}
  const found=gaps(at(1,'gladom',1000,1000),[at(2,'kivik',1000,3000)],around)
  const near=side=>found.find(g=>String(g.side)===String(side))
  assert.equal(near([-1,0]).gap,1000-225-100)
  assert.equal(near([1,0]).gap,4000-1225)
  assert.equal(near([0,1]).gap,3000-475-1225)
  assert.ok(near([0,-1]).open)
})

test('탁상 조명은 상판 높이에 서고 가구를 따라간다',()=>{
  const desk=at(1,'lagkaptenAlex',1000,1000), lamp=at(2,'tizio',800,900)
  const placed={...lamp,y:support(lamp,[desk])}
  assert.equal(placed.y,catalog.lagkaptenAlex.top)
  assert.equal(support({...lamp,x:3000},[desk]),0)
  assert.deepEqual(riders(desk,[desk,placed]),[placed])
  assert.deepEqual(riders(desk,[desk,{...placed,x:3000}]),[])
})

test('크기를 바꾸면 벽이나 옆 가구에 붙은 쪽은 그대로 있고 위에 놓은 물건이 따라온다',()=>{
  // Against the wall behind it and the one at its left.
  const around={boxes:[[0,0,100,5000],[0,0,5000,100]],doors:[],shut:[]}
  const shelf=at(1,'kallax42',100+1465/2,100+195), [small]=resized(shelf,'kallax22',[shelf],around)
  assert.deepEqual([small.product,small.x,small.z],['kallax22',100+765/2,295])
  assert.equal(resized(small,'kallax55',[small],around)[0].x,100+1820/2)
  // In the open it grows to both sides, or to the one that is free.
  const free={...shelf,x:2500}, near=at(2,'gladom',2500-1465/2-225-40,295)
  assert.equal(resized(free,'kallax55',[free],around)[0].x,2500)
  assert.equal(resized(free,'kallax55',[free,near],around)[0].x,2500+(1820-1465)/2)
  // The same with its back to the right wall.
  const turned=at(1,'kallax42',4000,1000,270), beside=at(2,'billyTall',4000,1000+1465/2+400,270)
  assert.equal(resized(turned,'kallax22',[turned,beside],around)[0].z,1000+(1465-765)/2)

  const left=at(3,'ls50',2500-600,295,0,765), middle=at(4,'leak',2500,295,0,765)
  const [next,l,m]=resized(free,'kallax23',[free,left,middle],around)
  assert.deepEqual([next.x,l.x,l.y,m.x,m.y],[2500,2500-(765-200)/2,1115,2500,1115])
  const [high,same]=resized(free,'kallax55',[free,left],around)
  assert.deepEqual([high.x,same.x,same.y],[2500,left.x,1820])
})

test('긴 의자가 있는 소파는 L자로 자리를 차지한다',()=>{
  const sofa=at(1,'jaettebo',0,0), notch=x=>at(2,'gladom',x,500)
  // The chaise is at the left of the visitor who looks at the front.
  assert.deepEqual(trouble(notch(400),[sofa],empty),[])
  assert.deepEqual(trouble(notch(-400),[sofa],empty),['item'])
  // A mirrored home shows the plan reflected, so there it is the other half.
  const mirrored={...empty,mirrored:true}
  assert.deepEqual(trouble(notch(400),[sofa],mirrored),['item'])
  assert.deepEqual(trouble(notch(-400),[sofa],mirrored),[])
  assert.deepEqual(trouble(sofa,[],{...empty,boxes:[[500,300,400,400]]}),[])
  assert.deepEqual(trouble({...sofa,turn:180},[],{...empty,boxes:[[-900,-700,400,400]]}),[])
  // The next piece stands against the seat, not against the chaise.
  assert.equal(snap(at(2,'gladom',400,150+225+40),[sofa],empty).z,150+225)
  const outline=silhouette(sofa,false)
  assert.equal(outline.length,8)
  assert.deepEqual([Math.min(...outline.map(p=>p[0])),Math.max(...outline.map(p=>p[1]))],[-950,800])
})

test('스피커와 앰프는 TV장 위에 앞을 보고, 스탠드형은 그 양옆에 선다',()=>{
  const plan=getPlan('84A',true,false,[],{}), model=buildModel(plan)
  try {
    model.show({inside:true,layout:{shown:preset('basic','84A')}})
    const around=surroundings(model), items=[]
    const add=product=>{ const item={...freeSpot(product,undefined,items,around,plan),id:items.length+1}; items.push(item); return item }
    add('kivik')
    const bench=add('bestaLong'), left=add('ls50'), right=add('ls50'), amp=add('leak'), floor=[add('linton'),add('linton')]
    for (const item of [left,right,amp]) assert.deepEqual([item.y,item.turn],[380,bench.turn])
    assert.ok(Math.abs((left.z+right.z)/2-bench.z)<2 && Math.abs(left.z-right.z)>1200)
    assert.ok(Math.abs(amp.z-bench.z)<2)
    for (const item of floor) assert.deepEqual([item.y,item.turn],[0,bench.turn])
    assert.ok((floor[0].z-bench.z)*(floor[1].z-bench.z)<0)
    for (const item of items) assert.deepEqual(trouble(item,items,around),[],item.product)
    // Two things on one table can be in each other's way.
    assert.deepEqual(trouble({...left,z:amp.z},items.filter(i=>i!==left),around),['item'])
    assert.deepEqual(riders(bench,items),[left,right,amp])
  } finally {
    model.dispose()
  }
})

test('모든 타입에서 새 가구가 벽과 문을 피해 알맞은 방에 놓인다',()=>{
  const wanted=['ektorp','stoense200','lackLarge','bestaDoors','lisabo','lisaboChair','lisaboChair','lisaboChair','lisaboChair',
    'malm150','brimnes','brimnes','lagkaptenAlex','markus','tizio','tolomeoFloor']
  const more=['jaettebo','stockholm','bestaLong','linton','linton','leak','isjakt','stenared','brimnesWardrobe','alex']
  for (const type of modelTypes) for (const expanded of [true,false]) {
    const plan=getPlan(type,expanded,false,[],{}), model=buildModel(plan)
    try {
      model.show({inside:true,layout:{shown:preset('basic',type)}})
      const around=surroundings(model), items=[]
      for (const product of wanted) {
        const item={...freeSpot(product,undefined,items,around,plan),id:items.length+1}
        assert.deepEqual(trouble(item,items,around),[],[type,expanded,product].join(' '))
        assert.ok(roomAt(plan,item.x,item.z),[type,expanded,product].join(' '))
        items.push(item)
      }
      const room=n=>roomAt(plan,items[n].x,items[n].z)
      assert.equal(room(0),'거실',type)
      assert.match(room(9),/^침실/,type)
      assert.equal(room(12),room(13),type)
      assert.equal(items[14].y,catalog.lagkaptenAlex.top,type)
      items.length=0
      for (const product of expanded ? more : []) {
        const item={...freeSpot(product,undefined,items,around,plan),id:items.length+1}
        assert.deepEqual(trouble(item,items,around),[],[type,product].join(' '))
        assert.ok(roomAt(plan,item.x,item.z),[type,product].join(' '))
        items.push(item)
      }
    } finally {
      model.dispose()
    }
  }
})

test('벽걸이 TV는 벽에만 걸리고, 아래 가구와는 높이가 겹칠 때만 부딪힌다',()=>{
  const around={boxes:[[0,0,5000,100]],doors:[],shut:[],panes:[[3000,900,60,1500,1200,20]]}
  const [w,d,h]=catalog.oled65Wall.size, tv=at(1,'oled65Wall',1000,100+d/2,0,catalog.oled65Wall.hung)
  assert.deepEqual(trouble(tv,[],around),[])
  assert.deepEqual(trouble({...tv,z:400},[],around),['loose'])
  assert.deepEqual(trouble({...tv,x:3700},[],around),['loose'])
  const bench=at(2,'bestaDoors',1000,310), shelf=at(3,'billyLow',1000,240)
  assert.deepEqual(trouble(tv,[bench],around),[])
  assert.deepEqual(trouble(bench,[tv],around),[])
  assert.deepEqual(trouble(tv,[shelf],around),['item'])
  assert.deepEqual(trouble({...tv,y:catalog.billyLow.size[2]},[shelf],around),[])
  // It is not a rider of the bench, and stays as high when that moves.
  assert.deepEqual(riders(bench,[tv,bench]),[])
  assert.equal(support(tv,[bench]),tv.y)
  // Dragged near a wall it turns to the room, over the middle of the bench.
  const pulled=snap(hang({...tv,x:1050,z:380,turn:90},around),[bench],around)
  assert.deepEqual([pulled.x,pulled.z,pulled.turn],[1000,100+d/2,0])
  assert.equal(hang({...tv,z:1500},around).z,1500)
  // The distance to the sofa in front of it counts, not that to a low table.
  const room=[at(4,'kivik',1000,3475,180),at(5,'lackLarge',1000,2000)]
  assert.equal(gaps(tv,room,around).find(g=>g.side[1]===1).gap,3000-100-d)
  assert.ok(w>1400 && h>800)
})

test('TV는 스탠드와 벽걸이를 오가고, 크기를 바꿔도 걸어 둔 높이의 가운데를 지킨다',()=>{
  const around={boxes:[[0,0,5000,100]],doors:[],shut:[]}
  const bench=at(2,'bestaDoors',1000,310), tv=at(1,'oled65Wall',1000,122.5,0,637)
  const [stood]=resized(tv,'oled65',[tv,bench],around)
  assert.deepEqual([stood.x,stood.y,stood.turn],[1000,500,0])
  assert.ok(Math.abs(stood.z-(100+20+230/2))<1)
  assert.deepEqual(trouble(stood,[bench],around),[])
  const [back]=resized(stood,'oled65Wall',[stood,bench],around)
  assert.deepEqual([back.x,back.z,back.y],[1000,122.5,637])
  const [next]=resized({...tv,y:900},'oled55Wall',[tv,bench],around)
  assert.equal(next.y+catalog.oled55Wall.size[2]/2,900+catalog.oled65Wall.size[2]/2)
  assert.equal(resized(tv,'oled55Wall',[tv,bench],around)[0].y,catalog.oled55Wall.hung)
  // Without a bench it stands on the floor, its back at the wall.
  const [floor]=resized(tv,'oled65',[tv],around)
  assert.deepEqual([floor.y,floor.z],[0,100+230/2])
  // A deeper refrigerator grows to the front.
  const fridge=at(3,'fridge615',2500,100+683/2), [deep]=resized(fridge,'fridge875',[fridge],around)
  assert.deepEqual([deep.x,deep.z],[2500,100+930/2])
})

test('건조기는 짝이 되는 세탁기 위에 쌓이고 함께 움직인다',()=>{
  for (const [below,above] of [['washer','dryer'],['aiWasher','aiDryer']]) {
    const washer=at(1,below,1000,540), dryer=at(2,above,1100,640,90)
    const on=snap(dryer,[washer],empty)
    assert.deepEqual([on.x,on.z,on.turn],[1000,540,0])
    const stacked={...on,y:support(on,[washer])}
    assert.equal(stacked.y,984)
    assert.deepEqual(trouble(stacked,[washer],empty),[])
    assert.deepEqual(riders(washer,[washer,stacked]),[stacked])
    // Nothing else carries a dryer.
    for (const other of ['bestaDoors','aiCombo','trom']) assert.equal(support({...dryer,x:4000},[at(3,other,4000,640)]),0)
  }
})

test('모든 타입에서 냉장고는 냉장고장에, 세탁기와 건조기는 도면의 자리에 놓인다',()=>{
  const wanted=['kivik','bestaDoors','frame65Wall','fridge615','washer','dryer','styler','stanbyme','robot','purifier']
  for (const type of modelTypes) for (const expanded of [true,false]) {
    const plan=getPlan(type,expanded,false,[],{}), model=buildModel(plan), where=[type,expanded].join(' ')
    try {
      model.show({inside:true,layout:{shown:preset('basic',type)}})
      const around=surroundings(model), items=[]
      for (const product of wanted) {
        const item={...freeSpot(product,undefined,items,around,plan),id:items.length+1}
        assert.deepEqual(trouble(item,items,around),[],[where,product].join(' '))
        assert.ok(roomOf(plan,item),[where,product].join(' '))
        items.push(item)
      }
      const [,,tv,fridge,washer,dryer]=items, room=item=>roomOf(plan,item)
      assert.equal(room(tv),'거실',where)
      assert.equal(room(fridge),'주방',where)
      const bay=plan.fittings.find(f=>f.bay)?.bay
      if (bay) {
        const [x,z,w,d]=bay.opening
        assert.ok(fridge.x>x && fridge.x<x+w && fridge.z>z && fridge.z<z+d,where)
      }
      assert.match(room(washer),expanded ? /^다용도실$/ : /^발코니/,where)
      assert.equal(room(dryer),room(washer),where)
      assert.ok(dryer.y===984 ? dryer.x===washer.x && dryer.z===washer.z
        : Math.abs(Math.hypot(dryer.x-washer.x,dryer.z-washer.z)-686)<3,where)
      const drawn=plan.fittings.find(f=>f.item[0]==='washer')?.item
      if (drawn) assert.ok(Math.hypot(washer.x-drawn[1],washer.z-drawn[2])<260,where)
      // Any other washing machine finds the same place in an empty home.
      for (const [product] of Object.entries(catalog).filter(([id,p])=>p.place==='washer' && !p.onto && id!=='washer')) {
        const item={...freeSpot(product,undefined,[],around,plan),id:1}, at=[where,product].join(' ')
        assert.deepEqual(trouble(item,[],around),[],at)
        assert.equal(room(item),room(washer),at)
        if (drawn) assert.ok(Math.hypot(item.x-drawn[1],item.z-drawn[2])<260,at)
      }
    } finally {
      model.dispose()
    }
  }
})
