import { useCallback, useEffect, useMemo, useState } from 'react'
import { buildingLabel } from './site.js'
import { ChoiceGroup, IconButton } from '../Controls.jsx'
import SunDate from './SunDate.jsx'
import {
  Building2, ChevronDown, ChevronRight, CircleParking, Compass, Pause, Play, SkipBack, Sun,
} from 'lucide-react'
import {
  annualDirectMinutes, dayMinutes, daylightProfile, entrances, metres, outlook, parkingNear, sunlight, sunStep,
} from './siteMetrics.js'

const modes = [
  ['info','동 정보',Building2],
  ['view','향·조망',Compass], ['sun','일조',Sun], ['parking','주차',CircleParking],
]
const m = n => Math.round(n)+'m'
const clock = n => String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
const today = () => new Date(Date.now()+9*3600000).toISOString().slice(0,10)
const frame = (points,pad) => {
  const axes = [0,1].map(i=>points.map(p=>p[i]))
  return [Math.min(...axes[0])-pad,Math.min(...axes[1])-pad,
    Math.max(...axes[0])+pad,Math.max(...axes[1])+pad]
}

function compute(mode,home,floor,cad,options) {
  const { buildingId:id,floor:storey } = home
  const key = id+'-'+floor
  const door = options.origin===key ? options.door : 0
  const common = { mode,id,row:home,storey,key,door }
  switch (mode) {
    case 'view': {
      const result = outlook(home,storey)
      const labels = [id,...result.sides.map(t=>t.id)]
      if (result.hit) labels.push(result.hit.id)
      const points = [result.origin,...result.edge,...labels.map(id=>buildingLabel('G',id))]
      return {...common,...result,frame:frame(points,30)}
    }
    case 'sun': {
      const result = sunlight(home,storey,options.date,options.minutes)
      return {...common,...result,frame:frame([result.face.origin],155)}
    }
    case 'parking': {
      if (!cad) return common
      const p=parkingNear(id,floor,cad,options.radius,door)
      return {...common,...p,frame:frame(p.origins,options.radius/metres+14)}
    }
    default: return null
  }
}

export function useSiteAnalysis(building,site,cad,onSite,initialOptions) {
  const [tab,setTab] = useState('info')
  const [options,set] = useState(()=>({minutes:720,date:today(),radius:50,...initialOptions}))
  const change=useCallback(patch=>set(prev=>({...prev,...patch})),[])
  const [playFrom,setPlayFrom]=useState(null)
  function setDate(date) {
    setPlayFrom(null)
    change({date})
  }
  function seek(minutes) {
    setPlayFrom(null)
    change({minutes})
  }
  const home=useMemo(()=>{
    if (options.home?.buildingId===building.id) return options.home
    const row=building.placements[0]
    return {...row,index:0,floor:row.firstFloor}
  },[building,options.home])
  function chooseHome(index,floor=home.floor) {
    const row=building.placements[index]
    change({home:{...row,index,floor:Math.min(row.lastFloor,Math.max(row.firstFloor,floor))}})
  }
  const { floor,detail,place }=site
  const mode=place || detail || (tab==='parking' ? floor==='G' : floor!=='G') ? 'info' : tab
  useEffect(()=>{
    if (tab!==mode) setTab(mode)
  },[mode,tab])
  useEffect(()=>{setPlayFrom(null)},[mode,building.id])
  const result=useMemo(()=>compute(mode,home,floor,cad,options),[mode,home,floor,cad,options])
  function choose(next) {
    const level = next==='parking' ? (floor==='G'?'B1':floor) : next==='info'?floor:'G'
    if (level!==floor || place || detail) onSite({floor:level,detail:false,place:null})
    setTab(next)
  }
  return {mode,result,choose,options,change,home,chooseHome,playFrom,setPlayFrom,setDate,seek}
}

export function AnalysisTabs({ mode,choose,panelId }) {
  return <ChoiceGroup className="site-analysis-tabs" role={panelId?'navigation':'group'} label="동별 분석">
    {modes.map(([key,label,Icon])=><button key={key} tabIndex={(mode ?? 'info')===key ? 0 : -1} aria-pressed={mode===key}
      aria-controls={panelId} aria-expanded={panelId ? mode===key : undefined}
      title={key==='parking'?'지하 주차 편의성 분석':key==='info'?'동 정보 보기':'지상층 '+label+' 보기'}
      onClick={e=>{
        choose(key)
        if (!panelId) e.currentTarget.scrollIntoView({block:'nearest',inline:'nearest'})
      }}>
      <Icon size={15}/>{label}
    </button>)}
  </ChoiceGroup>
}

function Select({label,value,onChange,children}) {
  return <select aria-label={label} title={label} value={value} onChange={e=>onChange(e.target.value)}>{children}</select>
}

function EntryPicker({analysis,floor}) {
  const {result:{id,door,key},change}=analysis
  return <Select label="기준 출입구" value={door} onChange={v=>change({door:+v,origin:key})}>
    <option value={0}>전체 출입구</option>
    {entrances(id,floor).map(p=><option key={p.id} value={p.index}>출입구 {p.index}</option>)}
  </Select>
}

export function HomePicker({analysis,building}) {
  const {home:{index,line,floor,firstFloor,lastFloor},chooseHome}=analysis
  return <>
    <Select label="호 라인" value={index} onChange={v=>chooseHome(+v)}>
      {building.placements.map((p,i)=><option key={i} value={i}>{p.line}호 · {p.typeId}</option>)}
    </Select>
    <Select label="세대 층" value={floor} onChange={v=>chooseHome(index,+v)}>
      {Array.from({length:lastFloor-firstFloor+1},(_,i)=>firstFloor+i).map(n=>
        <option key={n} value={n}>{n}층 · {n*100+line}호</option>)}
    </Select>
  </>
}

const sunKinds={direct:'직사광',shade:'다른 동 그림자',back:'창 뒤쪽'}
const minutesPerSecond=50
const duration = minutes => {
  const hours=Math.floor(minutes/60), remainder=minutes%60
  return hours ? `${hours}시간${remainder ? ` ${remainder}분` : ''}` : `${remainder}분`
}

export function SunSlider({ label, minutes, seek }) {
  const minute=Math.floor(minutes)
  return <input type="range" min="0" max={dayMinutes} step="1" value={minute} aria-label={label}
    aria-valuetext={clock(minute)} onChange={e=>seek(+e.target.value)}
    onKeyDown={e=>{
      const direction={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key]
      if (!direction) return
      e.preventDefault()
      seek(Math.max(0,Math.min(dayMinutes,minute+direction*sunStep)))
    }}/>
}

function SunControls({analysis,building,active}) {
  const {result:p,options:{date,minutes},change,playFrom,setPlayFrom,setDate,seek}=analysis
  const {row,storey}=p
  const year=date.slice(0,4)
  const profile=useMemo(()=>daylightProfile(row,storey,date),[row,storey,date])
  const [expanded,setExpanded]=useState(false)
  const average=useMemo(()=>expanded && annualDirectMinutes(row,storey,year),[expanded,row,storey,year])
  const first=profile.sunrise
  const last=profile.sunset-1
  const playing=playFrom!==null
  const minute=Math.floor(minutes)

  useEffect(()=>{
    if (!active) setPlayFrom(null)
    if (!active || playFrom===null) return
    let current=playFrom, previous=performance.now(), frameId
    function advance(now) {
      // Limit jumps after a stalled frame or a background tab.
      const elapsed=Math.max(0,Math.min(50,now-previous))
      previous=now
      current=Math.min(last,current+elapsed*minutesPerSecond/1000)
      change({minutes:current})
      if (current===last) setPlayFrom(null)
      else frameId=requestAnimationFrame(advance)
    }
    frameId=requestAnimationFrame(advance)
    return ()=>cancelAnimationFrame(frameId)
  },[active,playFrom,last,change,setPlayFrom])

  function togglePlayback() {
    if (playing) return setPlayFrom(null)
    const start=minutes<first || minutes>=last ? first : minutes
    if (start!==minutes) change({minutes:start})
    setPlayFrom(start)
  }

  return <>
    <div className="site-sun-header">
      <div className="site-choice-line">
        <HomePicker {...{analysis,building}}/>
        <SunDate date={date} onChange={setDate}/>
      </div>
      <div className="site-sun-total">
        하루 직사광 <strong>{duration(profile.directMinutes)}</strong>
        <button aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
          {expanded?'상세 접기':'상세 보기'}<ChevronDown size={14}/>
        </button>
      </div>
    </div>
    <div className="site-sun-player">
      <div className="site-sun-controls">
        <IconButton label={playing?'일시정지':'재생'} icon={playing?Pause:Play} size={15} onClick={togglePlayback}/>
        <div className="site-sun-reading" aria-live={playing?'off':'polite'}>
          <b title="한국 시각">{clock(minute)}</b>
          <span>{p.status}</span>
        </div>
      </div>
      <div className="site-sun-timeline" data-expanded={expanded}>
        <div className="site-sun-track" role="img" aria-label={profile.segments.map(({kind,start,end})=>
          `${clock(start)}–${clock(end)} ${sunKinds[kind]}`).join(', ')}>
          {profile.segments.map(({kind,start,end})=><i key={start} data-kind={kind}
            style={{left:100*start/dayMinutes+'%',width:100*(end-start)/dayMinutes+'%'}}/>)}
        </div>
        <SunSlider label="일조 시각" {...{minutes,seek}}/>
        <div className="site-sun-hours" aria-hidden="true"><span>00:00</span><span>06:00</span>
          <span>12:00</span><span>18:00</span><span>24:00</span></div>
      </div>
    </div>
    {expanded && <div className="site-sun-details">
      <div className="site-choice-line">
        <button onClick={()=>setDate(today())}>오늘</button>
        <button onClick={()=>setDate(year+'-06-21')}>6월 21일</button>
        <button onClick={()=>setDate(year+'-12-21')}>12월 21일</button>
        <button onClick={()=>seek(first)}><SkipBack size={13}/>일출로 이동</button>
      </div>
      <div className="site-sun-key" role="group" aria-label="일조 시간대 범례">
        {Object.entries(sunKinds).map(([key,label])=><span key={key}><i data-kind={key}/>{label}</span>)}
      </div>
      <dl className="site-sun-metrics">
        <div><dt>{year}년 하루 평균</dt><dd>{duration(average)}</dd></div>
        <div><dt>최장 연속 직사광</dt><dd>{duration(profile.longestMinutes)}</dd></div>
        <div><dt>일출·일몰</dt><dd>{clock(profile.sunrise)}–{clock(profile.sunset)}</dd></div>
        <div><dt>태양 고도</dt><dd>{p.sun.altitude.toFixed(1)}°</dd></div>
      </dl>
      <span className="site-analysis-note">거실 창에 드는 직사광을 10분 간격으로 추정합니다. 시각은 한국 기준입니다. 하루 평균은 해당 연도의 모든 날짜를 기준으로 합니다. 단지 밖 건물, 발코니, 날씨는 제외합니다.</span>
    </div>}
  </>
}

function Controls({analysis,building,floor,active}) {
  const {mode,result:p,change}=analysis
  switch (mode) {
    case 'view': return <>
      <div className="site-choice-line">
        <HomePicker {...{analysis,building}}/>
        <strong>{p.label} · 약 {p.angle}°</strong>
        <span className="site-view-range">시야각 {p.halfAngle*2}° · 반경 약 {m(p.range)}</span>
      </div>
      <div className="site-view-distances">
        <strong>정면 {p.hit ? p.hit.id+'동 · '+p.hit.distance.toFixed(1)+'m' : '단지 내 다른 동 없음'}</strong>
        {p.sides.map(({id,angle,distance})=><span key={id}>
          {angle<0?'왼쪽':'오른쪽'} <b>{id}동</b> · {distance.toFixed(1)}m
        </span>)}
      </div>
      <details className="site-analysis-note" key="view">
        <summary><ChevronRight size={13}/>조망 거리 산정 기준</summary>
        선택 층의 거실 창에서 정면은 직선거리, 좌우는 보이는 외벽까지의 최단거리로 추정합니다. 단지 밖 건물과 수목은 제외합니다.
      </details>
    </>
    case 'sun': return <SunControls {...{analysis,building,active}}/>
    case 'parking': return !p.origins ? <span>주차 도면을 불러오는 중입니다.</span> : <>
      <div className="site-choice-line">
        <EntryPicker {...{analysis,floor}}/>
        <Select label="주차 반경" value={p.radius} onChange={radius=>change({radius:+radius})}>
          {[20,30,50,75,100].map(r=><option key={r} value={r}>반경 {r}m</option>)}
        </Select>
        <strong>구획 {p.available}면</strong>
        <span>장애인전용 {p.accessible}면</span>
        {floor==='B1'?<span>완속 {p.charging}면 · 과금형 {p.electric}면</span>:<span>B2 전기차 구역 없음</span>}
        {p.closest && <span>최근접 {p.closest.kind==='charging'?'완속':'과금형'} 구역 약 {m(p.closest.distance)}</span>}
      </div>
      <details className="site-analysis-note" key="parking">
        <summary><ChevronRight size={13}/>주차 구획 산정 기준 · 실시간 빈자리 미표시</summary>
        출입구에서 구획 중심까지 직선거리로 중복을 제외합니다. {floor==='B1'?'상가 포함 도면 2,267면 기준 · 계획표 2,269면':'B2 도면 2,684면 기준'}
      </details>
    </>
    default: return null
  }
}

export function AnalysisPanel(props) {
  const {building,analysis}=props
  return <div className="site-analysis">
    <div className="site-analysis-heading"><strong>{building.name}</strong>
      <span>{modes.find(([key])=>key===analysis.mode)[1]}</span></div>
    <div className="site-analysis-body"><Controls {...props}/></div>
  </div>
}
