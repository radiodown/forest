import { useState } from 'react'
import { RotateCcw, X } from 'lucide-react'
import { IconButton } from '../Controls.jsx'
import { basicEquipment, extras, fixtureOptions, furniture, minSize, optionFixtures, preset, presets, toggleItems } from './options.js'
import { hasShowroom } from './types.js'

function categoriesFor(plan) {
  const installed=optionFixtures(plan)
  const equipment=plan.spec?.terraces && !plan.expanded ? {...basicEquipment,name:'월패드·스위치·주방 TV'} : basicEquipment
  const fixed=['도면 설비',[...fixtureOptions(plan).filter(item=>!installed.has(item.id)),equipment],
    installed.size?'선택한 옵션 설비는 세대 옵션 메뉴에서 변경할 수 있습니다.':'상부장과 거울장은 벽을 올리거나 실내 탐색에서 확인할 수 있습니다.']
  return hasShowroom(plan.key) ? [
    ['이동 가구',furniture,plan.paid.bedroom==='storage'?'수납강화형에서는 기존 침실 2·3의 전시 가구를 숨깁니다.':'가구를 켜거나 슬라이더를 움직여 보세요. 치수는 본체 기준의 예시입니다.'],
    fixed,
    ['특화·소품',extras.filter(item=>!installed.has(item.id)),'세탁기 등 선택해서 표시할 수 있는 품목과 전시 소품입니다.'],
  ] : [fixed]
}

function FurnitureRow({item,expanded,visible,scale,onToggle,onResize}) {
  const {name,mm,compact,max}=item
  const size=!expanded && compact ? compact : mm
  const dimensions=size?.map(n=>Math.round(n*scale/100)).join(' × ')
  return <div className="unit-item" data-shown={visible}>
    <label>
      <input type="checkbox" role="switch" aria-label={name} checked={!!visible} onChange={onToggle}/>
      {name}
      {size && <small>{dimensions} mm</small>}
    </label>
    {size && <div className="unit-size">
      <input type="range" min={minSize} max={max} value={scale} aria-label={name+' 크기'}
        aria-valuetext={scale+'%, '+dimensions+' mm'}
        onChange={e=>onResize(e.target.valueAsNumber)}/>
      <output>{scale}%</output>
    </div>}
  </div>
}

export default function FurniturePanel({layout,setLayout,plan,close}) {
  const [tab,setTab]=useState(0)
  const {shown,sizes}=layout
  const {expanded}=plan
  const categories=categoriesFor(plan)
  const groups=categories.flatMap(([,list])=>list)
  const [category,list,hint]=categories[tab]
  const applicable=item=>(expanded || !item.expanded) &&
    !(plan.paid.bedroom && item.id==='closet') &&
    !(plan.paid.bedroom==='storage' && /^(bed|desk)[23]$/.test(item.id))
  const items=list.filter(applicable)
  const allOn=items.every(item=>shown[item.id])
  const toggle=(items,on)=>setLayout({...layout,shown:toggleItems(shown,items,on)})
  function resize(id,scale) {
    setLayout({...layout,shown:{...shown,[id]:true},sizes:{...sizes,[id]:scale}})
  }
  return <section className="unit-panel" id="unit-furniture" aria-label="가구와 옵션 설정">
    <header>
      <h2>가구·옵션</h2>
      <IconButton label="가구·옵션 닫기" icon={X} size={17} onClick={close}/>
    </header>
    <div className="unit-presets" role="group" aria-label="표시 방식">
      {presets.filter(([mode])=>mode!=='showroom' || hasShowroom(plan.key)).map(([mode,label])=>{
        const choice=preset(mode,plan.key)
        const active=(mode!=='basic'||!Object.keys(layout.finishes??{}).length) &&
          groups.filter(applicable).every(({id})=>shown[id]===choice[id])
        return <button key={mode} aria-pressed={active}
          onClick={()=>setLayout({...layout,shown:choice,finishes:mode==='basic'?undefined:layout.finishes})}>{label}</button>
      })}
    </div>
    {categories.length>1 && <div className="unit-categories" role="group" aria-label="가구 분류">
      {categories.map(([name],i)=><button key={name} aria-pressed={tab===i}
        onClick={()=>setTab(i)}>{name}</button>)}
    </div>}
    <div className="unit-item-tools">
      {categories.length===1 ? <strong>{plan.typeId} · {expanded?'확장형':'비확장형'} 도면 설비</strong> :
        <button onClick={()=>toggle(items,!allOn)}>{category} {allOn?'모두 끄기':'모두 켜기'}</button>}
      {list===furniture && <button disabled={!Object.values(sizes).some(n=>n!==100)}
        onClick={()=>setLayout({...layout,sizes:{}})}><RotateCcw size={13}/>크기 초기화</button>}
    </div>
    <div className="unit-item-list" key={category}>
      <p>{hint}</p>
      {items.map(item=><FurnitureRow key={item.id} {...{item,expanded}} visible={shown[item.id]}
        scale={sizes[item.id]??100} onToggle={()=>toggle([item],!shown[item.id])}
        onResize={n=>resize(item.id,n)}/>)}
    </div>
  </section>
}
