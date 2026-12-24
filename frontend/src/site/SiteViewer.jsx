import { useEffect, useMemo, useState } from 'react'
import {
  Building2, ChevronDown, Crosshair, DraftingCompass, Expand, MapPin, Minus, Plus, Scan, X,
} from 'lucide-react'
import { IconButton } from '../Controls.jsx'
import { buildingLabel, categories, floors, locate, parkingCount, placesAt, siteBox } from './site.js'
import { mapBackground, PlanMap, storageColor } from './PlanMap.jsx'
import { stallColors } from './Basement.jsx'
import { SiteLayers } from './SiteLayers.jsx'
import { AnalysisPanel, AnalysisTabs, useSiteAnalysis } from './SiteAnalysis.jsx'
import { useMapView } from './useMapView.js'
import './site.css'

function BuildingDetails({ building, onLine }) {
  return <div className="site-info">
    <div className="site-heading">
      <strong>{building.name}</strong>
      <span>최고 {building.floors}층 · {building.households}세대</span>
    </div>
    <div className="site-lines" aria-label="호 라인별 세대 타입">
      {building.placements.map(row=>{
        const {line,firstFloor,lastFloor,typeId} = row
        const range = firstFloor === lastFloor ? firstFloor+'층' : firstFloor+'~'+lastFloor+'층'
        const caption = building.name+' '+line+'호 라인 '+typeId+' '+range
        return <button key={line+'-'+firstFloor} disabled={!onLine}
          title={onLine ? caption+' 도면 열기' : caption} onClick={()=>onLine(row)}>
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
    <IconButton icon={X} label="동 정보로 돌아가기" onClick={onClose}/>
  </div>
}

function PlaceSelect({ floor, place, onChange }) {
  const options = placesAt(floor)
  return <label className="site-picker">
    <MapPin size={15}/>
    <select aria-label="시설 목록" value={place?.id ?? ''}
      onChange={e=>onChange(options.find(p=>p.id===e.target.value))}>
      <option value="">시설 목록</option>
      {Object.entries(categories).map(([key,[category]])=>{
        const items = options.filter(p=>p.category===key)
        return items.length > 0 && <optgroup key={key} label={category}>
          {items.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </optgroup>
      })}
    </select>
    <ChevronDown size={13}/>
  </label>
}

function LegendKey({ color, active = true, children }) {
  return <span className="site-key" data-active={active}>
    <i style={{backgroundColor:active ? color : 'transparent'}}/>{children}
  </span>
}

function FloorSummary({ floor, detail, visible }) {
  const { parking, retailAccessible } = floors[floor]
  const all = placesAt(floor,detail)
  const extras = all.filter(p=>p.layer && visible[p.layer])
  const kinds = [...new Set(extras.map(p=>p.category))]
  const accessible = <LegendKey color={stallColors.accessible} active={visible.showAccessible}>
    {floor==='G' ? `상가 장애인전용 ${retailAccessible}대 · 주출입구 2 옆`
      : `장애인전용 ${parking[4]}대` + (retailAccessible ? ` + 상가 ${retailAccessible}대` : '')}
  </LegendKey>
  return <div className="site-symbols" aria-label="층별 요약 및 범례">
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
        ? <LegendKey color="#026d60">보행로 추정</LegendKey> : <span>조경·보행로는 개략 표시</span>}</>
      : <>
        {floor==='B1' ? <span className="site-key-group">
          <LegendKey color={stallColors.charging} active={visible.showEV}>완속 {parking[5]}대</LegendKey>
          <LegendKey color={stallColors.electric} active={visible.showEV}>과금형 {parking[6]}대</LegendKey>
        </span> : <LegendKey color={storageColor} active={visible.showStorage}>
          세대창고 예정 위치 · 호수별 배정 미표기
        </LegendKey>}
        <span className="site-key-group site-parking-types">
          <LegendKey color={stallColors.family}>가족배려 {parking[3]}대</LegendKey>
          {accessible}
        </span>
        <span data-active={visible.showPlaces}>R1~6 경사로</span>
      </>}
  </div>
}

export default function SiteViewer({ complex, building, site, onSite, onSelect, onLine, cad, error, retry, layers, active }) {
  const {floor, detail, place} = site
  const {visible, setVisible} = layers
  const [open, setOpen] = useState(null)
  const level = floors[floor]
  const analysis = useSiteAnalysis(building,site,cad,onSite)
  const point = useMemo(()=>place
    ? [place.x, place.y] : detail ? null : buildingLabel(floor,building.id), [place,building,detail,floor])
  const frame = place?.layer ? [place.x-48,place.y-48,place.x+48,place.y+48] : analysis.result?.frame
  const {zoom, labelZoom, zoomBy, locate:focus, svgProps} = useMapView(detail ? level.detail : siteBox, point,frame)
  const selected = place ?? building
  // Only explicit navigation to a building or place reveals its hidden label.
  useEffect(()=>{
    const key = place?.layer ?? (place?.category==='plant'?'showPlant':'showPlaces')
    if (place) setVisible(prev => prev[key] ? prev : {...prev,[key]:true})
  },[place,setVisible])
  useEffect(()=>{
    setVisible(prev => prev.showBuildings ? prev : {...prev,showBuildings:true})
  },[building.id,setVisible])
  const pick = id => {
    if (!visible.showBuildings) setVisible(prev=>({...prev,showBuildings:true}))
    onSelect(complex.buildings.find(b=>b.id===id))
  }
  const view = (next, closeUp = false) => {
    onSite({ floor:next, detail:closeUp, place:null })
  }
  function showPlace(item) {
    if (!item) return view(floor)
    onSite(locate(item))
  }
  const ground = floor === 'G'
  const homes = complex.buildings.reduce((sum,b)=>sum+b.households,0)
  const total = ground ? complex.buildings.length+'개 동 · '+homes.toLocaleString('ko-KR')+'세대'
    : '공동주택 주차 '+parkingCount(floor).toLocaleString('ko-KR')+'대'
  return <div className="site-viewer" onPointerDown={e=>{
    if (open && !e.target.closest('.plan-layers') && !e.currentTarget.querySelector('.plan-layers[data-docked=true]')) setOpen(false)
  }}>
    <div className="site-tools">
      <div className="site-levels" role="group" aria-label="도면 층 선택">
        {Object.entries(floors).map(([key,level])=>
          <button key={key} aria-pressed={floor===key} title={level.title} onClick={()=>view(key)}>
            {key==='G'?'지상층':key}
          </button>)}
      </div>
      {!ground && <button className="site-detail" aria-pressed={detail} onClick={()=>view(floor,!detail)}>
        <Expand size={14}/>{detail?'전체 배치':'커뮤니티 상세'}
      </button>}
      <div className="spacer"/>
      <label className="site-picker">
        <Building2 size={15}/>
        <select aria-label="동 목록" value={place || detail ? '' : building.id}
          onChange={e=>pick(e.target.value)}>
          <option disabled value="">동 목록</option>
          {complex.buildings.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <ChevronDown size={13}/>
      </label>
      <PlaceSelect {...{floor,place}} onChange={showPlace}/>
    </div>
    <div className="site-stage" style={{backgroundColor:mapBackground[floor]}}>
      <SiteLayers layers={layers} open={open} onOpenChange={setOpen} {...{floor,detail}} onFloor={view}
        onHide={key=>{
          if (place && (key===place.layer || (key===null && place.layer) ||
            (key==='showPlant' && place.category==='plant') ||
            (key==='showPlaces' && !place.layer && place.category!=='plant'))) view(floor,detail)
        }}/>
      <svg className="site-map" aria-label={level.title+(detail?' 커뮤니티 상세도':' 단지 배치도')} {...svgProps}>
        {cad && <PlanMap {...{floor,detail,place,building,cad}} {...visible}
          zoom={labelZoom} onSelect={pick} onPlace={showPlace} analysis={analysis.result}/>}
      </svg>
      {!cad && <div role="status" className="site-loading">{error
        ? <>도면을 불러오지 못했습니다. <button onClick={retry}>다시 시도</button></>
        : '단지 도면을 불러오는 중…'}</div>}
    </div>
    <div className="site-legend">
      <span className="site-summary">{detail ? level.title+' 커뮤니티' : total}</span>
      <FloorSummary {...{floor,detail,visible}}/>
      <div className="site-zoom">
        <IconButton label="선택 위치 확대" icon={Crosshair} onClick={focus} disabled={!point}/>
        <IconButton label="축소" icon={Minus} onClick={()=>zoomBy(.72)} disabled={zoom<=1}/>
        <button title="배율 초기화" onClick={()=>zoomBy(0)}>{Math.round(zoom*100)}%</button>
        <IconButton label="확대" icon={Plus} onClick={()=>zoomBy(1.4)} disabled={zoom>=12}/>
        <IconButton label="화면에 맞추기" icon={Scan} onClick={()=>zoomBy(0)}/>
      </div>
    </div>
    <div className="site-lower">
    {!place && !detail && <AnalysisTabs {...analysis}/>}
    <div aria-live={analysis.mode==='sun'?undefined:'polite'} key={selected.id}>
      {place ? <FacilityDetails place={place} onClose={()=>view(floor)}/>
        : detail ? <div className="site-info site-place">
            <div className="site-heading"><strong>{level.title} 커뮤니티</strong><span>주민공동시설</span></div>
            <span>{placesAt(floor,true).filter(p=>p.category==='club').map(p=>p.name).join(' · ')}</span>
          </div> : analysis.mode==='info' ? <BuildingDetails {...{building,onLine}}/>
            : <AnalysisPanel {...{analysis,building,floor,onLine,active}}/>}
    </div>
    </div>
  </div>
}
