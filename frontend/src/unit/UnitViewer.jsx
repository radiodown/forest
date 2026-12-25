import { usesPlanProfile, windowSeat } from './types.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Armchair, Box, BrickWall, ChevronDown, DoorClosed, DoorOpen, Footprints, Info,
  Map, MapPin, Minus, MoveHorizontal, Plug, Plus, RotateCcw, Scan, SwatchBook, Tags,
} from 'lucide-react'
import { Dialog, IconButton } from '../Controls.jsx'
import { PaidButton, PaidPanel } from '../PaidOptions.jsx'
import { usePlan } from '../plan/usePlan.js'
import { doorClosed, openingSides, screenLeaves } from '../plan/doors.js'
import { openingCenter } from '../plan/wallGeometry.js'
import { ceilingHeightFor, isTray, trayHeightFor } from '../plan/ceilingLayout.js'
import { kitchenView, roomAt } from './movement.js'
import { createViewer } from './viewer.js'
import { preset, fixtureGroup, shownForPlan } from './options.js'
import FinishSchedule, { FinishPanel } from './FinishSchedule.jsx'
import FurniturePanel from './FurniturePanel.jsx'
import ElectricalPanel, { SocketPins } from './ElectricalPanel.jsx'
import { powerSource } from './powerPoints.js'
import './unit.css'

const primary = ['거실','주방','현관','침실 1','침실 2','침실 3']
const initial = {inside:false, room:'거실'}

function MovePad({viewer}) {
  function move(event) {
    const el = event.currentTarget
    if (!el.hasPointerCapture(event.pointerId)) return
    const bounds = el.getBoundingClientRect()
    const x = event.clientX-bounds.x-bounds.width/2
    const y = event.clientY-bounds.y-bounds.height/2
    const length = Math.max(bounds.width*.32,Math.hypot(x,y))
    el.firstChild.style.transform='translate('+x/length*25+'px,'+y/length*25+'px)'
    viewer.current?.steer(x/length,-y/length)
  }
  return <div className="move-pad" aria-hidden="true" onPointerDown={e=>{
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    move(e)
  }} onPointerMove={move} onLostPointerCapture={e=>{
    e.currentTarget.firstChild.style.transform=''
    viewer.current?.steer(0,0)
  }}><span/></div>
}

function Minimap({plan,marker,watch,shown,toggledDoors}) {
  return <svg className="unit-map" viewBox={[-500,-430,plan.width+1000,plan.height+900].join(' ')} aria-label="실내 현재 위치"
    onClick={e=>{
      const group=e.currentTarget.firstElementChild
      const at=new DOMPoint(e.clientX,e.clientY).matrixTransform(group.getScreenCTM().inverse())
      watch(roomAt(plan,at.x,at.y))
    }}>
    <g transform={plan.mirrored?'translate('+plan.width+' 0) scale(-1 1)':undefined}>
      <polygon points={plan.frame.points.join(' ')} fill="#f5efe1"/>
      {plan.geometry.solids.map(({box:[x,y,w,h]},i)=>
        <rect key={i} x={x} y={y} width={w} height={h} fill="#464649"/>)}
      <path d={plan.shaftPath} fill="#827f77" fillRule="evenodd"/>
      {plan.geometry.openings.filter(o=>o.kind==='screen').map(o=>{
        const id=openingCenter(o).join()
        const shut=doorClosed(openingSides(plan,o).map(s=>s.room),id,toggledDoors)
        const lines=screenLeaves(o).map(({axis,open,closed,span})=>{
          const start=shut?closed:open
          return o.vertical?'M'+axis+' '+start+'v'+span:'M'+start+' '+axis+'h'+span
        })
        return <path key={id} d={lines.join('')} stroke="#4680a0" strokeWidth="95"/>
      })}
      {plan.fittings.map(({path,item,bay,option},i)=>{
        if (!path || !shown[fixtureGroup(item)]) return null
        if (bay) return <g key={i} fill="#b7ad99">
          {bay.sides.map(([x,y,width,height],j)=><rect key={j} {...{x,y,width,height}}/>)}
        </g>
        return <path key={i} d={path} fill={option?'#83b3cb':'#b7ad99'}/>
      })}
      <g ref={marker}>
        <path d="M0 0L-1580 -2480Q0 -3300 1580 -2480Z" fill="#1267c25e"/>
        <circle r="435" fill="#176fc4" stroke="white" strokeWidth="144"/>
        <path d="M0 -1250L-380 -656H380Z" fill="#176fc4"/>
      </g>
    </g>
  </svg>
}

function Help({address,plan,wall,selection,close}) {
  const ceilingHeight=ceilingHeightFor(plan)
  return <Dialog title={plan.key+' 3D 세대 안내'} onClose={close}>
    <div className="unit-info">
      <h3>{address} · {plan.expanded?'확장형':'비확장형'}{plan.mirrored?' · 좌우 반전':''}</h3>
      <p>입체 평면도에서 W와 S를 누르면 시점이 위아래로, A와 D를 누르면 좌우로 이동합니다. Q와 E를 누르면 회전 중심축이 수직으로 내려가거나 올라갑니다. 마우스 오른쪽 버튼이나 두 손가락으로 끌어도 이동할 수 있습니다. 드래그로 회전하고 휠이나 두 손가락으로 확대합니다. ‘도면 방향으로 위에서 보기’로 2D 도면과 대조하고, 방을 누르면 실내로 들어갑니다.</p>
      <p>입체 평면도와 실내에서 문짝이나 손잡이를 누르면 문이 닫히고, 닫힌 문을 누르면 다시 열립니다. 실내에서는 가까운 문을 F로도 여닫을 수 있습니다.</p>
      <p>‘공간 선택’에서 창 손잡이를 가까이 볼 수 있습니다. 기본 이중창은 안쪽 창짝이나 손잡이를 누르면 옆으로 밀립니다. 한 번 더 누르면 닫힙니다. 가까이에서는 F로도 조작할 수 있습니다. 외창과 발코니 분합창, KPS88은 고정된 모습으로 표시합니다.</p>
      <p>실내에서 화면을 끌어 시선을 돌리고, WASD나 왼쪽 아래 이동 패드로 걸어보세요. Q와 E로 눈높이를 낮추거나 높일 수 있습니다. Esc로 입체 평면도로 돌아갑니다.</p>
      {!!Object.keys(plan.selection).length && <p>‘옵션’에서 고른 항목은 도면과 공유합니다. 현관중문과 유리 미닫이문도 여닫을 수 있습니다. 기본 배치로 돌아가려면 ‘옵션’에서 ‘선택 초기화’를 누르세요.</p>}
      <h3>창밖 풍경</h3>
      <p>실내에 들어가면 선택한 동·층·호의 창밖에 단지와 주변 풍경이 보입니다. 방을 옮기거나 걷다가 멈추면 그 자리에서 보이는 모습으로 바뀝니다. ‘창밖 보기’는 거실 창가로 이동합니다. 날짜와 시각은 단지 3D의 ‘그림자’ 설정을 따릅니다.</p>
      <p>창 위치와 단지 외관은 추정입니다. 주변 건물의 윤곽과 층수, 지형은 공개 지도에서 가져왔고 층수가 없는 건물은 비슷한 높이로 채웠습니다. 단지 남서쪽 파주메디컬클러스터 부지와 북서쪽 공동주택 부지처럼 앞으로 건물이 들어설 땅은 비워 두었습니다. 실제 조망을 보장하지 않습니다.</p>
      <p>건물·지도 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>.
        지형: produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under COPERNICUS by the European Union and ESA; all rights reserved.</p>
      <h3>도면과 마감 기준</h3>
      <p>‘공간 선택 → 거실 우물천장’에서 기본등과 ‘옵션 → 조명특화 → 거실 조명’의 간접등을 비교할 수 있습니다.
        ‘거실·주방’ 조명을 지원하는 타입은 선택 후 ‘공간 선택 → 주방 우물천장’도 열립니다.
        <a href="https://unjeong-iparkcity.com/contents/sub04_02.php" target="_blank" rel="noreferrer"> 사이버 모델하우스(74·84A·113)</a>와
        타입별 조명 배치도를 참고했습니다. 천장 높이 {ceilingHeight.toLocaleString()} mm와 우물 단차 {trayHeightFor(plan)-ceilingHeight} mm는 추정값입니다.</p>
      {plan.selection.kitchen && <p>‘공간 선택 → 주방 상부장’에서 상부장 위 간접등과 하부 작업등을 볼 수 있습니다. 옵션 카탈로그 28~29쪽과
        <a href="https://unjeong-iparkcity.com/contents/sub04_02.php" target="_blank" rel="noreferrer"> 사이버 모델하우스(74·84A·113)</a>를 참고했습니다.
        천장과의 간격과 조명 배치는 추정값입니다.
        {['171','192','197'].includes(plan.key) && ' 이 타입은 카탈로그에 조명형 장식장만 명시되어 있어 상부장 조명은 연출 예시입니다.'}
        {kitchenView(plan) && ' 장식장의 문 분할과 선반 높이는 예시입니다. 장식장·팬트리 소품은 ‘가구·옵션’에서 끌 수 있습니다.'}</p>}
      <p>3D 평면과 공간별 면적은 건축도의 치수를 기준으로 합니다. 벽체와 마감 두께에 따라 실제 실내 치수가 달라질 수 있습니다.</p>
      <FinishSchedule plan={plan} selection={selection}/>
      <p>‘마감재’에서 기본형과 유상 품목을 비교하세요. ‘가구·옵션’의 ‘기본시공’은 가구와 마감을 함께 초기화합니다. ‘도면 기준’과 ‘모두 끄기’에서는 선택한 마감이 유지됩니다.</p>
      <p>월패드, 스위치, 주방 TV와 전동건조대 등 설비 위치는 공간에 맞춰 추정했습니다. 기기 화면의 시각과 온도는 표시 예시입니다.</p>
      <p>‘전기·통신’에서 콘센트와 통신 단자, 분전반을 찾을 수 있습니다. {powerSource(plan)}입니다. 높이가 없는 항목은 3D 예시이며, 빨간 기호는 사양을 알 수 없어 덮개로 표시합니다. 비데 전원 코드는 연출 예시입니다.</p>
      <p>{plan.expanded && wall ? '동별 건축도 '+wall.page+'쪽에서 일치하는 벽 두께를 반영했습니다. '+wall.note :
        plan.expanded ? plan.key+' 기준 벽선을 사용합니다.' : '비확장형은 구도면을 기준으로 재구성했습니다.'}</p>
      {!usesPlanProfile(plan.key) && <p>{plan.expanded
        ? '싱크대 앞 창은 폭 1,200 × 높이 1,250 mm입니다. 기준층 구조도와 바닥 마감선을 적용해 창 하단은 바닥에서 1,110 mm, 상단은 2,360 mm로 표시합니다.'
        : '주방 발코니 출입창은 도면상 폭 1,200 × 높이 2,500 mm입니다. 화면에서는 천장고 2,400 mm에 맞춰 표시합니다.'}</p>}
      {plan.key==='84B' && <>
        <p>84B 구도면 A1-1207과 A1-1208을 참고했습니다. 확장형은 거실 두 면의 창과 주방 측창, 다용도실을 표시합니다. 비확장형은 알파룸과 발코니 3곳을 둘러볼 수 있습니다.</p>
      </>}
      <h3>가구·옵션</h3>
      <p>‘도면 기준’은 {plan.typeId} {plan.expanded?'확장형':'비확장형'} 평면의 수납 가구, 주방과 욕실 설비를 표시합니다. 벽을 세우거나 실내로 들어가면 상부장과 거울장도 보입니다.</p>
      <p>품목별로 표시하거나 ‘모두 끄기’로 세대 옵션에서 선택한 설비만 남길 수 있습니다. 이동 가구와 별도 가전은 제외했습니다. 가구 치수는 예시이며 실제 계약 품목과 다를 수 있습니다.</p>
      {!plan.expanded && plan.key==='197' && <p>197-P 비확장형은 192-P 구도면과 분양 평면도의 침실 4 옆 점선을 참고해 추정했습니다.</p>}
    </div>
  </Dialog>
}

// The site view starts at the same moment.
const defaultLight={date:'2026-05-15',minutes:660}

// startRoom: begin inside this room instead of above the plan.
export default function UnitViewer({home,siteView,startRoom,expansion,furnishing,options:[selection,change],onPlan,toggledDoors,toggleDoor}) {
  const [expanded,setExpanded] = expansion
  const {address,wallData,wall,plan} = usePlan(home,expanded,true,selection)
  const { rooms } = plan
  const feature=kitchenView(plan)?.name
  const shortcuts=['거실',windowSeat,'주방',...(feature?[feature]:[]),...primary.slice(2)]
  const basic=useMemo(()=>({shown:preset('basic',plan.key)}),[plan.key])
  const [layout=basic,setLayout] = furnishing
  const [status,setStatus] = useState(()=>startRoom ? {inside:true,room:startRoom} : initial)
  const {inside,room,open,sash,socket} = status
  const [detailViews,setDetailViews]=useState([])
  const [scenery,setScenery]=useState(null)
  const [cutaway,setCutaway] = useState(true)
  const [panel,setPanel] = useState(null)
  const [sockets,setSockets]=useState([])
  const [only,setOnly]=useState(false)
  const [covered,setCovered]=useState(false)
  const inspectPower=panel==='power'
  const powerButton=useRef(null)
  const locate=point=>viewer.current?.showSocket(point)
  const panelButton = useRef(null), finishButton=useRef(null), paidButton=useRef(null)
  const finishCount=Object.keys(layout.finishes??{}).length
  // Preview hidden outlets without changing the saved furniture switches.
  const options=useMemo(()=>({cutaway,toggledDoors,inspectPower,layout:inspectPower?
    {...layout,shown:{...layout.shown,electrical:true},powerOnly:only}:layout}),
    [layout,cutaway,toggledDoors,inspectPower,only])
  const [names,setNames] = useState(true)
  const [map,setMap] = useState(true)
  const [info,setInfo] = useState(false)
  const infoButton=useRef(null)
  const [state,setState] = useState('loading')
  const [attempt,setAttempt] = useState(0)
  const [blocked,setBlocked] = useState(false)
  const viewer = useRef(null), host = useRef(null), labels = useRef(null), marker = useRef(null)
  const opts = useRef({plan,options,home})
  const lastView = useRef(status)
  const waiting = expanded && wallData.loading
  const ready = !waiting && state==='ready'
  const watch = name=>viewer.current?.showRoom(name)
  function closePanel() {
    setPanel(null)
    const opener=inspectPower?powerButton:panel==='paid'?paidButton:panel==='finishes'?finishButton:panelButton
    opener.current?.focus({preventScroll:true})
  }

  useEffect(()=>{
    opts.current={plan,options,home}
    viewer.current?.configure(options,plan)
  },[options,plan,home])

  useEffect(()=>{
    if (waiting) return
    setState('loading')
    setBlocked(false)
    setScenery(null)
    let timeout
    const ui = {
      toggleDoor,
      sockets:setSockets,
      detailViews:setDetailViews,
      covered:setCovered,
      scenery:setScenery,
      status(inside,room,open,socket=null,sash=false) {
        const old=lastView.current
        if (old.inside===inside && old.room===room && old.open===open && old.sash===sash && old.socket===socket) return
        lastView.current={inside,room,open,socket,sash}
        setStatus(lastView.current)
      },
      labels(project) {
        // Measure before moving any buttons to avoid repeated layout during rotation.
        if (!labels.current) return
        const buttons = Array.from(labels.current.children, el=>({
          el, w:el.offsetWidth, h:el.offsetHeight,
        }))
        const pins=labels.current.dataset.power==='true'
        const width=labels.current.clientWidth
        const placed = []
        for (const {el,w,h} of buttons) {
          const [center,y]=project(+el.dataset.x,+el.dataset.z,el.dataset.y && +el.dataset.y)
          // Closely spaced outlets can share a wall. Move the pin by the
          // smallest amount that keeps both targets clickable.
          let x,z,distance=Infinity
          const offsets=pins?[0,...placed.flatMap(b=>[b.x-center-w-2,b.x-center+w+2])]
            .filter(dx=>Math.abs(dx)<=2*w+4).sort((a,b)=>Math.abs(a)-Math.abs(b)):[0,8,-8]
          for (const dx of offsets) {
            if (Math.abs(dx)>=distance) break
            if (pins && (center+dx<w/2 || center+dx>width-w/2)) continue
            const nearby = placed.filter(b=>Math.abs(center+dx-b.x)<(w+b.w)/2+(pins?1:2))
            const edges = nearby.flatMap(b=>{
              const gap = (h+b.h)/2+2
              return [b.z-gap,b.z+gap]
            })
            const top = [y,...edges].sort((a,b)=>Math.abs(a-y)-Math.abs(b-y))
              .find(t=>Math.abs(t-y)<=(pins?2*h:21) && nearby.every(b=>Math.abs(t-b.z)>=(h+b.h)/2+1))
            if (top===undefined) continue
            const d=Math.hypot(dx,top-y)
            if (d>=distance) continue
            x=center+dx
            z=top
            distance=d
            if (!pins) break
          }
          el.style.visibility=z===undefined?'hidden':''
          if (z===undefined) continue
          placed.push({x,z,w,h})
          el.style.left=x+'px'
          el.style.top=z+'px'
        }
      },
      marker(x,z,yaw) {
        marker.current?.setAttribute('transform','translate('+x+' '+z+') rotate('+yaw*180/Math.PI+')')
      },
      blocked() {
        clearTimeout(timeout)
        setBlocked(true)
        timeout=setTimeout(()=>setBlocked(false),1800)
      },
      failed() { setState('error') },
    }
    const frame=requestAnimationFrame(()=>{
      try {
        viewer.current=createViewer(host.current,opts.current.plan,ui,opts.current.options,lastView.current,
          {home:opts.current.home,light:siteView?.current.date ?
            {date:siteView.current.date,minutes:siteView.current.minutes} : defaultLight})
        setState('ready')
      } catch (error) {
        console.error(error)
        ui.failed()
      }
    })
    return ()=>{
      clearTimeout(timeout)
      cancelAnimationFrame(frame)
      viewer.current?.dispose()
      viewer.current=null
    }
  },[address,home.typeId,home.mirrored,expanded,wall,waiting,attempt])

  return <div className="unit-view" data-type={plan.key} data-inside={inside} data-panel={!!panel && ready}
    data-docked={ready && inspectPower}
    data-ceiling={room.endsWith('우물천장')}
    onKeyDownCapture={e=>{
      if (panel && !info && e.key==='Escape') {
        e.stopPropagation()
        closePanel()
      }
    }}>
    <div className="unit-canvas" ref={host}/>
    <div className="unit-labels" ref={labels} data-power={inspectPower} aria-hidden={!ready||inside||(!names&&!inspectPower)}>
      {inspectPower ? <SocketPins {...{sockets,locate}}/> : rooms.map(r=>
        <button key={r.room} data-x={r.x} data-z={r.y} onClick={()=>watch(r.room)}
          title={r.room+' · 약 '+r.area.toFixed(1)+' m² · 원도 치수'}>
          {r.room}{(primary.includes(r.room)||r.room.startsWith('욕실')) &&
            <small>{r.area.toFixed(1)} m²</small>}
        </button>)}
    </div>
    <div hidden={!ready||!inside||!map}><Minimap {...{plan,marker,watch,toggledDoors}} shown={shownForPlan(plan,options.layout.shown,options.layout.powerOnly)}/></div>
    {state==='error' ? <div className="unit-alternatives" role="alert">
      <p>3D 화면을 열지 못했습니다. 브라우저의 WebGL 2 지원과 그래픽 가속 설정을 확인하세요.</p>
      <button onClick={()=>setAttempt(n=>n+1)}>다시 시도</button>
      <button onClick={onPlan}>{plan.key} 도면 열기</button>
    </div> : !ready ? <p className="unit-loading" role="status">{plan.key} 공간을 구성하는 중…</p> : <>
      <div className="unit-bar unit-mode">
        <IconButton label="입체 평면도" icon={Box} aria-pressed={!inside} onClick={()=>viewer.current.overview()}/>
        <IconButton label="실내 탐색" icon={Footprints} aria-pressed={inside} onClick={()=>watch(room)}/>
      </div>
      <div className="unit-bar unit-options">
        <IconButton label="발코니 확장" icon={MoveHorizontal} aria-pressed={expanded}
          title={expanded?'발코니 확장 끄기':'발코니 확장 켜기'} onClick={()=>setExpanded(!expanded)}/>
        <PaidButton plan={plan} buttonRef={paidButton} open={panel==='paid'}
          onClick={()=>setPanel(panel==='paid'?null:'paid')}/>
        <button ref={finishButton} className="unit-panel-button unit-finish-button" aria-label="마감재"
          aria-expanded={panel==='finishes'} aria-controls={panel==='finishes'?'unit-materials':undefined}
          onClick={()=>setPanel(panel==='finishes'?null:'finishes')}>
          <SwatchBook size={17}/>마감재{finishCount>0 && <span>{finishCount}</span>}
        </button>
        <button ref={panelButton} className="unit-panel-button" aria-expanded={panel==='furniture'}
          aria-controls={panel==='furniture'?'unit-furniture':undefined} onClick={()=>setPanel(panel==='furniture'?null:'furniture')}>
          <Armchair size={17}/>가구·옵션<ChevronDown size={14}/>
        </button>
        <IconButton ref={powerButton} label="전기·통신" title="전기·통신 · 콘센트와 분전반 위치" icon={Plug}
          aria-expanded={inspectPower} aria-controls={inspectPower?'unit-power':undefined}
          onClick={()=>{setOnly(false);setPanel(inspectPower?null:'power')}}/>
        {inside ? <IconButton label="미니맵" icon={Map} aria-pressed={map} onClick={()=>setMap(!map)}/> : <>
          <IconButton label={cutaway?'벽 세우기':'벽 낮추기'} icon={BrickWall}
            onClick={()=>setCutaway(!cutaway)}/>
          {!inspectPower && <IconButton label="공간 이름과 면적" icon={Tags} aria-pressed={names} onClick={()=>setNames(!names)}/>}
        </>}
        <IconButton ref={infoButton} label="3D 조작법과 도면 기준" icon={Info} onClick={()=>setInfo(true)}/>
      </div>
      {panel==='paid' && <PaidPanel {...{plan,change}} expand={()=>setExpanded(true)} close={closePanel}/>}
      {panel==='furniture' && <FurniturePanel {...{layout,setLayout,plan}} close={closePanel}/>}
      {inspectPower && <ElectricalPanel {...{plan,sockets,locate,only,setOnly}} selected={socket} close={closePanel}/>}
      {inspectPower && socket && covered && !only &&
        <button className="unit-covered" onClick={()=>setOnly(true)}><Plug size={15}/>가구 뒤 전기 설비 보기</button>}
      {panel==='finishes' && <FinishPanel {...{layout,setLayout,plan,watch}} currentRoom={inside?room:null} close={closePanel}/>}
      {wallData.error && expanded && <button className="unit-retry" onClick={wallData.retry}>기준 벽 사용 중 · 층별 벽 다시 불러오기</button>}
      <div className="unit-bar unit-zoom">
        {!inside && <IconButton label="도면 방향으로 위에서 보기" icon={Scan} onClick={()=>viewer.current.overview(true)}/>}
        <IconButton label="확대" icon={Plus} onClick={()=>viewer.current.zoom(1.2)}/>
        <IconButton label="축소" icon={Minus} onClick={()=>viewer.current.zoom(1/1.2)}/>
        <IconButton label="시점 초기화" icon={RotateCcw} onClick={()=>viewer.current.reset()}/>
      </div>
      {inside && room===windowSeat && scenery && <p className="unit-outlook" role="status">
        {scenery==='loading' ? '창밖 풍경을 그리는 중…' : scenery==='failed' ? <>
          창밖 풍경을 불러오지 못했습니다. <button onClick={()=>viewer.current.openWindows()}>다시 시도</button>
        </> : <>
          추정 풍경 · 실제 조망과 다를 수 있음
          <small>지도 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> · 지형 Copernicus DEM</small>
        </>}
      </p>}
      {inside && <MovePad viewer={viewer}/>}
      {inside && open!=null && <button className="unit-door" onClick={()=>viewer.current.usePanel()}>
        {sash?<MoveHorizontal size={16}/>:open?<DoorClosed size={16}/>:<DoorOpen size={16}/>}
        {sash?(open?'내창 닫기':'내창 열기'):blocked?'한 걸음 물러나세요':open?'문 닫기':'문 열기'} <kbd>F</kbd>
      </button>}
      <div className="unit-bar unit-rooms" role="group" aria-label="실내 바로가기">
        {shortcuts.filter(name=>name===feature || name===windowSeat || plan.rooms.some(r=>r.room===name)).map(name=>
          <button key={name} aria-pressed={inside&&name===room} onClick={()=>watch(name)}>{name}</button>)}
        <label>
          <MapPin size={15}/>{inside && !shortcuts.includes(room) ? room : '공간 선택'}<ChevronDown size={15}/>
          <select value="" aria-label="공간 선택" onChange={e=>watch(e.target.value)}>
            <option value="" disabled>공간 선택</option>
            {plan.installation.ceiling.filter(isTray).map(t=><option key={t.room+' 우물천장'}>{t.room} 우물천장</option>)}
            <option>{windowSeat}</option>
            {plan.selection.kitchen && <option>주방 상부장</option>}
            {feature==='주방 장식장' && <option>{feature}</option>}
            {detailViews.map(name=><option key={name}>{name}</option>)}
            {plan.rooms.map(({room})=><option key={room}>{room}</option>)}
          </select>
        </label>
      </div>
    </>}
    {info && <Help {...{address,plan,wall}} selection={layout.finishes} close={()=>{
      setInfo(false)
      requestAnimationFrame(()=>infoButton.current?.focus({preventScroll:true}))
    }}/>}
  </div>
}
