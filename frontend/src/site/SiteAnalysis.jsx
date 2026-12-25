import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AppWindow, Building2, CircleParking, Compass, DraftingCompass, Pause, Play, Ruler, SkipBack, Sun,
} from 'lucide-react'
import { hasModel } from '../unit/types.js'
import {
  annualDirectMinutes, dayMinutes, daylightProfile, entrances, homeGaps, metres, outlook, parkingNear, sunlight, sunStep,
} from './siteMetrics.js'

const modes = [
  ['info','동 정보',Building2],
  ['view','향·조망',Compass], ['gap','동간 거리',Ruler], ['sun','일조',Sun], ['parking','주차',CircleParking],
]
const m = n => Math.round(n)+'m'
const clock = n => String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
const today = () => new Date(Date.now()+9*3600000).toISOString().slice(0,10)
const frame = (points,pad) => {
  const axes = [0,1].map(i=>points.map(p=>p[i]))
  return [Math.min(...axes[0])-pad,Math.min(...axes[1])-pad,
    Math.max(...axes[0])+pad,Math.max(...axes[1])+pad]
}

function compute(mode,building,floor,cad,options) {
  const { id,placements } = building
  const key = id+'-'+floor
  const row = placements[options.rowId===id ? options.index : 0]
  const storey = options.rowId===id ? options.storey : row.firstFloor
  const door = options.origin===key ? options.door : 0
  const common = { mode,id,row,storey,key,door }
  switch (mode) {
    case 'view': {
      const result = outlook(row,storey)
      return {...common,...result,frame:frame(result.path,39)}
    }
    case 'gap': {
      const list = homeGaps(row,storey)
      const selected = list.find(p=>p.id===options.other && options.from===id) ?? list[0]
      return {...common,list,selected,frame:frame(selected.path,60)}
    }
    case 'sun': {
      const result = sunlight(row,storey,options.date,options.minutes)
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

export function useSiteAnalysis(building,site,cad,onSite) {
  const [tab,setTab] = useState('info')
  const [options,set] = useState(()=>({minutes:720,date:today(),radius:50}))
  const change=useCallback(patch=>set(prev=>({...prev,...patch})),[])
  const { floor,detail,place }=site
  const mode=place || detail || (tab==='parking' ? floor==='G' : floor!=='G') ? 'info' : tab
  useEffect(()=>{
    if (tab!==mode) setTab(mode)
  },[mode,tab])
  const result=useMemo(()=>compute(mode,building,floor,cad,options),[mode,building,floor,cad,options])
  function choose(next) {
    const level = next==='parking' ? (floor==='G'?'B1':floor) : next==='info'?floor:'G'
    if (level!==floor || place || detail) onSite({floor:level,detail:false,place:null})
    setTab(next)
  }
  return {mode,result,choose,options,change}
}

export function AnalysisTabs({ mode,choose }) {
  return <div className="site-analysis-tabs" role="group" aria-label="동별 분석">
    {modes.map(([key,label,Icon])=><button key={key} aria-pressed={mode===key}
      title={key==='parking'?'지하 주차 편의성 분석':key==='info'?'동 정보 보기':'지상층 '+label+' 보기'}
      onClick={e=>{
        choose(key)
        e.currentTarget.scrollIntoView({block:'nearest',inline:'nearest'})
      }}>
      <Icon size={15}/>{label}
    </button>)}
  </div>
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

function HomePicker({analysis,building,onLine,onOutlook}) {
  const {result:{row,storey,id},change}=analysis
  return <>
    <Select label="호 라인" value={building.placements.indexOf(row)}
      onChange={v=>{
        const {firstFloor,lastFloor}=building.placements[v]
        change({index:+v,rowId:id,storey:Math.min(lastFloor,Math.max(firstFloor,storey))})
      }}>
      {building.placements.map((p,i)=><option key={i} value={i}>{p.line}호 · {p.typeId}</option>)}
    </Select>
    <Select label="세대 층" value={storey} onChange={v=>change({storey:+v,rowId:id,index:building.placements.indexOf(row)})}>
      {Array.from({length:row.lastFloor-row.firstFloor+1},(_,i)=>
        <option key={i} value={row.firstFloor+i}>{(row.firstFloor+i)*100+row.line}호</option>)}
    </Select>
    {onLine && <button className="site-open-home" title="선택 세대 도면 열기" aria-label="선택 세대 도면 열기"
      onClick={()=>onLine({...row,floor:storey})}><DraftingCompass size={15}/></button>}
    {onOutlook && hasModel(row.typeId) && <button className="site-open-home" title="선택 세대 창밖 보기" aria-label="선택 세대 창밖 보기"
      onClick={()=>onOutlook({...row,floor:storey})}><AppWindow size={15}/></button>}
  </>
}

const sunKinds={direct:'직사광',shade:'다른 동 그림자',back:'창 뒤쪽'}
const duration = minutes => {
  const hours=Math.floor(minutes/60), remainder=minutes%60
  return hours ? `${hours}시간${remainder ? ` ${remainder}분` : ''}` : `${remainder}분`
}

function SunControls({analysis,building,onLine,onOutlook,active}) {
  const {result:p,options:{date,minutes},change}=analysis
  const {row,storey}=p
  const year=date.slice(0,4)
  const profile=useMemo(()=>daylightProfile(row,storey,date),[row,storey,date])
  const average=useMemo(()=>annualDirectMinutes(row,storey,year),[row,storey,year])
  const first=Math.ceil(profile.sunrise/sunStep)*sunStep
  const last=Math.floor((profile.sunset-1)/sunStep)*sunStep
  const [playing,setPlaying]=useState(false)

  useEffect(()=>{
    if (!active) setPlaying(false)
    if (!active || !playing) return
    const timer=setTimeout(()=>{
      const next=Math.min(last,minutes+sunStep)
      change({minutes:next})
      if (next===last) setPlaying(false)
    },200)
    return ()=>clearTimeout(timer)
  },[active,playing,minutes,last,change])

  function setDate(value) {
    setPlaying(false)
    change({date:value})
  }

  function seek(value) {
    setPlaying(false)
    change({minutes:value})
  }

  function togglePlayback() {
    if (!playing && (minutes<first || minutes>=last)) change({minutes:first})
    setPlaying(!playing)
  }

  return <>
    <div className="site-choice-line">
      <HomePicker {...{analysis,building,onLine,onOutlook}}/>
      <input type="date" aria-label="일조 날짜" value={date} min="1900-01-01" max="2100-12-31"
        onChange={e=>{ if (e.target.value && e.target.validity.valid) setDate(e.target.value) }}/>
      <button onClick={()=>setDate(today())}>오늘</button>
      <button onClick={()=>setDate(year+'-06-21')}>6월 21일</button>
      <button onClick={()=>setDate(year+'-12-21')}>12월 21일</button>
    </div>
    <div className="site-choice-line site-sun-controls">
      <button className="site-sun-restart" aria-label="일출 시각으로 이동" title="일출 시각으로 이동"
        onClick={()=>seek(first)}><SkipBack size={14}/></button>
      <button onClick={togglePlayback}>{playing ? <Pause size={14}/> : <Play size={14}/>}{playing?'일시정지':'재생'}</button>
      <b>{clock(minutes)} KST</b>
      <span className="site-sun-reading" aria-live={playing?'off':'polite'}>
        <strong>{p.status}</strong><span>태양 고도 {p.sun.altitude.toFixed(1)}°</span>
      </span>
    </div>
    <div className="site-sun-timeline">
      <div className="site-sun-track" role="img" aria-label={profile.segments.map(({kind,start,end})=>
        `${clock(start)}–${clock(end)} ${sunKinds[kind]}`).join(', ')}>
        {profile.segments.map(({kind,start,end})=><i key={start} data-kind={kind}
          style={{left:100*start/dayMinutes+'%',width:100*(end-start)/dayMinutes+'%'}}/>)}
      </div>
      <input type="range" min="0" max={dayMinutes} step={sunStep} value={minutes} aria-label="일조 시각"
        aria-valuetext={clock(minutes)} onChange={e=>seek(+e.target.value)}/>
      <div className="site-sun-hours" aria-hidden="true"><span>00:00</span><span>06:00</span>
        <span>12:00</span><span>18:00</span><span>24:00</span></div>
    </div>
    <div className="site-sun-key" role="group" aria-label="일조 시간대 범례">
      {Object.entries(sunKinds).map(([key,label])=><span key={key}><i data-kind={key}/>{label}</span>)}
    </div>
    <dl className="site-sun-metrics">
      <div><dt>선택일 직사광</dt><dd>{duration(profile.directMinutes)}</dd></div>
      <div><dt>{year}년 하루 평균</dt><dd>{duration(average)}</dd></div>
      <div><dt>최장 연속 직사광</dt><dd>{duration(profile.longestMinutes)}</dd></div>
      <div><dt>일출·일몰</dt><dd>{clock(profile.sunrise)}–{clock(profile.sunset)}</dd></div>
    </dl>
    <span className="site-analysis-note">거실 창 기준 직사광을 10분 간격으로 추정합니다. 연평균은 그해 모든 날짜 기준입니다. 단지 밖 건물, 발코니, 날씨는 계산에서 제외합니다.</span>
  </>
}

function Controls({analysis,building,floor,onLine,onOutlook,active}) {
  const {mode,result:p,change}=analysis
  const {id,selected:s}=p
  switch (mode) {
    case 'gap': return <>
      <div className="site-choice-line"><HomePicker {...{analysis,building,onLine,onOutlook}}/></div>
      <div className="site-choice-line">
        <Select label="비교할 동" value={s.id} onChange={other=>change({other,from:id})}>
          {p.list.map(({id,distance},i)=><option key={id} value={id}>{id}동 · {distance.toFixed(1)}m{!i?' (최근접)':''}</option>)}
        </Select>
        <strong>수평 약 {s.distance.toFixed(1)}m</strong>
        {p.list.slice(0,3).map(item=><button key={item.id} aria-pressed={item===s}
          onClick={()=>change({other:item.id,from:id})}>{item.id}동</button>)}
      </div>
      <span className="site-analysis-note">선택 세대의 거실 창 기준점에서 비교 동의 1층 외곽까지 잰 추정 거리입니다.
        {s.belowEye && ` ${s.id}동은 선택 층의 눈높이보다 낮게 추정됩니다.`}</span>
    </>
    case 'view': return <>
      <div className="site-choice-line">
        <HomePicker {...{analysis,building,onLine,onOutlook}}/>
        <strong>{p.label} · 약 {p.angle}°</strong>
        <span>{p.hit ? '정면 '+p.hit.id+'동까지 약 '+m(p.hit.distance) : '정면에 단지 내 다른 동 없음'}</span>
      </div>
      <span className="site-analysis-note">거실 기준 추정 방향입니다. 선택 층 눈높이와 각 동 최고 높이로 정면을 비교하며 지형·수목·단지 밖 건물은 제외합니다.</span>
    </>
    case 'sun': return <SunControls {...{analysis,building,onLine,onOutlook,active}}/>
    case 'parking': return !p.origins ? <span>주차 도면을 불러오는 중입니다.</span> : <>
      <div className="site-choice-line">
        <EntryPicker {...{analysis,floor}}/>
        <Select label="주차 반경" value={p.radius} onChange={radius=>change({radius:+radius})}>
          {[20,30,50,75,100].map(r=><option key={r} value={r}>반경 {r}m</option>)}
        </Select>
        <strong>구획 {p.available}면</strong>
        <span>장애인전용 {p.accessible}면</span>
        {floor==='B1'?<span>완속 {p.charging}면 · 과금형 {p.electric}면</span>:<span>B2 전기차 구역 없음</span>}
      </div>
      <span className="site-analysis-note">
        {p.closest && '최근접 '+(p.closest.kind==='charging'?'완속':'과금형')+' 구역 약 '+m(p.closest.distance)+' · '}
        출입구에서 구획 중심까지 직선거리로 중복을 제외합니다. {floor==='B1'?'상가 포함 도면 2,267면 기준 · 계획표 2,269면':'B2 도면 2,684면 기준'} · 실시간 빈자리 미표시</span>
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
