// The furnished homes of the visitor: several layouts for every type, with
// and without the balcony extension. The place of a piece is in the axes of
// the plan, which a mirrored home shares.
export const setKey=(typeId,expanded)=>typeId+(expanded ? '' : '/비확장')
const blank=(id,name)=>({id,name,items:[]})
const number=n=>Number.isFinite(n)
const steps=60

function restoreItem(item) {
  if (typeof item?.product!=='string' || ![item.id,item.x,item.z].every(number)) return []
  const {id,product,look,x,z,y,turn,on,flip}=item
  return [{id,product,x,z,y:number(y) ? y : 0,turn:number(turn) ? turn : 0,
    ...(typeof look==='string' ? {look} : {}),...(on===false ? {on} : {}),...(flip===true ? {flip} : {})}]
}
export function restoreDecor(saved) {
  const sets={}
  for (const [key,set] of Object.entries(saved?.sets ?? {})) {
    const list=(Array.isArray(set?.list) ? set.list : []).filter(l=>number(l?.id) && Array.isArray(l.items))
      .map(l=>({id:l.id,name:typeof l.name==='string' ? l.name : '배치안',items:l.items.flatMap(restoreItem)}))
    if (list.length) sets[key]={active:list.some(l=>l.id===set.active) ? set.active : list[0].id,list}
  }
  const {typeId,buildingId,line,floor}=saved?.home ?? {}
  return {home:typeof typeId==='string' ? {typeId,buildingId,line,floor} : null,sets,history:{},selected:null}
}
export const savedDecor=({home,sets})=>({home,sets})

const firstSet={active:1,list:[blank(1,'배치안 1')]}
export const setOf=(state,key)=>state.sets[key] ?? firstSet
export function layoutOf(state,key) {
  const {active,list}=setOf(state,key)
  return list.find(l=>l.id===active)
}
const nextId=list=>Math.max(0,...list.map(l=>l.id))+1

// Actions name the set they belong to as `key`.
export function decorReducer(state,action) {
  const {key}=action, set=setOf(state,key), layout=layoutOf(state,key)
  const withSet=next=>({...state,sets:{...state.sets,[key]:next}})
  const slot=key+'/'+layout.id, past=state.history[slot] ?? {back:[],ahead:[]}
  function write(items,selected=state.selected,remember={back:[...past.back,layout.items].slice(-steps),ahead:[]}) {
    return {...withSet({...set,list:set.list.map(l=>l.id===layout.id ? {...l,items} : l)}),
      history:{...state.history,[slot]:remember},
      selected:items.some(i=>i.id===selected) ? selected : null}
  }
  const change=(id,patch)=>layout.items.map(item=>item.id===id ? {...item,...patch} : item)
  switch (action.type) {
    case 'home': return {...state,home:action.home,selected:null}
    case 'select': return state.selected===action.id ? state : {...state,selected:action.id}
    case 'add': {
      const id=nextId(layout.items)
      return write([...layout.items,{...action.item,id}],id)
    }
    // Several at once: a table takes its lamp along.
    case 'place': return write(layout.items.map(item=>action.moves[item.id] ? {...item,...action.moves[item.id]} : item))
    case 'change': return write(change(action.id,action.patch))
    case 'remove': return write(layout.items.filter(item=>item.id!==action.id))
    case 'undo': return past.back.length ? write(past.back.at(-1),state.selected,
      {back:past.back.slice(0,-1),ahead:[layout.items,...past.ahead]}) : state
    case 'redo': return past.ahead.length ? write(past.ahead[0],state.selected,
      {back:[...past.back,layout.items],ahead:past.ahead.slice(1)}) : state
    case 'switch': return {...withSet({...set,active:action.id}),selected:null}
    case 'new': {
      const id=nextId(set.list), names=new Set(set.list.map(l=>l.name))
      let n=set.list.length+1
      while (names.has('배치안 '+n)) n++
      return {...withSet({active:id,list:[...set.list,{...blank(id,'배치안 '+n),items:action.copy ? layout.items : []}]}),selected:null}
    }
    case 'rename': return withSet({...set,list:set.list.map(l=>l.id===layout.id ? {...l,name:action.name.trim() || l.name} : l)})
    case 'drop': {
      const list=set.list.filter(l=>l.id!==layout.id)
      return {...withSet(list.length ? {active:list.at(-1).id,list} : {active:layout.id+1,list:[blank(layout.id+1,'배치안 1')]}),selected:null}
    }
    default: return state
  }
}
export function undoable(state,key) {
  const {back=[],ahead=[]}=state.history[key+'/'+layoutOf(state,key).id] ?? {}
  return [back.length>0,ahead.length>0]
}
