import { hasShowroom, usesPlanProfile } from './types.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Armchair, Box, BrickWall, ChevronDown, DoorClosed, DoorOpen, Footprints, Info,
  Map, MapPin, Minus, MoveHorizontal, Plus, RotateCcw, Scan, SwatchBook, Tags,
} from 'lucide-react'
import { Dialog, IconButton } from '../Controls.jsx'
import { PaidButton, PaidPanel } from '../PaidOptions.jsx'
import { usePlan } from '../plan/usePlan.js'
import { kitchenView, roomAt } from './movement.js'
import { createViewer } from './viewer.js'
import { preset, fixtureGroup, shownForPlan } from './options.js'
import FinishSchedule, { FinishPanel } from './FinishSchedule.jsx'
import FurniturePanel from './FurniturePanel.jsx'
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

function Minimap({plan,marker,watch,shown}) {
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
      {plan.geometry.openings.filter(o=>o.kind==='screen').map(({axis,start,end,vertical},i)=>
        <path key={i} d={vertical?'M'+axis+' '+start+'V'+end:'M'+start+' '+axis+'H'+end}
          stroke="#4680a0" strokeWidth="115"/>)}
      {plan.fittings.map(({path,item,bay,option},i)=>{
        if (!path || !shown[fixtureGroup(item)]) return null
        if (bay && !(hasShowroom(plan.key) && plan.expanded && shown.appliances)) return <g key={i} fill="#b7ad99">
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
  return <Dialog title={plan.key+' 3D 세대 안내'} onClose={close}>
    <div className="unit-info">
      <h3>{address} · {plan.expanded?'확장형':'비확장형'}{plan.mirrored?' · 좌우 반전':''}</h3>
      <p>입체 평면도에서 W와 S를 누르면 시점이 위아래로, A와 D를 누르면 좌우로 이동합니다. 마우스 오른쪽 버튼이나 두 손가락으로 끌어도 이동할 수 있습니다. 드래그로 회전하고 휠이나 두 손가락으로 확대합니다. ‘도면 방향으로 위에서 보기’로 2D 도면과 대조하고, 방을 누르면 실내로 들어갑니다.</p>
      <p>실내에서 화면을 끌어 시선을 돌리고, WASD나 왼쪽 아래 이동 패드로 걸어보세요. 문 가까이에서 E를 누르면 방문을 여닫습니다. Esc로 입체 평면도로 돌아갑니다.</p>
      {!!Object.keys(plan.selection).length && <p>‘옵션’에서 고른 항목은 도면과 공유합니다. 현관중문과 유리 미닫이문은 가까이에서 E로 여닫을 수 있습니다. 기본 배치로 돌아가려면 ‘옵션’에서 ‘선택 초기화’를 누르세요.</p>}
      <h3>도면과 마감 기준</h3>
      {kitchenView(plan) && <p>주방특화는 옵션 카탈로그 28~29쪽과
        <a href="https://unjeong-iparkcity.com/contents/sub04_02.php" target="_blank" rel="noreferrer"> 사이버 모델하우스(74·84A·113)</a>를 참고했습니다.
        그 외 타입의 장식장 구성과 각 타입의 선반 높이, 문 분할, 조명은 예시입니다. 연출 소품은 ‘가구·옵션’에서 끌 수 있습니다.</p>}
      <p>3D 평면과 공간별 면적은 건축도의 치수를 기준으로 합니다. 벽체와 마감 두께에 따라 실제 실내 치수가 달라질 수 있습니다.</p>
      <FinishSchedule plan={plan} selection={selection}/>
      <p>‘마감재’에서 기본형과 유상 품목을 비교하세요. ‘가구·옵션’의 ‘기본시공’은 가구와 마감을 함께 초기화합니다. ‘도면 기준’과 ‘모두 끄기’에서는 선택한 마감이 유지됩니다.</p>
      <p>월패드, 스위치, 주방 TV와 전동건조대 등 설비 위치는 공간에 맞춰 추정했습니다.</p>
      <p>{plan.expanded && wall ? '동별 건축도 '+wall.page+'쪽에서 일치하는 벽 두께를 반영했습니다. '+wall.note :
        plan.expanded ? plan.key+' 기준 벽선을 사용합니다.' : '비확장형은 구도면을 기준으로 재구성했습니다.'}</p>
      {!usesPlanProfile(plan.key) && <p>{plan.expanded
        ? '싱크대 앞 창은 폭 1,200 × 높이 1,250 mm입니다. 기준층 구조도와 바닥 마감선을 적용해 창 하단은 바닥에서 1,110 mm, 상단은 2,360 mm로 표시합니다.'
        : '주방 발코니 출입창은 도면상 폭 1,200 × 높이 2,500 mm입니다. 화면에서는 천장고 2,400 mm에 맞춰 표시합니다.'}</p>}
      {plan.key==='84B' && <>
        <p>84B 구도면 A1-1207과 A1-1208을 참고했습니다. 확장형은 거실 두 면의 창과 주방 측창, 다용도실을 표시합니다. 비확장형은 알파룸과 발코니 3곳을 둘러볼 수 있습니다.</p>
      </>}
      {!hasShowroom(plan.key) ? <>
        <h3>가구·옵션</h3>
        <p>‘도면 기준’은 {plan.typeId} {plan.expanded?'확장형':'비확장형'} 평면의 수납 가구, 주방과 욕실 설비를 표시합니다. 벽을 세우거나 실내로 들어가면 상부장과 거울장도 보입니다.</p>
        <p>품목별로 표시하거나 ‘모두 끄기’로 구조만 볼 수 있습니다. 이동 가구와 별도 가전은 제외했습니다. 천장고 2.4m와 가구 치수는 예시이며 실제 계약 품목과 다를 수 있습니다.</p>
        {!plan.expanded && plan.key==='197' && <p>197-P 비확장형은 192-P 구도면과 분양 평면도의 침실 4 옆 점선을 참고해 추정했습니다.</p>}
      </> : <>
      <p>냉장고장은 ‘도면 설비’에서 표시합니다. 확장형의 냉장고와 김치냉장고는 ‘특화·소품’에서 별도로 켤 수 있습니다. 천장고 2.4m와 조명 위치, 가구 치수는 예시입니다.</p>
      <h3>가구·옵션</h3>
      <p>‘도면 기준’에서는 팬트리와 드레스룸에 개방형 선반을 표시합니다. 침실 2 붙박이장은 ‘기본시공’에서 표시합니다. 세탁기는 ‘특화·소품’에서 켤 수 있습니다. 벽을 올리면 주방 상부장과 욕실 거울장도 보입니다.</p>
      <p>‘모델하우스’는 <a href="https://unjeong-ipark.kr/contents/sub04_03" target="_blank" rel="noreferrer">84A 인테리어 사진</a>을 참고한 전시 가구와 특화 연출을 더합니다. 표시 구분은 실제 계약 품목과 다를 수 있습니다.</p>
      <p>이동 가구는 슬라이더로 크기를 조절합니다. 표시된 치수는 본체의 폭과 깊이이며 의자나 소품은 함께 조절됩니다. ‘모두 끄기’는 설비까지 숨깁니다. 창 밖 조망은 재현하지 않았습니다.</p>
      </>}
    </div>
  </Dialog>
}

export default function UnitViewer({home,expansion,furnishing,options:[selection,change],onPlan}) {
  const [expanded,setExpanded] = expansion
  const {address,wallData,wall,plan} = usePlan(home,expanded,true,selection)
  const { rooms } = plan
  const feature=kitchenView(plan)?.name
  const shortcuts=feature ? ['거실','주방',feature,...primary.slice(2)] : primary
  const basic=useMemo(()=>({shown:preset('basic',plan.key),sizes:{}}),[plan.key])
  const [layout=basic,setLayout] = furnishing
  const [status,setStatus] = useState(initial)
  const {inside,room,door} = status
  const [cutaway,setCutaway] = useState(true)
  const [panel,setPanel] = useState(null)
  const panelButton = useRef(null), finishButton=useRef(null), paidButton=useRef(null)
  const finishCount=Object.keys(layout.finishes??{}).length
  const options=useMemo(()=>({layout,cutaway}),[layout,cutaway])
  const [names,setNames] = useState(true)
  const [map,setMap] = useState(true)
  const [info,setInfo] = useState(false)
  const infoButton=useRef(null)
  const [state,setState] = useState('loading')
  const [attempt,setAttempt] = useState(0)
  const [blocked,setBlocked] = useState(false)
  const viewer = useRef(null), host = useRef(null), labels = useRef(null), marker = useRef(null)
  const opts = useRef({plan,options})
  const lastView = useRef(initial)
  const waiting = expanded && wallData.loading
  const ready = !waiting && state==='ready'
  const watch = name=>viewer.current?.showRoom(name)
  function closePanel() {
    setPanel(null)
    const opener=panel==='paid'?paidButton:panel==='finishes'?finishButton:panelButton
    opener.current?.focus({preventScroll:true})
  }

  useEffect(()=>{
    opts.current={plan,options}
    viewer.current?.configure(options,plan)
  },[options,plan])

  useEffect(()=>{
    if (waiting) return
    setState('loading')
    setBlocked(false)
    let timeout
    const ui = {
      status(inside,room,door) {
        const old=lastView.current
        if (old.inside===inside && old.room===room && old.door===door) return
        lastView.current={inside,room,door}
        setStatus(lastView.current)
      },
      labels(project) {
        // Measure before moving any buttons to avoid repeated layout during rotation.
        if (!labels.current) return
        const buttons = Array.from(labels.current.children, el=>({
          el, w:el.offsetWidth, h:el.offsetHeight,
        }))
        const placed = []
        for (const {el,w,h} of buttons) {
          const [center,y]=project(+el.dataset.x,+el.dataset.z)
          let x,z
          for (x of [center,center+8,center-8]) {
            const nearby = placed.filter(b=>Math.abs(x-b.x)<(w+b.w)/2+2)
            const edges = nearby.flatMap(b=>{
              const gap = (h+b.h)/2+2
              return [b.z-gap,b.z+gap]
            })
            z = [y,...edges].sort((a,b)=>Math.abs(a-y)-Math.abs(b-y))
              .find(top=>Math.abs(top-y)<=21 && nearby.every(b=>Math.abs(top-b.z)>=(h+b.h)/2+1))
            if (z!==undefined) break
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
        viewer.current=createViewer(host.current,opts.current.plan,ui,opts.current.options,lastView.current)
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
  },[home.typeId,home.mirrored,expanded,wall,waiting,attempt])

  return <div className="unit-view" data-type={plan.key} data-inside={inside} data-panel={!!panel && ready}
    onKeyDownCapture={e=>{
      if (panel && !info && e.key==='Escape') {
        e.stopPropagation()
        closePanel()
      }
    }}>
    <div className="unit-canvas" ref={host}/>
    <div className="unit-labels" ref={labels} aria-hidden={!ready||inside||!names}>
      {rooms.map(r=>
        <button key={r.room} data-x={r.x} data-z={r.y} onClick={()=>watch(r.room)}
          title={r.room+' · 약 '+r.area.toFixed(1)+' m² · 원도 치수'}>
          {r.room}{(primary.includes(r.room)||r.room.startsWith('욕실')) &&
            <small>{r.area.toFixed(1)} m²</small>}
        </button>)}
    </div>
    <div hidden={!ready||!inside||!map}><Minimap {...{plan,marker,watch}} shown={shownForPlan(plan,layout.shown)}/></div>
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
        {inside ? <IconButton label="미니맵" icon={Map} aria-pressed={map} onClick={()=>setMap(!map)}/> : <>
          <IconButton label={cutaway?'벽 세우기':'벽 낮추기'} icon={BrickWall}
            onClick={()=>setCutaway(!cutaway)}/>
          <IconButton label="공간 이름과 면적" icon={Tags} aria-pressed={names} onClick={()=>setNames(!names)}/>
        </>}
        <IconButton ref={infoButton} label="3D 조작법과 도면 기준" icon={Info} onClick={()=>setInfo(true)}/>
      </div>
      {panel==='paid' && <PaidPanel {...{plan,change}} expand={()=>setExpanded(true)} close={closePanel}/>}
      {panel==='furniture' && <FurniturePanel {...{layout,setLayout,plan}} close={closePanel}/>}
      {panel==='finishes' && <FinishPanel {...{layout,setLayout,plan,watch}} currentRoom={inside?room:null} close={closePanel}/>}
      {wallData.error && expanded && <button className="unit-retry" onClick={wallData.retry}>기준 벽 사용 중 · 층별 벽 다시 불러오기</button>}
      <div className="unit-bar unit-zoom">
        {!inside && <IconButton label="도면 방향으로 위에서 보기" icon={Scan} onClick={()=>viewer.current.overview(true)}/>}
        <IconButton label="확대" icon={Plus} onClick={()=>viewer.current.zoom(1.2)}/>
        <IconButton label="축소" icon={Minus} onClick={()=>viewer.current.zoom(1/1.2)}/>
        <IconButton label="시점 초기화" icon={RotateCcw} onClick={()=>viewer.current.reset()}/>
      </div>
      {inside && <MovePad viewer={viewer}/>}
      {inside && door!=null && <button className="unit-door" onClick={()=>viewer.current.useDoor()}>
        {door?<DoorClosed size={16}/>:<DoorOpen size={16}/>}
        {blocked?'한 걸음 물러나세요':door?'문 닫기':'문 열기'} <kbd>E</kbd>
      </button>}
      <div className="unit-bar unit-rooms" role="group" aria-label="실내 바로가기">
        {shortcuts.filter(name=>name===feature || plan.rooms.some(r=>r.room===name)).map(name=>
          <button key={name} aria-pressed={inside&&name===room} onClick={()=>watch(name)}>{name}</button>)}
        <label>
          <MapPin size={15}/>{inside && !shortcuts.includes(room) ? room : '공간 선택'}<ChevronDown size={15}/>
          <select value="" aria-label="공간 선택" onChange={e=>watch(e.target.value)}>
            <option value="" disabled>공간 선택</option>
            {feature==='주방 장식장' && <option>{feature}</option>}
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
