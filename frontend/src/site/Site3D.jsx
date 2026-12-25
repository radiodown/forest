import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import {
  AppWindow, ArrowUpDown, Box, Building2, Crosshair, DraftingCompass, Layers, Map, Minus, Plus, RotateCcw,
  MapPin, Sun, Tags, X,
} from 'lucide-react'
import { IconButton } from '../Controls.jsx'
import { useResource } from '../useResource.js'
import { hasModel } from '../unit/types.js'
import { heights } from './amenities.js'
import { sunAt } from './siteMetrics.js'
import { liftShafts } from './three/towers.js'
import { createSiteViewer } from './three/viewer.js'
import { places } from './three/places.js'
import './site3d.css'

// Same cacheable sheets as the 2D workspace. The ground view needs neither.
const sheets = import.meta.glob('./cad/{B1,B2}.json', {
  eager:true, import:'default', query:'?url&no-inline',
})

function HomePicker({ building, home, choose, onLine, onUnit, onOutlook, liftCount }) {
  const rows = building.placements
  const {index,floor,line,typeId,firstFloor,lastFloor} = home
  return <div className="complex-home">
    <div className="complex-stats" aria-live="polite">
      <strong>{building.name}
        {liftCount>0 && <span className="complex-lift-count" title="건축 평면도 기준 · 빈 곳을 누르거나 Esc로 투시 해제">
          <ArrowUpDown size={13}/>엘리베이터 {liftCount}대
        </span>}
      </strong>
      <span>최고 {building.floors}층 · {heights[building.id]}m · {building.households}세대</span>
    </div>
    <div className="complex-choices">
      <select aria-label="호 라인 및 타입" value={index} onChange={e=>{
        const next = Number(e.target.value), {firstFloor,lastFloor} = rows[next]
        choose({buildingId:building.id,index:next,floor:Math.max(firstFloor,Math.min(lastFloor,floor))})
      }}>
        {rows.map(({line,typeId,firstFloor,lastFloor},i)=><option key={i} value={i}>
          {line}호 · {typeId} ({firstFloor}{firstFloor!==lastFloor && '–'+lastFloor}층)
        </option>)}
      </select>
      <select aria-label="세대 층" value={floor} onChange={e=>choose({...home,floor:Number(e.target.value)})}>
        {Array.from({length:lastFloor-firstFloor+1},(_,i)=>firstFloor+i)
          .map(n=><option key={n} value={n}>{n}층</option>)}
      </select>
      <span className="complex-number">{floor*100+line}호</span>
      <button onClick={()=>onLine(home)}><DraftingCompass size={15}/>도면</button>
      {hasModel(typeId) && <button className="complex-unit" onClick={()=>onUnit(home)}>
        <Box size={15}/>세대 3D
      </button>}
      {hasModel(typeId) && <button className="complex-outlook" title="거실 창가에서 본 풍경"
        onClick={()=>onOutlook(home)}><AppWindow size={15}/>창밖 보기</button>}
    </div>
  </div>
}

function SunPanel({ date, minutes, onDate, onTime, onClose }) {
  const time = String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')
  const night = sunAt(date,minutes).altitude<=0
  return <div className="complex-sun">
    <div>
      <strong>예상 그림자</strong>
      <IconButton icon={X} size={15} label="그림자 설정 닫기" onClick={onClose}/>
    </div>
    <div>
      <input type="date" aria-label="그림자 날짜" value={date}
        onChange={e=>{ if (e.target.value) onDate(e.target.value) }}/>
      <output>{time}</output>
    </div>
    <input type="range" aria-label="한국 시각" min="300" max="1200" step="10" value={minutes}
      aria-valuetext={time} onChange={e=>onTime(Number(e.target.value))}/>
    <span>{night ? '일출 전 또는 일몰 후' : '한국 시각 · 주변 지형과 건물 제외'}</span>
  </div>
}

export default function Site3D({ complex, building, saved, onSelect, onLine, onUnit, onOutlook, onShowPlan, showLifts, setShowLifts }) {
  const host = useRef(null)
  const compass = useRef(null)
  const pin = useRef(null)
  const tooltip = useRef(null)
  const viewer = useRef(null)
  const [labels,setLabels] = useState(saved.labels ?? true)
  const [date,setDate] = useState(saved.date ?? '2026-05-15')
  const [minutes,setMinutes] = useState(saved.minutes ?? 660)
  const [open,setOpen] = useState(false)
  const [state,setState] = useState('loading')
  const [attempt,setAttempt] = useState(0)
  const [sheet,setSheet] = useState('')
  const {data,error,retry} = useResource(sheet ? sheets['./cad/'+sheet+'.json'] : null)
  const [place,setPlace] = useState(()=>{
    if (saved.view) return saved.view.place ?? ''
    const id = new URLSearchParams(location.search).get('sitePlace')
    return places.find(p=>p.id===id)?.id ?? ''
  })
  const [choice,choose] = useState(saved.home)
  const level = places.find(p=>p.id===place)?.level
  const shafts = useMemo(()=>showLifts && !place && state==='ready' ? liftShafts(building.id) : [],
    [showLifts,place,state,building.id])
  const home = useMemo(()=>{
    const same = choice?.buildingId===building.id
    const index = same ? choice.index : 0
    const row = building.placements[index]
    return {...row,index,floor:same ? choice.floor : row.firstFloor}
  },[choice,building])
  const pick = useEffectEvent(id=>onSelect(complex.buildings.find(b=>b.id===id)))
  const current = useEffectEvent(()=>({home,date,minutes,place}))

  useEffect(()=>{
    function failed(event) {
      event?.preventDefault()
      setState('failed')
    }
    const stage = host.current
    stage.addEventListener('webglcontextlost',failed,true)
    const request = requestAnimationFrame(()=>{
      try {
        const initial = current()
        const view = saved.view ?? (initial.place ? {mode:initial.place,place:initial.place} : null)
        const scene = createSiteViewer(stage,complex.buildings,view,
          {home:initial.home,pick:id=>pick(id),compass:compass.current,pin:pin.current,tooltip:tooltip.current,
            onPlace:setPlace,onSheet:setSheet,onLifts:setShowLifts})
        scene.sunlight(initial.date,initial.minutes)
        viewer.current = scene
        setState('ready')
      } catch (error) {
        console.error(error)
        failed()
      }
    })
    return ()=>{
      cancelAnimationFrame(request)
      stage.removeEventListener('webglcontextlost',failed,true)
      if (viewer.current) saved.view = viewer.current.dispose()
      viewer.current = null
    }
  },[complex,saved,attempt,setShowLifts])
  useEffect(()=>{
    if (!data || state!=='ready' || !sheet) return
    viewer.current.loadFloor(sheet,data)
    setSheet('')
  },[sheet,data,state])
  useEffect(()=>{
    saved.home = home
    viewer.current?.select(home)
  },[home,saved])
  useEffect(()=>{viewer.current?.setLifts(shafts)},[shafts])
  useEffect(()=>{saved.labels = labels},[labels,saved])
  useEffect(()=>{
    if (state!=='ready' || location.hash!=='#site-3d') return
    const url = new URL(location.href)
    if (place) url.searchParams.set('sitePlace',place)
    else url.searchParams.delete('sitePlace')
    if (url.href!==location.href) history.replaceState(history.state,'',url)
  },[place,state])
  useEffect(()=>{
    Object.assign(saved,{date,minutes})
    viewer.current?.sunlight(date,minutes)
  },[date,minutes,saved])
  const frame = mode=>viewer.current?.frameView(mode)
  return <div className="complex-view">
    <div className="complex-toolbar">
      <div role="group" aria-label="단지 시점">
        <button onClick={()=>frame('all')}><RotateCcw/>전체 보기</button>
        <button onClick={()=>frame('top')}><Map/>위에서</button>
        <button onClick={()=>frame('building')} title="앞쪽 동을 숨기고 엘리베이터와 선택 세대의 추정 창 위치 표시"><Crosshair/>동 확대</button>
        <label className="complex-place" data-active={!!place}><MapPin/>
          <select aria-label="주요 공간" value={place} onChange={e=>frame(e.target.value || 'all')}>
            <option value="">층·주요 공간</option>
            {places.filter(p=>p.level && p.id===p.level.toLowerCase()).map(p=>
              <option key={p.id} value={p.id}>{p.name}</option>)}
            {[[undefined,'지상·진입광장'],['B1','지하 1층 단면'],['B2','지하 2층 단면']].map(([floor,title])=>
              <optgroup key={title} label={title}>
                {places.filter(p=>p.level===floor && p.id!==floor?.toLowerCase()).map(p=>
                  <option key={p.id} value={p.id}>{p.name}</option>)}
              </optgroup>)}
          </select>
        </label>
      </div>
      <div role="group" aria-label="단지 표시">
        {level ? <>
          <button onClick={()=>frame('b1')} aria-pressed={level==='B1'}><Layers/>지하 1층</button>
          <button onClick={()=>frame('b2')} aria-pressed={level==='B2'}><Layers/>지하 2층</button>
        </> : <>
          <button aria-pressed={labels} onClick={()=>setLabels(!labels)}><Tags/>동 번호</button>
          <button aria-expanded={open} onClick={()=>setOpen(!open)}><Sun/>그림자</button>
        </>}
        <label><Building2/>
          <select aria-label="단지 3D 동 목록" value={building.id}
            onChange={e=>onSelect(complex.buildings.find(b=>b.id===e.target.value))}>
            {complex.buildings.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
      </div>
    </div>
    <div className="complex-stage">
      <div className="complex-canvas" ref={host}>
        <div className="complex-labels" hidden={(!labels && !level) || state!=='ready'}>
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
      <div className="complex-zoom">
        <IconButton label="확대" icon={Plus} onClick={()=>viewer.current?.zoomBy(1.3)}/>
        <IconButton label="축소" icon={Minus} onClick={()=>viewer.current?.zoomBy(1/1.3)}/>
      </div>
      {open && !level && <SunPanel {...{date,minutes}} onDate={setDate} onTime={setMinutes} onClose={()=>setOpen(false)}/>}
      {sheet && state==='ready' && <div className="site-preview" role="status">
        {error ? <>
          <span>{sheet} 도면을 불러오지 못했습니다.</span>
          <button onClick={retry}>다시 시도</button>
          <button onClick={()=>frame('all')}>지상 전체 보기</button>
        </> : sheet+' 단면을 구성하는 중…'}
      </div>}
      {state!=='ready' && <div className="site-preview" role="status">
        {state==='loading' ? '단지 3D를 구성하는 중…' : <>
          <h2>단지 3D를 표시할 수 없습니다</h2>
          <span>브라우저의 WebGL 2와 그래픽 가속 설정을 확인해 주세요.</span>
          <button onClick={()=>{setState('loading');setAttempt(n=>n+1)}}>다시 시도</button>
          <button onClick={onShowPlan}><Layers size={16}/>단지 2D로 이동</button>
        </>}
      </div>}
    </div>
    <div className="complex-caption">
      {level ? <>
        <span>{level} 단면 · {level==='B1' ? '주차 도형 2,267면' : '주차 도형 2,684면'}</span>
        <span>{level==='B1' ? '계획표 2,269면' : '창고 도형 3,241칸'} · 내부 마감 추정</span>
      </> : <>
        <span>{complex.buildings.length}개 동 · {complex.buildings.reduce((total,b)=>total+b.households,0).toLocaleString('ko-KR')}세대</span>
        <span className="complex-overview-note">{place ? '앞쪽 동 생략 · 마감·조경 추정' : '외장·조경은 개략 표현'}</span>
      </>}
      <span className="complex-focus-note">앞쪽 동 생략 · 창 위치 추정</span>
      <span>WASD 또는 오른쪽 드래그로 이동 · Q·E로 높이 조절 · 드래그로 회전 · 휠로 확대</span>
    </div>
    <HomePicker {...{building,home,choose,onLine,onUnit,onOutlook}} liftCount={shafts.length}/>
  </div>
}
