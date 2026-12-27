import { windowSeat } from './types.js'
import { memo, useCallback, useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  Armchair, Box, BrickWall, ChevronDown, DoorClosed, DoorOpen, Footprints, Hand, Image, ImageOff, Info,
  Map, MapPin, ArrowDownToLine, MoveHorizontal, Plug, ScanEye, SwatchBook, Tags,
} from 'lucide-react'
import { ZoomControls } from '../ZoomControls.jsx'
import { unitStep } from '../zoom.js'
import { BalconyChoice, Dialog, IconButton, ViewLoading } from '../Controls.jsx'
import { PaidButton, PaidPanel } from '../PaidOptions.jsx'
import { usePlan } from '../plan/usePlan.js'
import { readPreference, usePreference } from '../preferences.js'
import { doorClosed, openingSides, screenLeaves } from '../plan/doors.js'
import { openingCenter } from '../plan/wallGeometry.js'
import { afterPaint } from '../render/afterPaint.js'
import { kitchenView, roomAt } from './movement.js'
import { createViewer, minFov, maxFov } from './viewer.js'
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

const Minimap = memo(function Minimap({plan,marker,watch,shown,toggledDoors,halfAngle}) {
  const dx=2900*Math.sin(halfAngle), dy=-2900*Math.cos(halfAngle)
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
          {plan.installation.fridge.map(({name,storage,rect:[x,y,width,height]})=>
            <rect key={name} {...{x,y,width,height}} fill={storage?'#b7ad99':'#83b3cb'} stroke="#f5efe1" strokeWidth="42"/>)}
        </g>
        return <path key={i} d={path} fill={option?'#83b3cb':'#b7ad99'}/>
      })}
      <g ref={marker}>
        <path d={`M0 0L${-dx} ${dy}A2900 2900 0 0 1 ${dx} ${dy}Z`} fill="#1267c25e"/>
        <circle r="435" fill="#176fc4" stroke="white" strokeWidth="144"/>
        <path d="M0 -1250L-380 -656H380Z" fill="#176fc4"/>
      </g>
    </g>
  </svg>
})

function Help({address,plan,wall,selection,close}) {
  return <Dialog title="집 둘러보기" onClose={close}>
    <div className="unit-info">
      <ul>
        <li><MapPin/>방 이름을 누르면 방에 들어가요.</li>
        <li><Hand/>화면을 끌면 주위를 볼 수 있어요.</li>
        <li><ScanEye/>시야각을 눌러 보이는 범위를 조절하세요. 자동을 누르면 공간에 맞춰져요.</li>
        <li><Image/>실내에서 창밖 버튼을 누르면 바깥 풍경을 숨기거나 다시 볼 수 있어요.</li>
        <li><Footprints/>왼쪽 아래 동그라미를 밀면 걸어요.</li>
        <li><DoorOpen/>문을 눌러 열고 닫아요.</li>
        <li><Box/>입체 평면도를 누르면 집 전체가 보여요.</li>
      </ul>
      <p>방 크기와 가구, 창밖 풍경은 실제와 다를 수 있어요.</p>
      <details>
        <summary>도면과 자료 출처</summary>
        <p>{address} · {plan.expanded?'확장형':'비확장형'}{plan.mirrored?' · 좌우 반전':''}</p>
        <p>{plan.expanded && wall ? '동별 건축도 '+wall.page+'쪽 '+(wall.note || '') :
          plan.expanded ? plan.key+' 기준 벽선' : '비확장형 구도면 참고'}</p>
        <p>{powerSource(plan)}</p>
        <p>조명 · 타입별 조명 배치도와 <a href="https://unjeong-iparkcity.com/contents/sub04_02.php" target="_blank" rel="noreferrer">사이버 모델하우스</a> 참고</p>
        <FinishSchedule plan={plan} selection={selection}/>
        <p>건물·지도 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>.
          지형 · produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under COPERNICUS by the European Union and ESA; all rights reserved.</p>
      </details>
    </div>
  </Dialog>
}

// hidden: another tab is open. The view then stays as it is, until it is shown again.
// asleep: so many others were shown since then that only its last picture is left.
// arrival: go to this room, not above the plan or to the place of the last visit.
// decor: furniture to arrange, with its tools, from decor/DecorView.jsx.
export default function UnitViewer({hidden,asleep,mobile,home,siteLight,indoorFov,highQuality,arrival,
  expansion,furnishing,options:[selection,change],onPlan,toggledDoors,toggleDoor,decor}) {
  const id=useId()
  const [expanded,setExpanded] = expansion
  const {address,wallData,wall,plan} = usePlan(home,expanded,true,selection)
  const { rooms } = plan
  const roomNames=rooms.map(r=>r.room)
  const shortcuts=[...primary.slice(0,2),kitchenView(plan)?.name,...primary.slice(2)]
    .filter(name=>roomNames.includes(name))
  const basic=useMemo(()=>({shown:preset('basic',plan.key)}),[plan.key])
  const [layout=basic,setLayout] = furnishing
  const [status,setStatus] = useState(()=>arrival ? {inside:true,room:arrival.room} : initial)
  const {inside,room,open,sash,socket} = status
  const selectedRoom=inside && roomNames.includes(room) ? room : ''
  // Kept here, so that the toggle does not render the whole workspace again.
  const [showScenery,setShowScenery]=usePreference('forest.showScenery',true)
  const [scenery,setScenery]=useState(null)
  const [cutaway,setCutaway] = useState(true)
  const [panel,setPanel] = useState(null)
  const [more,setMore] = useState(false)
  const moreButton = useRef(null)
  function closeMore() {
    setMore(false)
    moreButton.current?.focus({preventScroll:true})
  }
  const [sockets,setSockets]=useState([])
  const [only,setOnly]=useState(false)
  const [covered,setCovered]=useState(false)
  const inspectPower=panel==='power'
  const powerButton=useRef(null), powerTarget=useRef(null)
  const locate=point=>viewer.current?.showSocket(point)
  const panelButton = useRef(null), finishButton=useRef(null), paidButton=useRef(null)
  const finishCount=Object.keys(layout.finishes??{}).length
  // Preview hidden outlets without changing the saved furniture switches.
  const visibleLayout=useMemo(()=>inspectPower?
    {...layout,shown:{...layout.shown,electrical:true},powerOnly:only}:layout,[layout,inspectPower,only])
  const {date,minutes}=siteLight.current
  const light=useMemo(()=>({date,minutes}),[date,minutes])
  const scene=decor?.scene
  const options=useMemo(()=>({cutaway,toggledDoors,inspectPower,layout:visibleLayout,showScenery,highQuality,light,decor:scene}),
    [visibleLayout,cutaway,toggledDoors,inspectPower,showScenery,highQuality,light,scene])
  // The names would cover the furniture.
  const [names,setNames] = useState(!decor)
  const [map,setMap] = useState(true)
  const [zoomLimit,setZoomLimit] = useState(null)
  const [projection,setProjection] = useState(null)
  const [lensOpen,setLensOpen] = useState(false)
  const lensButton = useRef(null)
  const [info,setInfo] = useState(false)
  const infoButton=useRef(null)
  // waking: loading, but behind the last picture.
  const [state,setState] = useState('loading')
  const [attempt,setAttempt] = useState(0)
  const [blocked,setBlocked] = useState(false)
  const viewer = useRef(null), replaced = useRef(null), host = useRef(null), labels = useRef(null), marker = useRef(null)
  const opts = useRef({plan,options,home})
  const lastView = useRef(status)
  // What the last viewer left when the view fell asleep, and of which home.
  const left = useRef(null)
  const waiting = expanded && wallData.loading
  const ready = !waiting && state==='ready'
  const showing = ready || (!waiting && state==='waking')
  const watch = useCallback(name=>viewer.current?.showRoom(name),[])
  const shown = useMemo(()=>shownForPlan(plan,visibleLayout.shown,visibleLayout.powerOnly),[plan,visibleLayout])
  function closePanel() {
    setPanel(null)
    const opener=inspectPower?powerButton:panel==='paid'?paidButton:panel==='finishes'?finishButton:panelButton
    const target = opener.current?.getClientRects().length ? opener : moreButton
    target.current?.focus({preventScroll:true})
  }

  useEffect(()=>{
    if (!lensOpen) return
    function dismiss(event) {
      if (!event.target.closest('.unit-lens,.unit-lens-toggle')) setLensOpen(false)
    }
    document.addEventListener('click',dismiss)
    document.addEventListener('focusin',dismiss)
    return ()=>{
      document.removeEventListener('click',dismiss)
      document.removeEventListener('focusin',dismiss)
    }
  },[lensOpen])

  // Several homes can be open, and they share these. Catch up on return.
  useLayoutEffect(()=>{
    if (hidden) return
    // If the home has changed meanwhile, the place in the old one is outdated.
    discard()
    // First of all the old picture, which stays until any change is ready.
    viewer.current?.refit()
    viewer.current?.setFov(indoorFov.current)
    setShowScenery(readPreference('forest.showScenery') ?? true)
    // The browser can take its graphics memory back while another tab is open.
    if (state==='error') setAttempt(n=>n+1)
  },[hidden])
  useLayoutEffect(()=>{
    if (!arrival) return
    if (viewer.current) viewer.current.showRoom(arrival.room,false)
    else {
      forget()
      lastView.current={inside:true,room:arrival.room}
    }
  },[arrival])

  useEffect(()=>{
    opts.current={plan,options,home}
    if (!hidden) viewer.current?.configure(options,plan)
  },[options,plan,home,hidden])

  function discard() {
    replaced.current?.dispose()
    replaced.current=null
  }
  useEffect(()=>discard,[])
  function forget() {
    left.current?.picture?.remove()
    left.current=null
  }
  // By now `asleep` has its new value, while `subject` is the home of the viewer.
  const close=useEffectEvent(subject=>{
    if (!asleep) replaced.current??=viewer.current
    else if (viewer.current) left.current={subject,...viewer.current.leave()}
    viewer.current=null
    decor?.link(null)
  })

  const arranging=useEffectEvent(()=>decor?.link(viewer.current?.arrange ?? null))
  // A layout effect, so that the loading sign is part of the very next picture.
  useLayoutEffect(()=>{
    if (asleep) return discard()
    if (waiting) return
    const subject=[address,expanded].join()
    if (left.current?.subject!==subject) forget()
    const last=left.current
    setState(last?.picture?'waking':'loading')
    setBlocked(false)
    setScenery(null)
    let timeout
    const ui = {
      toggleDoor,
      zoomLimit:setZoomLimit,
      sockets:setSockets,
      socketTarget() {
        const target=powerTarget.current
        return target && [target.offsetLeft,target.offsetTop]
      },
      covered:setCovered,
      scenery:setScenery,
      projection(fov,aspect,manual) {
        indoorFov.current=manual
        const halfAngle=Math.atan(Math.tan(fov*Math.PI/360)*aspect)
        setProjection({degrees:Math.round(fov),auto:manual==null,halfAngle})
      },
      status(inside,room,open,socket=null,sash=false) {
        const old=lastView.current
        if (old.inside===inside && old.room===room && old.open===open && old.sash===sash && old.socket===socket) return
        if (!inside) setLensOpen(false)
        lastView.current={inside,room,open,socket,sash}
        setStatus(lastView.current)
      },
      labels(project,zoom) {
        // Measure before moving any buttons to avoid repeated layout during rotation.
        if (!labels.current) return
        const buttons = Array.from(labels.current.children, el=>({
          el, w:el.offsetWidth, h:el.offsetHeight,
        }))
        const pins=labels.current.dataset.power==='true'
        const width=labels.current.clientWidth
        const height=labels.current.clientHeight
        const compact=!pins && labels.current.dataset.mobile==='true'
        const placed = []
        for (const {el,w,h} of buttons) {
          const [center,y]=project(+el.dataset.x,+el.dataset.z,el.dataset.y && +el.dataset.y)
          if (compact && ((zoom<1.4 && !el.hasAttribute('data-main-room')) ||
            center<w/2 || center>width-w/2 || y<h/2 || y>height-h/2)) {
            el.style.visibility='hidden'
            continue
          }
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
      ready() { setState('ready') },
      failed() { setState('error') },
    }
    const cancel=afterPaint(()=>{
      // Until now the old picture stayed up behind the loading sign.
      discard()
      try {
        viewer.current=createViewer(host.current,opts.current.plan,ui,opts.current.options,
          {...lastView.current,fov:indoorFov.current,picture:last?.picture,spot:last?.spot},opts.current.home)
        left.current=null
        arranging()
      } catch (error) {
        console.error(error)
        forget()
        ui.failed()
      }
    })
    return ()=>{
      clearTimeout(timeout)
      cancel()
      close(subject)
    }
  },[address,home.typeId,home.mirrored,expanded,wall,waiting,attempt,asleep])

  const lensToggle = inside && projection && <IconButton ref={lensButton} className="unit-lens-toggle"
    label="시야각" caption={mobile && '시야각'} icon={ScanEye}
    aria-expanded={lensOpen} aria-controls={lensOpen?id+'lens':undefined} onClick={()=>setLensOpen(!lensOpen)}/>
  const lens = inside && projection && lensOpen &&
    <div id={id+'lens'} className={mobile?'unit-bar unit-lens':'unit-lens'}>
      <label className="unit-fov">{mobile && '시야각'}
        <input type="range" min={minFov} max={maxFov} value={projection.degrees}
          aria-label="시야각" aria-valuetext={projection.degrees+'도'}
          onChange={e=>viewer.current.setFov(e.target.valueAsNumber)}/>
        <span className="measurement">{projection.degrees}°</span>
      </label>
      <button className="unit-auto" aria-label="시야각 자동 맞춤" aria-pressed={projection.auto}
        onClick={()=>viewer.current.setFov(null)}>자동</button>
    </div>
  const help = <IconButton ref={infoButton} label="집 둘러보기 도움말" text="도움말" icon={Info} onClick={()=>setInfo(true)}/>

  return <div className="unit-view" hidden={hidden} data-type={plan.key} data-inside={inside} data-panel={(!!panel || !!decor?.panel) && state!=='error'}
    onPointerDown={e=>{ if (more && !e.target.closest('.unit-options')) setMore(false) }}
    onKeyDownCapture={e=>{
      if (lensOpen && e.key==='Escape') {
        e.stopPropagation()
        setLensOpen(false)
        lensButton.current?.focus({preventScroll:true})
        return
      }
      if (more && e.key==='Escape') {
        e.stopPropagation()
        closeMore()
        return
      }
      if (panel && !info && e.key==='Escape') {
        e.stopPropagation()
        closePanel()
      }
    }}>
    <div className="unit-canvas" ref={host}/>
    <div className="unit-labels" ref={labels} data-power={inspectPower} data-mobile={mobile} aria-hidden={!showing||inside||(!names&&!inspectPower)}>
      {inspectPower ? <SocketPins {...{sockets,locate}}/> : rooms.map(r=>
        <button key={r.room} data-x={r.x} data-z={r.y} onClick={()=>watch(r.room)}
          data-main-room={/^(거실|주방|현관|침실 \d+|욕실 \d+|알파룸)$/.test(r.room) || undefined}
          title={r.room+' · 약 '+r.area.toFixed(1)+' m² · 원도 치수'}>
          {r.room}{(primary.includes(r.room)||r.room.startsWith('욕실')) &&
            <small>{r.area.toFixed(1)} m²</small>}
        </button>)}
    </div>
    <div hidden={!showing||!inside||!map}><Minimap {...{plan,marker,watch,shown,toggledDoors}} halfAngle={projection?.halfAngle ?? 0}/></div>
    {state==='error' ? <div className="unit-alternatives" role="alert">
      <p>3D 화면을 열지 못했습니다. 브라우저의 WebGL 2 지원과 그래픽 가속 설정을 확인하세요.</p>
      <button onClick={()=>setAttempt(n=>n+1)}>다시 시도</button>
      <button onClick={onPlan}>{plan.key} 도면 열기</button>
    </div> : <div className="unit-tools" inert={!ready}>
      <div className="unit-navigation">
        <div className="unit-bar unit-mode">
          <IconButton label="입체 평면도" text="평면도" icon={Box} aria-pressed={!inside} onClick={()=>viewer.current.overview()}/>
          <IconButton label="실내 탐색" text="실내" icon={Footprints} aria-pressed={inside} onClick={()=>watch(room)}/>
          {!mobile && lensToggle}
          {!mobile && lens}
        </div>
        <div className="unit-bar unit-rooms" role="group" aria-label="실내 바로가기">
          {shortcuts.map(name=>
            <button key={name} aria-pressed={name===selectedRoom} onClick={()=>watch(name)}>{name}</button>)}
          <label>
            <MapPin size={15}/><span>{selectedRoom || '공간 선택'}</span><ChevronDown size={15}/>
            <select value={selectedRoom} aria-label="공간 선택" onChange={e=>watch(e.target.value)}>
              <option value="" disabled>공간 선택</option>
              {roomNames.map(name=><option key={name}>{name}</option>)}
            </select>
          </label>
        </div>
        {mobile && help}
      </div>
      <div className={mobile ? "unit-options viewer-dock" : "unit-bar unit-options"} onBlur={e=>{
        if (more && !e.currentTarget.contains(e.relatedTarget)) setMore(false)
      }}>
        {!mobile && <BalconyChoice expanded={expanded} onChange={setExpanded}/>}
        {decor ? decor.buttons : <PaidButton plan={plan} caption={mobile && '옵션'} buttonRef={paidButton} open={panel==='paid'}
          onClick={()=>{setMore(false);setPanel(panel==='paid'?null:'paid')}}/>}
        <button className="unit-more" ref={moreButton} aria-expanded={more} aria-controls={id+'extra'}
          onClick={()=>setMore(!more)}>더보기<ChevronDown size={14}/></button>
        <div id={id+'extra'} className="unit-extra" onClick={()=>{ if (more) closeMore() }}>
          <IconButton ref={finishButton} label="마감재" caption={mobile && '마감재'} count={finishCount} icon={SwatchBook}
            tooltip={finishCount ? `마감재 · ${finishCount}개 선택` : '마감재'}
            aria-expanded={panel==='finishes'} aria-controls={panel==='finishes'?id+'panel':undefined}
            onClick={()=>setPanel(panel==='finishes'?null:'finishes')}/>
          {!decor && <><IconButton ref={panelButton} label="가구 표시" caption={mobile && '가구'} text="가구" icon={Armchair} aria-expanded={panel==='furniture'}
            aria-controls={panel==='furniture'?id+'panel':undefined} onClick={()=>setPanel(panel==='furniture'?null:'furniture')}/>
          <IconButton ref={powerButton} label="전기·통신" caption={mobile && '전기'} text="전기" tooltip="전기·통신 · 콘센트와 분전반 위치" icon={Plug}
            aria-expanded={inspectPower} aria-controls={inspectPower?id+'panel':undefined}
            onClick={()=>{setOnly(false);setPanel(inspectPower?null:'power')}}/></>}
          {inside ? <>
            <IconButton label="미니맵" caption={mobile && '미니맵'} icon={Map} aria-pressed={map} onClick={()=>setMap(!map)}/>
            <IconButton label="창밖 풍경" text="창밖" caption={mobile && '창밖'} icon={showScenery?Image:ImageOff}
              tooltip={showScenery?'창밖 풍경 숨기기':'창밖 풍경 표시'} aria-pressed={showScenery}
              onClick={()=>setShowScenery(!showScenery)}/>
            {mobile && lensToggle}
          </> : <>
            <IconButton label={cutaway?'벽 세우기':'벽 낮추기'} icon={BrickWall} caption={mobile && '벽'} aria-pressed={!cutaway}
              onClick={()=>setCutaway(!cutaway)}/>
            <IconButton label="공간 이름과 면적" caption={mobile && '이름'} text="공간 이름" icon={Tags}
              disabled={inspectPower} aria-pressed={names && !inspectPower} onClick={()=>setNames(!names)}/>
          </>}
          {!mobile && help}
        </div>
      </div>
      {mobile && lens}
      {panel==='paid' && <PaidPanel {...{plan,change}} expand={()=>setExpanded(true)} close={closePanel}
        showAppliance={(id,room)=>{closePanel();viewer.current?.showAppliance(id,room)}}/>}
      {panel==='furniture' && <FurniturePanel id={id+'panel'} {...{layout,setLayout,plan}} close={closePanel}/>}
      {inspectPower && <ElectricalPanel id={id+'panel'} {...{plan,sockets,locate,only,setOnly}} selected={socket} close={closePanel}/>}
      {inspectPower && <div className="unit-power-target" ref={powerTarget}>
        {socket && covered && !only &&
          <button className="unit-covered" onClick={()=>setOnly(true)}><Plug size={15}/>가구 뒤 전기 설비 보기</button>}
      </div>}
      {panel==='finishes' && <FinishPanel id={id+'panel'} {...{layout,setLayout,plan,watch}} currentRoom={inside?room:null} close={closePanel}/>}
      {!panel && decor?.panel}
      {!panel && decor?.hint(inside)}
      {wallData.error && expanded && <button className="unit-retry" onClick={wallData.retry}>기준 벽 사용 중 · 층별 벽 다시 불러오기</button>}
      <ZoomControls step={unitStep} onZoom={factor=>viewer.current.zoom(factor)}
        limit={inside ? (projection?.degrees<=minFov ? 'in' : projection?.degrees>=maxFov ? 'out' : null) : zoomLimit}
        resetLabel="시점 초기화" resetText="초기화" onReset={()=>viewer.current.reset()}>
        {!inside && <IconButton label="도면 방향으로 위에서 보기" text="위에서" icon={ArrowDownToLine}
          onClick={()=>viewer.current.overview(true)}/>}
      </ZoomControls>
      {inside && showScenery && room===windowSeat && scenery && <p className="unit-outlook" role="status">
        {scenery==='loading' ? '창밖 풍경을 그리는 중…' : scenery==='failed' ? <>
          창밖 풍경을 불러오지 못했습니다. <button onClick={()=>viewer.current.openWindows()}>다시 시도</button>
        </> : <>
          추정 풍경 · 실제 조망과 다를 수 있음
          {!mobile && <small>지도 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> · 지형 Copernicus DEM</small>}
        </>}
      </p>}
      {inside && <MovePad viewer={viewer}/>}
      {inside && open!=null && <button className="unit-door" onClick={()=>viewer.current.usePanel()}>
        {sash?<MoveHorizontal size={16}/>:open?<DoorClosed size={16}/>:<DoorOpen size={16}/>}
        {sash?(open?'내창 닫기':'내창 열기'):blocked?'한 걸음 물러나세요':open?'문 닫기':'문 열기'} <kbd>F</kbd>
      </button>}
    </div>}
    {!ready && state!=='error' && <ViewLoading late={showing}>{plan.key} 3D를 불러오는 중…</ViewLoading>}
    {info && <Help {...{address,plan,wall}} selection={layout.finishes} close={()=>{
      setInfo(false)
      requestAnimationFrame(()=>{
        const target = infoButton.current?.getClientRects().length ? infoButton : moreButton
        target.current?.focus({preventScroll:true})
      })
    }}/>}
  </div>
}
