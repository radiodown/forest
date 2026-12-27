import assert from 'node:assert/strict'
import test from 'node:test'
import { decorReducer, layoutOf, restoreDecor, savedDecor, setKey, setOf, undoable } from './plans.js'

const key='84A', run=(state,...actions)=>actions.reduce((s,a)=>decorReducer(s,{key,...a}),state)
const sofa={product:'kivik',look:'beige',x:1,z:2,y:0,turn:90}
const items=state=>layoutOf(state,key).items

test('놓고 옮기고 지운 일을 되돌리고 다시 실행한다',()=>{
  let s=run(restoreDecor(null),{type:'add',item:sofa},{type:'add',item:sofa})
  assert.deepEqual([items(s).map(i=>i.id),s.selected],[[1,2],2])
  s=run(s,{type:'place',moves:{1:{x:50},2:{x:60}}},{type:'change',id:1,patch:{look:'blue'}},{type:'remove',id:2})
  assert.deepEqual([items(s).length,items(s)[0].x,items(s)[0].look,s.selected],[1,50,'blue',null])
  s=run(s,{type:'undo'},{type:'undo'},{type:'undo'})
  assert.deepEqual(items(s).map(i=>[i.id,i.x,i.look]),[[1,1,'beige'],[2,1,'beige']])
  assert.deepEqual(undoable(s,key),[true,true])
  s=run(s,{type:'redo'})
  assert.deepEqual(items(s).map(i=>i.x),[50,60])
  // Something new leaves nothing to do again.
  s=run(s,{type:'remove',id:1})
  assert.deepEqual(undoable(s,key),[true,false])
  assert.equal(run(s,{type:'redo'}),s)
})

test('타입과 확장 여부마다 여러 배치안을 따로 둔다',()=>{
  let s=run(restoreDecor(null),{type:'add',item:sofa},{type:'new',copy:true},{type:'remove',id:1},{type:'rename',name:' 둘째 '})
  assert.deepEqual(setOf(s,key).list.map(l=>[l.name,l.items.length]),[['배치안 1',1],['둘째',0]])
  assert.deepEqual(undoable(s,key),[true,false])
  s=run(s,{type:'switch',id:1})
  assert.equal(items(s).length,1)
  const bare=setKey('84A',false)
  assert.notEqual(bare,setKey('84A',true))
  assert.equal(layoutOf(s,bare).items.length,0)
  s=run(s,{type:'drop'},{type:'drop'})
  assert.deepEqual(setOf(s,key).list.map(l=>[l.name,l.items.length]),[['배치안 1',0]])
})

test('저장한 배치를 그대로 읽고 망가진 값은 건너뛴다',()=>{
  const s=run(restoreDecor(null),{type:'home',home:{typeId:'84A',buildingId:'216',line:1,floor:3}},
    {type:'add',item:{...sofa,flip:true}},{type:'add',item:{product:'tizio',x:3,z:4,y:730,turn:0,on:false}})
  const back=restoreDecor(JSON.parse(JSON.stringify(savedDecor(s))))
  assert.deepEqual([back.home,back.sets],[s.home,s.sets])
  assert.deepEqual(back.history,{})
  const broken=restoreDecor({home:{typeId:5},sets:{a:null,b:{list:'x'},c:{active:9,list:[{id:3,items:[null,{id:1},{id:2,product:'kivik',x:1,z:'2'},{id:4,product:'kivik',x:1,z:2}]}]}}})
  assert.equal(broken.home,null)
  assert.deepEqual(broken.sets,{c:{active:3,list:[{id:3,name:'배치안',items:[{id:4,product:'kivik',x:1,z:2,y:0,turn:0}]}]}})
})
