import { useId } from 'react'
import { createPortal } from 'react-dom'
import { ArrowUpDown, DraftingCompass, X } from 'lucide-react'
import { IconButton, MapCredit } from '../Controls.jsx'
import { heights } from './amenities.js'
import { categories, floors, parkingCount, placesAt } from './site.js'
import { AnalysisPanel, AnalysisTabs } from './SiteAnalysis.jsx'
import './site.css'

function BuildingDetails({ building, onLine, home, liftCount }) {
  return <div className="site-info">
    <div className="site-heading">
      <strong>{building.name}
        {liftCount>0 && <span className="complex-lift-count" title="건축 평면도 기준 · 빈 곳을 누르거나 Esc로 투시 해제">
          <ArrowUpDown size={13}/>엘리베이터 {liftCount}대
        </span>}
      </strong>
      <span>최고 {building.floors}층 · {home && heights[building.id]+'m · '}{building.households}세대</span>
    </div>
    <div className="site-lines" aria-label="호 라인별 세대 타입">
      {building.placements.map((row,index)=>{
        const {line,firstFloor,lastFloor,typeId} = row
        const range = firstFloor === lastFloor ? firstFloor+'층' : firstFloor+'~'+lastFloor+'층'
        const caption = building.name+' '+line+'호 라인 '+typeId+' '+range
        const current = home && home.index===index
        const target = home ? {...row, floor:Math.min(lastFloor, Math.max(firstFloor, home.floor))} : row
        return <button key={line+'-'+firstFloor} disabled={!onLine} aria-current={current}
          title={onLine ? caption+' 도면 열기' : caption} onClick={()=>onLine(target)}>
          <span>{line}호 <b>{typeId}</b></span>
          <span>{range}{onLine && <DraftingCompass size={12}/>}</span>
        </button>
      })}
    </div>
  </div>
}

function FacilityDetails({ place, onClose }) {
  return <div className="site-info site-place">
    <div className="site-heading">
      <strong>{place.name}</strong>
      <span>{floors[place.floor].title} · {categories[place.category][0]}</span>
    </div>
    <span>{place.note}{place.category==='ramp' && ' · B1 ↔ B2'}</span>
    <IconButton icon={X} label="동 정보로 돌아가기" text="동 정보" onClick={onClose}/>
  </div>
}

function LegendKey({ color, active = true, children }) {
  return <span className="site-key" data-active={active}>
    <i style={{backgroundColor:active ? color : 'transparent'}}/>{children}
  </span>
}

function FloorSummary({ floor, detail, visible, colors, note }) {
  const { parking, retailAccessible } = floors[floor]
  const all = placesAt(floor,detail)
  const extras = all.filter(p=>p.layer && visible[p.layer])
  const kinds = [...new Set(extras.map(p=>p.category))]
  const accessible = <LegendKey color={colors.accessible} active={visible.showAccessible}>
    {floor==='G' ? `상가 장애인전용 ${retailAccessible}대 · 주출입구 2 옆`
      : `장애인전용 ${parking[4]}대` + (retailAccessible ? ` + 상가 ${retailAccessible}대` : '')}
  </LegendKey>
  return <>
    <span>시설 {all.filter(p=>!p.layer).length}곳</span>
    {kinds.length===1 ? <LegendKey color={categories[kinds[0]][1]}>
      {categories[kinds[0]][0]} {extras.length}곳{extras[0].estimated?' · 점선은 추정':''}
    </LegendKey> : extras.length>0 && <span className="site-extra-count">
      추가 표시 {extras.length}개{extras.some(p=>p.estimated)?' · 점선은 추정':''}
    </span>}
    {!detail && visible.showAir && <span className="site-key-group">
      <LegendKey color={categories.inlet[1]}>급기 20</LegendKey>
      <LegendKey color={categories.outlet[1]}>배기 20</LegendKey>
    </span>}
    {detail ? <span>분양 안내도와 건축 도면 기준</span>
      : floor==='G' ? <>{accessible}{visible.showWalk
        ? <LegendKey color="#026d60">보행로 추정</LegendKey> : !note && <span>조경·보행로는 개략 표시</span>}</>
      : <>
        {floor==='B1' ? <span className="site-key-group">
          <LegendKey color={colors.charging} active={visible.showEV}>완속 {parking[5]}대</LegendKey>
          <LegendKey color={colors.electric} active={visible.showEV}>과금형 {parking[6]}대</LegendKey>
        </span> : <LegendKey color={colors.storage} active={visible.showStorage}>
          세대창고 예정 위치 · 호수별 배정 미표기
        </LegendKey>}
        <span className="site-key-group site-parking-types">
          <LegendKey color={colors.family}>가족배려 {parking[3]}대</LegendKey>
          {accessible}
        </span>
        <span data-active={visible.showPlaces}>R1~6 경사로</span>
      </>}
  </>
}

function SiteLegend({ complex, floor, detail, visible, colors, note, mode }) {
  const homes = complex.buildings.reduce((sum,b)=>sum+b.households,0)
  const total = floor==='G' ? complex.buildings.length+'개 동 · '+homes.toLocaleString('ko-KR')+'세대'
    : '공동주택 주차 '+parkingCount(floor).toLocaleString('ko-KR')+'대'
  return <div className="site-legend">
    <span className="site-summary">{detail ? floors[floor].title+' 커뮤니티' : total}</span>
    {(mode!=='sun' || note || floor==='G') && <div className="site-symbols" aria-label="층별 요약 및 범례">
      {mode!=='sun' && <FloorSummary {...{floor,detail,visible,colors,note}}/>}
      {note}
      {floor==='G' && <span>주변 약도 <MapCredit/></span>}
    </div>}
  </div>
}

export function SiteInfo({ complex, building, site, siteStatus, mobilePanel, analysis, active=true, onLine, onClose,
  visible={}, colors, note, home, liftCount, children }) {
  const panelId = useId()
  const {floor,detail=false,place} = site
  const open = !mobilePanel || mobilePanel.open || !!place || detail
  const selected = open && !place && !detail ? analysis.mode : null
  function choose(mode) {
    mobilePanel.setOpen(mode!==selected)
    if (mode!==selected) analysis.choose(mode)
  }

  const panel = <div className="site-lower" id={panelId} hidden={!open} key={mobilePanel ? analysis.mode : null}>
    {!mobilePanel && selected && <AnalysisTabs {...analysis}/>}
    <div aria-live={analysis.mode==='sun'?undefined:'polite'} key={place?.id ?? building.id}>
      {place ? <FacilityDetails place={place} onClose={mobilePanel ? ()=>choose('info') : onClose}/>
        : detail ? <div className="site-info site-place">
            <div className="site-heading"><strong>{floors[floor].title} 커뮤니티</strong><span>주민공동시설</span></div>
            <span>{placesAt(floor,true).filter(p=>p.category==='club').map(p=>p.name).join(' · ')}</span>
          </div> : analysis.mode==='info' ? <BuildingDetails {...{building,onLine,home,liftCount}}/>
            : <AnalysisPanel {...{analysis,building,floor}} active={active && open}/>}
    </div>
    {!place && !detail && analysis.mode==='info' && children}
  </div>
  if (mobilePanel) return <>
    <AnalysisTabs mode={selected} {...{choose,panelId}}/>
    <div className="site-overlay">{panel}</div>
  </>
  return <>
    {active && siteStatus && createPortal(
      <SiteLegend {...{complex,floor,detail,visible,colors,note}} mode={analysis.mode}/>, siteStatus)}
    {panel}
  </>
}
