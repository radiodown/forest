import { X } from 'lucide-react'
import { IconButton } from '../Controls.jsx'
import { basicEquipment, fixtureOptions, optionFixtures, preset, presets, toggleItems } from './options.js'

export default function FurniturePanel({layout,setLayout,plan,close}) {
  const {shown}=layout
  const installed=optionFixtures(plan)
  const equipment=plan.spec?.terraces && !plan.expanded ? {...basicEquipment,name:'월패드·스위치·주방 TV'} : basicEquipment
  const items=[...fixtureOptions(plan).filter(item=>!installed.has(item.id)),equipment]
  return <section className="unit-panel" id="unit-furniture" aria-label="가구와 옵션 설정">
    <header>
      <h2>가구·옵션</h2>
      <IconButton label="가구·옵션 닫기" icon={X} size={17} onClick={close}/>
    </header>
    <div className="unit-presets" role="group" aria-label="표시 방식">
      {presets.map(([mode,label])=>{
        const choice=preset(mode,plan.key)
        const active=(mode!=='basic'||!Object.keys(layout.finishes??{}).length) &&
          items.every(({id})=>shown[id]===choice[id])
        return <button key={mode} aria-pressed={active}
          onClick={()=>setLayout({...layout,shown:choice,finishes:mode==='basic'?undefined:layout.finishes})}>{label}</button>
      })}
    </div>
    <div className="unit-item-tools">
      <strong>{plan.typeId} · {plan.expanded?'확장형':'비확장형'} 도면 설비</strong>
    </div>
    <div className="unit-item-list">
      <p>{installed.size?'선택한 옵션 설비는 세대 옵션 메뉴에서 변경할 수 있습니다.':'상부장과 거울장은 벽을 올리거나 실내 탐색에서 확인할 수 있습니다.'}</p>
      {items.map(item=><div key={item.id} className="unit-item">
        <label>
          <input type="checkbox" role="switch" checked={!!shown[item.id]}
            onChange={e=>setLayout({...layout,shown:toggleItems(shown,[item],e.target.checked)})}/>
          {item.name}
        </label>
      </div>)}
    </div>
  </section>
}
