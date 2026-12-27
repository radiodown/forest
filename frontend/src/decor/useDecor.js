import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { readPreference, writePreference } from '../preferences.js'
import { decorReducer, layoutOf, restoreDecor, savedDecor, setKey, setOf, undoable } from './plans.js'

// The state that the list in the sidebar and the picture share. It knows
// nothing of the products, so the app can hold it without loading them.
// viewOf: the chosen home, if any -> the properties of its viewer.
export function useDecor(viewOf) {
  const [state,dispatch]=useReducer(decorReducer,null,()=>restoreDecor(readPreference('forest.decor')))
  const {home,sets,selected}=state
  useEffect(()=>{ writePreference('forest.decor',savedDecor({home,sets})) },[home,sets])
  const view=viewOf(home)
  const key=setKey(view.home.typeId,view.expansion[0])
  // What the picture knows: {wrong, rooms}, both by the number of a piece.
  const [seen,report]=useState({wrong:{},rooms:{}})
  const [evening,setEvening]=useState(false)
  // The tools of the viewer that is on the screen, see arrange.js.
  const tools=useRef(null)
  const [ready,setReady]=useState(false)
  const edit=useMemo(()=>({
    select:id=>dispatch({type:'select',key,id}),
    place:moves=>dispatch({type:'place',key,moves}),
    change:(id,patch)=>dispatch({type:'change',key,id,patch}),
    remove:id=>dispatch({type:'remove',key,id}),
    add:item=>dispatch({type:'add',key,item}),
    undo:()=>dispatch({type:'undo',key}),
    redo:()=>dispatch({type:'redo',key}),
    layout:(type,values)=>dispatch({type,key,...values}),
    report,
  }),[key])
  const link=useMemo(()=>next=>{ tools.current=next; setReady(!!next) },[])
  // The same number is another piece in another layout.
  useEffect(()=>()=>edit.select(null),[edit])
  const [canUndo,canRedo]=undoable(state,key)
  return {
    view,setHome:({typeId,buildingId,line,floor})=>dispatch({type:'home',home:{typeId,buildingId,line,floor}}),
    set:setOf(state,key),layout:layoutOf(state,key),selected,...seen,edit,tools,link,ready,canUndo,canRedo,
    evening,setEvening,
  }
}
