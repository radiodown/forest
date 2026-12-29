import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  AppWindow, ArrowDown, ArrowUp, ArrowUpDown, Box, Check, Clock3, Crosshair, DraftingCompass, Layers, ArrowDownToLine,
  Moon, Sun, Tags, X,
} from 'lucide-react'
import { ZoomControls } from '../ZoomControls.jsx'
import { siteStep } from '../zoom.js'
import { ChoiceGroup, IconButton, ViewLoading } from '../Controls.jsx'
import { LayerMenu } from '../LayerMenu.jsx'
import { afterPaint } from '../render/afterPaint.js'
import { useResource } from '../useResource.js'
import { hasModel } from '../unit/types.js'
import { HomePicker, SunSlider, useSiteAnalysis } from './SiteAnalysis.jsx'
import { SiteInfo } from './SiteInfo.jsx'
import { parkingColors } from './three/materials.js'
import { sunAt } from './siteMetrics.js'
import { liftShafts } from './three/towers.js'
import { nightAt } from './three/night.js'
import { createSiteViewer } from './three/viewer.js'
import { places, planFacility } from './three/places.js'
import './site3d.css'

// Same cacheable sheets as the 2D workspace. The ground view needs neither.
const sheets = import.meta.glob('./cad/{B1,B2}.json', {
  eager:true, import:'default', query:'?url&no-inline',
})

const dayTime = 11*60, nightTime = 21*60

const floorViews = [{id:'all',name:'지상 전체'},...places.filter(p=>p.level && p.id===p.level.toLowerCase())]
const placeGroups = [[undefined,'지상·진입광장'],['B1','지하 1층'],['B2','지하 2층']].map(([floor,title])=>({
  floor, title, items:places.filter(p=>p.level===floor && !floorViews.includes(p)),
}))

function ViewLayers({open,onOpenChange,selected,frame}) {
  const trigger = useRef(null)
  const current = useRef(null)
  const atFloor = !selected || floorViews.includes(selected)
  useLayoutEffect(()=>{
    if (open) current.current?.scrollIntoView({block:'center'})
  },[open,selected])

  function choose(id) {
    frame(id)
    onOpenChange(false)
    trigger.current.focus({preventScroll:true})
  }
  function navigate(event) {
    if (!['ArrowUp','ArrowDown','Home','End'].includes(event.key)) return
    event.preventDefault()
    const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
    const i = buttons.indexOf(event.target)
    const next = event.key==='Home' ? 0 : event.key==='End' ? buttons.length-1 : i+(event.key==='ArrowDown' ? 1 : -1)
    buttons[next]?.focus()
  }
  return <LayerMenu {...{open,onOpenChange}} buttonRef={trigger}>
    <div className="complex-layer-list" onKeyDown={navigate}>
      <div className="complex-layer-floors" role="group" aria-label="층별 전체 보기">
        {floorViews.map(({id,name,level})=><button key={id} type="button" aria-label={name} title={name}
          aria-pressed={selected?.level===level} onClick={()=>choose(id)}>{level ?? '지상'}</button>)}
      </div>
      {placeGroups.map(({floor,title,items})=><div key={title} role="group" aria-label={title}>
        <div className="layer-section" ref={atFloor && selected?.level===floor ? current : null}>{title}</div>
        {items.map(({id,name})=><button key={id} type="button" ref={selected?.id===id ? current : null} aria-pressed={selected?.id===id}
          onClick={()=>choose(id)}>{name}{selected?.id===id && <Check size={16}/>}</button>)}
      </div>)}
    </div>
  </LayerMenu>
}

function HomeActions({ building, analysis, onLine, onUnit, onOutlook }) {
  const {home} = analysis
  const {typeId} = home
  return <div className="complex-choices">
    <HomePicker {...{building,analysis}}/>
    <button onClick={()=>onLine(home)}><DraftingCompass size={15}/>도면</button>
    {hasModel(typeId) && <>
      <button className="complex-unit" onClick={()=>onUnit(home)}><Box size={15}/>세대 3D</button>
      <button className="complex-outlook" title="거실 창가에서 본 풍경" onClick={()=>onOutlook(home)}>
        <AppWindow size={15}/>창밖 보기
      </button>
    </>}
  </div>
}

function SunPanel({ analysis, onClose, lit }) {
  const {options:{date,minutes},setDate,seek} = analysis
  const time = String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(Math.floor(minutes%60)).padStart(2,'0')
  return <div className="complex-sun">
    <div>
      <strong>그림자 · 야경</strong>
      <IconButton icon={X} size={15} label="그림자 설정 닫기" text="닫기" onClick={onClose}/>
    </div>
    <div>
      <input type="date" aria-label="그림자 날짜" value={date}
        onChange={e=>{ if (e.target.value) setDate(e.target.value) }}/>
      <output>{time}</output>
    </div>
    <div className="complex-presets" role="group" aria-label="시각 바로가기">
      <button type="button" aria-pressed={minutes===dayTime} onClick={()=>seek(dayTime)}><Sun size={14}/>낮 11:00</button>
      <button type="button" aria-pressed={minutes===nightTime} onClick={()=>seek(nightTime)}><Moon size={14}/>야경 21:00</button>
    </div>
    <SunSlider label="한국 시각" {...{minutes,seek}}/>
    <span>{lit ? '한국 시각 · 조명 위치와 밝기 추정' : '한국 시각 · 주변 지형과 건물 제외'}</span>
  </div>
}

// asleep: only the last picture is left, until this tab is shown again.
export default function Site3D({ hidden, asleep, complex, building, siteStatus, mobilePanel, siteLight, onSelect, onLine, onUnit, onOutlook, onShowPlan, showLifts, setShowLifts, highQuality }) {
  const host = useRef(null)
  const compass = useRef(null)
  const pin = useRef(null)
  const tooltip = useRef(null)
  const viewer = useRef(null)
  // Where the last viewer was, and its picture if the view fell asleep.
  const left = useRef(null)
  const [labels,setLabels] = useState(true)
  const [panel,setPanel] = useState('')
  const [zoomLimit,setZoomLimit] = useState(null)
  const sunButton = useRef(null)
  function closeSun() {
    setPanel('')
    sunButton.current?.focus({preventScroll:true})
  }
  // waking: loading, but behind the last picture.
  const [state,setState] = useState('loading')
  const showing = state==='ready' || state==='waking'
  const [attempt,setAttempt] = useState(0)
  const [sheet,setSheet] = useState('')
  const {data,error,retry} = useResource(sheets['./cad/'+sheet+'.json'] ?? null)
  const [place,setPlace] = useState(()=>{
    const id = new URLSearchParams(location.search).get('sitePlace')
    return places.find(p=>p.id===id)?.id ?? ''
  })
  const [plans,setPlans] = useState({})
  const selectedPlace = places.find(p=>p.id===place)
  const level = selectedPlace?.level
  const shafts = useMemo(()=>showLifts && !place && showing ? liftShafts(building.id) : [],
    [showLifts,place,showing,building.id])
  const frame = mode=>viewer.current?.frameView(mode)
  const facility = planFacility(selectedPlace)
  const site = {floor:level ?? 'G',place:facility,detail:!!level && facility?.detail}
  const analysis = useSiteAnalysis(building,site,plans[level],
    ({floor})=>frame(floor==='G'?'all':floor.toLowerCase()),siteLight.current)
  const {home,options:{date,minutes}} = analysis
  const {altitude} = sunAt(date,minutes)
  const {darkness,strength} = nightAt(altitude,minutes)
  const night = altitude<=0
  const lit = !level && strength>0
  const pick = useEffectEvent(id=>onSelect(complex.buildings.find(b=>b.id===id)))
  const current = useEffectEvent(()=>({home,date,minutes,place,plans}))
  // By now `asleep` has its new value.
  const close = useEffectEvent(()=>{
    if (viewer.current) left.current = asleep ? viewer.current.leave() : viewer.current.dispose()
    viewer.current = null
  })

  // The browser can take its graphics memory back while another tab is open.
  useLayoutEffect(()=>{ if (!hidden && state==='failed') setAttempt(n=>n+1) },[hidden])
  // A layout effect, so that the loading sign is part of the very next picture.
  useLayoutEffect(()=>{
    if (asleep) return
    const stage = host.current
    const last = left.current
    // The view of another building starts somewhere else.
    if (last?.picture && last.id!==current().home.buildingId) {
      last.picture.remove()
      last.picture = null
    }
    setState(last?.picture ? 'waking' : 'loading')
    function failed(event) {
      event?.preventDefault()
      last?.picture?.remove()
      setState('failed')
    }
    stage.addEventListener('webglcontextlost',failed,true)
    const cancel = afterPaint(()=>{
      try {
        const initial = current()
        const view = last ?? (initial.place ? {mode:initial.place,place:initial.place} : null)
        viewer.current = createSiteViewer(stage,complex.buildings,view,
          {highQuality,home:initial.home,light:[initial.date,initial.minutes],plans:initial.plans,
            pick:id=>pick(id),compass:compass.current,pin:pin.current,tooltip:tooltip.current,
            zoomLimit:setZoomLimit,onPlace:setPlace,onSheet:setSheet,onLifts:setShowLifts,onReady:()=>setState('ready')})
      } catch (error) {
        console.error(error)
        failed()
      }
    })
    return ()=>{
      cancel()
      stage.removeEventListener('webglcontextlost',failed,true)
      close()
    }
  },[complex,attempt,setShowLifts,highQuality,asleep])
  useEffect(()=>{
    if (state!=='ready' || sheet!=='G') return
    return afterPaint(()=>{
      viewer.current.loadFloor(sheet)
      setSheet('')
    })
  },[sheet,state])
  useEffect(()=>{
    if (!data || state!=='ready' || !sheet) return
    viewer.current.loadFloor(sheet,data)
    setPlans(prev=>({...prev,[sheet]:data}))
    setSheet('')
  },[sheet,data,state])
  useEffect(()=>{viewer.current?.select(home)},[home])
  useEffect(()=>{ if (state==='ready') viewer.current?.setLifts(shafts) },[shafts,state])
  useEffect(()=>{
    if (state!=='ready' || location.hash!=='#site-3d') return
    const url = new URL(location.href)
    if (place) url.searchParams.set('sitePlace',place)
    else url.searchParams.delete('sitePlace')
    if (url.href!==location.href) history.replaceState(history.state,'',url)
  },[place,state])
  useEffect(()=>{
    siteLight.current = {date,minutes}
    viewer.current?.sunlight(date,minutes)
  },[date,minutes,siteLight])
  return <div className="complex-view" hidden={hidden} data-night={lit} style={{'--dusk':level ? 0 : darkness}} onKeyDown={event=>{
    if (panel==='sun' && event.key==='Escape') {
      event.stopPropagation()
      closeSun()
    }
  }} onPointerDown={event=>{
    if (panel==='layers' && !event.target.closest('.plan-layers')) setPanel('')
  }}>
    <div className="complex-toolbar">
      <div role="group" aria-label="단지 시점">
        <IconButton icon={ArrowDownToLine} label="위에서" tooltip="위에서 보기" onClick={()=>frame('top')}/>
        <IconButton icon={Crosshair} label="동 확대" tooltip={building.name+' 확대'} onClick={()=>frame('building')}/>
      </div>
      {level
        ? <ChoiceGroup label="지하층 선택">
          <IconButton icon={ArrowUp} label="지하 1층" text="B1" tabIndex={level==='B1'?0:-1} onClick={()=>frame('b1')} aria-pressed={level==='B1'}/>
          <IconButton icon={ArrowDown} label="지하 2층" text="B2" tabIndex={level==='B2'?0:-1} onClick={()=>frame('b2')} aria-pressed={level==='B2'}/>
        </ChoiceGroup>
        : <>
          <ChoiceGroup className="complex-daynight" label="낮·밤 선택">
            <IconButton icon={Sun} label="낮" caption="낮" tooltip="낮 11:00" aria-pressed={!night}
              tabIndex={night?-1:0} onClick={()=>analysis.seek(dayTime)}/>
            <IconButton icon={Moon} label="밤" caption="밤" tooltip="밤 21:00" aria-pressed={night}
              tabIndex={night?0:-1} onClick={()=>analysis.seek(nightTime)}/>
          </ChoiceGroup>
          <div role="group" aria-label="단지 표시">
            <IconButton icon={Tags} label="동 번호" aria-pressed={labels} onClick={()=>setLabels(!labels)}/>
            <IconButton ref={sunButton} icon={Clock3} label="그림자" tooltip="날짜·시각과 그림자 설정"
              aria-expanded={panel==='sun'} onClick={()=>setPanel(panel==='sun'?'':'sun')}/>
          </div>
        </>}
    </div>
    <div className="complex-stage">
      <div className="complex-canvas" ref={host}>
        <div className="complex-labels" hidden={(!labels && !level) || !!sheet || !showing}>
          {complex.buildings.map(b=><button type="button" key={b.id} data-building={b.id}
            aria-label={b.name+' 선택'} aria-pressed={building.id===b.id} title={b.name+' · 최고 '+b.floors+'층'}
            onClick={()=>level && building.id===b.id ? viewer.current?.entrance(b.id) : onSelect(b)}
            onDoubleClick={()=>frame('building')}>{b.id}
            {building.id===b.id && shafts.length>0 && <span className="complex-lift-badge" title={'엘리베이터 '+shafts.length+'대'}>
              <ArrowUpDown size={12}/>{shafts.length}대
            </span>}
          </button>)}
        </div>
        <div className="complex-facility" ref={tooltip} role="tooltip" hidden/>
        <div className="complex-pin" ref={pin} hidden title="선택 세대의 추정 창 위치"/>
      </div>
      <button className="complex-compass" title="북쪽을 위로" aria-label="북쪽을 위로"
        onClick={()=>viewer.current?.north()}>
        <svg ref={compass} viewBox="0 0 48 48" aria-hidden="true">
          <text x="24" y="12" textAnchor="middle">N</text>
          <path fill="#d25340" d="M24 15 31 32 24 28Z"/>
          <path fill="#263d4b" d="M24 15 17 32 24 28Z"/>
        </svg>
      </button>
      {showing && <ZoomControls limit={zoomLimit} step={siteStep}
        onZoom={factor=>viewer.current?.zoomBy(factor)} resetLabel="전체 보기" resetText="전체" onReset={()=>frame('all')}/>}
      <ViewLayers open={panel==='layers'} onOpenChange={open=>setPanel(open?'layers':'')} selected={selectedPlace} frame={frame}/>
      {panel==='sun' && !level && <SunPanel analysis={analysis} onClose={closeSun} lit={lit}/>}
      {(state==='loading' || state==='waking') && <ViewLoading late={state==='waking'}>단지 3D를 불러오는 중…</ViewLoading>}
      {state==='failed' && <div className="site-preview" role="status">
        <h2>단지 3D를 표시할 수 없습니다</h2>
        <span>브라우저의 WebGL 2와 그래픽 가속 설정을 확인해 주세요.</span>
        <button onClick={()=>setAttempt(n=>n+1)}>다시 시도</button>
        <button onClick={onShowPlan}><Layers size={16}/>단지 2D로 이동</button>
      </div>}
      {sheet && state==='ready' && (error ? <div className="site-preview" role="status">
        <span>{sheet} 도면을 불러오지 못했습니다.</span>
        <button onClick={retry}>다시 시도</button>
        <button onClick={()=>frame('all')}>지상 전체 보기</button>
      </div> : <ViewLoading>{sheet==='G' ? '지상을' : sheet+' 단면을'} 불러오는 중…</ViewLoading>)}
    </div>
    <SiteInfo {...{complex,building,site,siteStatus,mobilePanel,analysis,onLine,home}} active={!hidden} colors={parkingColors}
      liftCount={shafts.length} onClose={()=>frame(level?.toLowerCase() ?? 'all')}
      note={level ? <>
        <span>{level} 단면 · {level==='B1' ? '주차 도형 2,267면' : '주차 도형 2,684면'}</span>
        <span>{level==='B1' ? '계획표 2,269면' : '창고 도형 3,241칸'} · 내부 마감 추정</span>
      </> : <>
        <span className="complex-overview-note">{lit ? (place ? '앞쪽 동 생략 · 조경 조명 추정' : '조경 조명 위치·밝기 추정')
          : place ? '앞쪽 동 생략 · 마감·조경 추정' : '외장·조경·보행로는 개략 표시'}</span>
        <span className="complex-focus-note">{lit ? '앞쪽 동 생략 · 창 위치·조명 추정' : '앞쪽 동 생략 · 창 위치 추정'}</span>
      </>}>
      <HomeActions {...{building,analysis,onLine,onUnit,onOutlook}}/>
    </SiteInfo>
  </div>
}
