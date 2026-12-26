import { optionData } from './optionData.js'

// The option catalogue (printed pp. 19–22) gives W × H × D in mm.
// The price tables and finish schedules identify the kimchi column as BC1K4AA.
export const fridgeHeight=1860
const four={name:'M62BAAA332',title:'4도어 냉장·냉동고',doors:4,width:914,depth:698}
const three={name:'Z334AAA151',title:'3도어 김치냉장고',doors:3,width:666,depth:685}
const cold={name:'BC1L4AA',title:'1도어 냉장고',doors:1,width:598,depth:670}
const frozen={name:'BC1F4AA',title:'1도어 냉동고',doors:1,width:598,depth:670}
const kimchi={name:'BC1K4AA',title:'1도어 김치냉장고',doors:1,width:598,depth:670}
const sides={
  키큰장:{name:'키큰장',storage:true,width:430},
  판넬:{name:'판넬',storage:true,width:75},
}

function sets({fridgeSides:[one,two]}) {
  return {
    object:[four,sides[one]],
    objectPair:[four,three],
    collection:two?[cold,frozen,sides[two]]:[cold,frozen],
    collectionTrio:[cold,frozen,kimchi],
  }
}

export function fridgeChoices(data) {
  const [object,collection]=data.fridge
  const prices={object,objectPair:6200,collection,collectionTrio:6400}
  const names={object:'4도어',objectPair:'4도어 + 김치 3도어',collection:'1도어 2대',collectionTrio:'1도어 3대'}
  return Object.entries(sets(data)).map(([id,parts])=>({
    id,price:prices[id],label:parts.map(m=>m.name).join(' + '),
    menuLabel:names[id]+(parts.at(-1).storage?' + '+parts.at(-1).name:''),
    note:'LG전자 오브제컬렉션 · '+parts.map(m=>m.title??m.name).join(' + '),
  }))
}

// Keep the end panels against the wall steps. Only the 63 and 152-P
// drawings bound this opening by a partition even with the wider sets.
export function fridgeOpening(plan,start,end,from,to) {
  if (!plan?.selection?.fridge) return [from,to]
  const parts=sets(optionData[plan.key])[plan.selection.fridge]
  const width=parts.reduce((sum,m)=>sum+m.width,0)
  const stop=plan.key==='63'?3910:plan.key==='152'?4750:end-18
  const left=plan.key==='63'||plan.key==='152'?from:Math.max(start+18,Math.min(from,stop-width))
  return [left,Math.min(stop,left+width)]
}

export function fridgeModules(plan,{vertical,reverse,opening:[x,z,w,d]}) {
  const length=vertical?d:w
  const parts=sets(optionData[plan.key])[plan.selection.fridge]
  const units=parts.filter(m=>!m.storage)
  const requested=units.reduce((sum,m)=>sum+m.width,0)
  const scale=Math.min(1,length/requested)
  // Keep the quote in catalogue order. The 84A kitchen and the 74/113
  // display diagrams put the kimchi drawers nearest the utility door.
  // The one-door display runs freezer, fridge, kimchi when seen head-on.
  const rightFirst=reverse!==!!plan.mirrored
  if (units[0]===cold) units.splice(0,2,frozen,cold)
  const kimchiByDoor=plan.selection.fridge==='objectPair' && ['74','84A','113'].includes(plan.key)
  if (rightFirst || kimchiByDoor) units.reverse()
  const offsets=new Map()
  let cursor=0
  for (const m of units) {
    offsets.set(m,cursor)
    cursor+=m.width*scale
  }
  return parts.map(m=>{
    const offset=m.storage?cursor:offsets.get(m)
    const width=m.storage?length-offset:m.width*scale
    const depth=m.storage?(vertical?w:d):Math.min(vertical?w:d,m.depth)
    const rect=vertical?[reverse?x+w-depth:x,z+offset,depth,width]:
      [x+offset,reverse?z:z+d-depth,width,depth]
    // Mirroring a home must not mirror the product. Its window stays on
    // the upper right and the freezer's touch control on its right edge.
    const windowColumn=m===four?(rightFirst?0:1):undefined
    const touchEnd=m.doors===1 && (m===frozen)!==rightFirst
    return {...m,rect,columns:m===four?2:1,windowColumn,touchEnd,
      storage:!!m.storage,scaled:!m.storage && (scale<1 || depth<m.depth)}
  })
}
