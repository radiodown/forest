import { useState } from 'react'
import { ChevronDown, MapPin, RotateCcw, SlidersHorizontal, X } from 'lucide-react'
import { IconButton } from './Controls.jsx'
import { airInstallation, normalizeOptions, optionQuote, optionSource } from './plan/optionsCatalog.js'
import './paidOptions.css'

const won=new Intl.NumberFormat('ko-KR')
export const formatWon=value=>value==null?'가격표 미기재':won.format(value*1000)+'원'
export const optionAmount=value=>value===0?'무상':formatWon(value)

export function PaidButton({plan,open,onClick,buttonRef,caption}) {
  if (!optionSource(plan.typeId)) return null
  const count=Object.keys(plan.selection).length
  const props={ref:buttonRef,'aria-expanded':open,'aria-controls':open?'paid-panel':undefined,onClick}
  return <IconButton {...props} label="세대 옵션" caption={caption} icon={SlidersHorizontal} count={count}
    tooltip={count ? `세대 옵션 · ${count}개 선택` : '세대 옵션'}/>
}

const applianceNames={
  fridge:'냉장고장',dishwasher:'식기세척기',cooktop:'전기쿡탑',oven:'오븐',hood:'렌지후드',
  air:'거실 에어컨',fan:'욕실팬',bidet:'일체형 비데',ventilation:'환기구',
  curtains:'전동커튼 구동부',closer:'오토클로저',
}

function ApplianceButton({id,showAppliance}) {
  return <button type="button" className="paid-appliance" onClick={()=>showAppliance(id)}>
    <MapPin size={14}/>{applianceNames[id]} 보기
  </button>
}

function AirDetails({installation,showAppliance}) {
  return <div className="paid-air">
    <dl>
      {installation.indoor.map(({room,model})=><div key={room}>
          <dt>{showAppliance?<button type="button" onClick={()=>showAppliance('air',room)} aria-label={room+' 실내기 보기'}>
            <MapPin size={12}/>{room}</button>:room}</dt>
          <dd>{model}</dd>
        </div>)}
      <div><dt>실외기</dt><dd>{installation.outdoor.join(' · ')}</dd></div>
    </dl>
    <small>도면과 3D에 같은 위치로 표시합니다. 실제 설치 위치는 달라질 수 있습니다.</small>
  </div>
}

function OptionField({field,value,choose,installation,showNotes,showAppliance,hasHood}) {
  const {id,title,choices,note,preview,disabled,reason}=field
  const active=choices.find(choice=>choice.id===value)
  const device=id==='kitchen' && hasHood?'hood':id
  const views=active && showAppliance && applianceNames[device] && <div className="paid-appliances">
    <ApplianceButton id={device} showAppliance={showAppliance}/>
    {id==='cooktop' && <ApplianceButton id="oven" showAppliance={showAppliance}/>}
  </div>
  const description=disabled ? reason : active?.note ?? note
  const hint = showNotes || disabled ? undefined : description
  const label=<>{title}{showNotes && preview && <small className="paid-preview">{preview}</small>}</>
  if (choices.length===1 && choices[0].id===true) return <><label className="paid-toggle" title={hint}>
    <span>{label}{showNotes && note && <small>{note}</small>}</span>
    <span className="paid-price">{optionAmount(choices[0].price)}</span>
    <input type="checkbox" role="switch" aria-label={title} aria-description={note} checked={value===true}
      onChange={event=>choose(id,event.target.checked)}/>
  </label>{views}</>
  return <div className="paid-select">
    <label title={hint}>
      <span>{label}</span>
      <select aria-label={title} aria-description={description} disabled={disabled} value={String(value??'')}
        onChange={event=>choose(id,event.target.value)}>
        <option value="">{id==='powder'?(disabled?'특화 화장대':'기본 좌식'):'기본 시공'}</option>
        {choices.map(({id,label,menuLabel,price,disabled})=>
          <option key={id} value={id} disabled={disabled}>{menuLabel??label} · {optionAmount(price)}</option>)}
      </select>
    </label>
    {active?.menuLabel && <small>{active.label}</small>}
    {(showNotes || disabled) && description && <small>{description}</small>}
    {!showNotes && active && (id==='cooktop' || id==='dishwasher') && <small>{active.note}</small>}
    {views}
    {installation && <details className="paid-equipment"><summary>설치 위치와 모델명</summary><AirDetails {...{installation,showAppliance}}/></details>}
  </div>
}

export function OptionFields({typeId,sections,selection,change,showAppliance,hasHood}) {
  const [showNotes,setShowNotes]=useState(false)
  const installation=airInstallation(typeId,selection)
  function choose(id,value) {
    change(normalizeOptions(typeId,true,{...selection,[id]:value}))
  }
  return <div className="paid-fields">
    <label className="paid-notes">품목 설명
      <input type="checkbox" role="switch" checked={showNotes} onChange={e=>setShowNotes(e.target.checked)}/>
    </label>
    {sections.map(({title,groups},index)=>{
      const count=groups.filter(({id})=>selection[id]).length
      return <details className="paid-section" key={title} open={index===0 || undefined}>
        <summary><span>{title}</span>{count>0 && <span className="paid-count">{count}개 선택</span>}<ChevronDown size={15}/></summary>
        {groups.map(field=><OptionField key={field.id} {...{field,choose,showNotes,showAppliance,hasHood}} value={selection[field.id]}
          installation={field.id==='air'?installation:null}/>)}
      </details>
    })}
  </div>
}

export function PaidPanel({plan,change,close,expand,showAppliance}) {
  const {typeId,selection,expanded}=plan
  const source=optionSource(typeId)
  const {sections,selected,total,partial}=optionQuote(typeId,selection)
  return <section id="paid-panel" className="paid-panel" aria-label="세대 옵션 설정">
    <header>
      <h2>{typeId} 세대 옵션</h2>
      <button type="button" className="paid-reset" disabled={!selected.length}
        onClick={()=>change({})}><RotateCcw size={13}/>선택 초기화</button>
      <IconButton label="세대 옵션 닫기" text="닫기" icon={X} size={17} onClick={close}/>
    </header>
    {!expanded ? <div className="paid-off">
      <p>옵션은 발코니 확장형을 기준으로 합니다. 확장형으로 돌아가면 이전 선택이 복원됩니다.</p>
      <button type="button" onClick={expand}>확장형으로 전환</button>
    </div> : <>
      <div className="paid-list">
        <OptionFields {...{typeId,sections,selection,change,showAppliance}}
          hasHood={!!plan.installation.cooking?.hood && !selection.hood}/>
        <details className="paid-sources">
          <summary>표시 기준과 출처</summary>
          {plan.installation.fridge.some(m=>m.scaled) && <small>기본 도면의 냉장고장 개구부보다 제품 폭 합계가 커서 문 폭을 줄여 표시했습니다. 옵션용 칸막이 치수는 자료에 없습니다.</small>}
          <small>도면의 황색은 조명, 청록색은 설비, 청색은 에어컨·창호입니다. 천장 기호는 도면 레이어에서 끌 수 있습니다.</small>
          <small>옵션 카달로그 PDF {source.page}쪽 · 판매가, 부가세 포함</small>
          {source.freePages.length>0 && <small>무상옵션 선택지 PDF {source.freePages.join(', ')}쪽</small>}
          {source.showroom && <small>{source.showroom}</small>}
        </details>
      </div>
      <footer className="paid-total" aria-live="polite">
        <span>{partial?'확인된 판매가 합계':'선택 옵션 합계'}</span><strong>{formatWon(total)}</strong>
        {partial && <small>현재 조합의 일부 금액은 가격표에 기재되어 있지 않습니다.</small>}
      </footer>
    </>}
  </section>
}
