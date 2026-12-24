import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { EthernetPort, Fan, Flame, Phone, Plug, Refrigerator, Toilet, Tv, WashingMachine, Zap } from 'lucide-react'
import { Socket } from './Annotations.jsx'
import { distance, format, socketSpecs, visibleSymbols } from './model.js'

const ports = [
  ['power', '전원', Plug], ['data', '랜', EthernetPort], ['tv', 'TV', Tv], ['phone', '전화', Phone],
]

const applianceIcons = { BO: Flame, B: Toilet, F: WashingMachine, D: Fan, G: Refrigerator }

function Marker({ type, kind, layers }) {
  const spec = socketSpecs[kind]
  const icons = ports.slice(1).filter(([key]) => layers[key] && spec[key]).map(([, , Icon]) => Icon)
  if (layers.appliances && applianceIcons[kind]) icons.push(applianceIcons[kind])
  if (kind === 'panel') icons.push(Zap)
  const color = type === 'panel' ? '#a34b03' : type === 'equipment' ? '#763abd' : '#006b86'
  const width = icons.length * 14 + 6
  return <>
    {icons.length ? <g transform={kind === 'multimedia' ? `translate(${width / 2 - 10} 0)` : undefined}>
      <rect x={-width / 2} y="-10" width={width} height="20" rx="6" fill={color} stroke="white" strokeWidth="1.5" />
      {icons.map((Icon, index) =>
        <Icon key={index} x={-width / 2 + 3 + index * 14} y="-7" size={14} color="white" />)}
    </g> : <Socket type={type} />}
    {spec.height && layers.heights && <g transform={kind === 'general' ? 'translate(-28 0)' :
      kind === 'G' ? 'translate(0 18)' : 'translate(0 -18)'}>
      <rect x="-16" y="-7" width="32" height="14" rx="3" fill="#43315d" />
      <text textAnchor="middle" y="3" fontSize="9" className="measurement" fill="white">H{spec.height}</text>
    </g>}
  </>
}

function SocketTip({ anchor, type, symbol, layers, mirrored }) {
  const card = useRef(null)
  const { room, location, kind } = symbol
  const spec = socketSpecs[kind]
  const viewer = anchor.closest('.plan-view')
  useLayoutEffect(() => {
    const tip = card.current
    const place = () => {
      const bounds = viewer.getBoundingClientRect()
      const marker = anchor.getBoundingClientRect()
      const x = marker.left + marker.width / 2 - bounds.left
      const above = marker.top - bounds.top - tip.offsetHeight - 10
      const below = marker.bottom - bounds.top + 10
      const clamp = (pos, max) => Math.max(8, Math.min(pos, max - 8))
      tip.style.left = clamp(x - tip.offsetWidth / 2, bounds.width - tip.offsetWidth) + 'px'
      tip.style.top = clamp(above >= 8 ? above : below, bounds.height - tip.offsetHeight) + 'px'
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(viewer)
    observer.observe(tip)
    return () => observer.disconnect()
  }, [anchor, viewer])

  return createPortal(<div className="socket-tip" id="socket-tip" role="tooltip" ref={card}>
    <div className="socket-place">{room} · {mirrored ? location.replace(/왼쪽|오른쪽/g, side=>side==='왼쪽'?'오른쪽':'왼쪽') : location}</div>
    <div className="socket-name">
      <svg width="22" height="22" viewBox="-11 -11 22 22"><Marker type={type} kind={kind} layers={{ appliances: layers.appliances }} /></svg>
      {spec.name}
      {type === 'equipment' && kind !== 'general' && <b>{kind}</b>}
    </div>
    {spec.power && <div className="socket-parts">
      {ports.map(([id, label, Icon]) => spec[id] &&
        <span key={id}><Icon size={14} />{label} {spec[id]}{id === 'power' ? '구' : '개'}</span>)}
    </div>}
    {spec.note && <div className="socket-note">{spec.note}</div>}
    {spec.height && <div className="socket-note">설치 높이 약 <span className="measurement">{format(spec.height)} mm</span></div>}
    <small>{spec.power ? '84B 구도면 EP-B1-015 범례 기준 추정' : '해당 타입 수정 콘센트 설치 예정도'}</small>
  </div>, viewer)
}

export function SocketLayer({ layers, scale, ruler, drawing, plan }) {
  const [tip, setTip] = useState(null)
  // Keep the two nearly coincident powder-room symbols individually reachable.
  const markers = useMemo(() => {
    const points = visibleSymbols(layers, plan.electrical)
    return points.map(({ symbol, type }) => {
      const nearest = Math.min(...points.filter(p => p.symbol !== symbol).map(p => distance(p.symbol, symbol)))
      return { type, symbol, size: Math.min(1.3 / scale, 20, nearest / 20) }
    })
  }, [layers, scale, plan])
  useEffect(() => {
    setTip(null)
  }, [layers, scale, ruler, drawing])

  useEffect(() => {
    if (!tip) return
    const dismiss = () => setTip(null)
    const onKey = e => { if (e.key === 'Escape') dismiss() }
    const drag = e => { if (e.buttons) dismiss() }
    document.addEventListener('pointerdown', dismiss, true)
    document.addEventListener('pointermove', drag)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', dismiss, true)
      document.removeEventListener('pointermove', drag)
      document.removeEventListener('keydown', onKey)
    }
  }, [tip])

  return <>
    {markers.map(({ type, symbol, size }) => {
      const { x, y, kind, room, location } = symbol
      const visible = tip?.symbol === symbol
      const show = event => {
        if (!drawing) setTip({ anchor: event.currentTarget, symbol, type })
      }
      const hide = () => setTip(current => current?.symbol === symbol ? null : current)
      return <g key={x + '-' + y} className="socket" tabIndex={0} role="img"
        aria-label={room + ' · ' + location + ' · ' + socketSpecs[kind].name}
        aria-describedby={visible ? 'socket-tip' : undefined}
        transform={`translate(${plan.mirrored ? plan.width - x : x} ${y}) scale(${size})`}
        onPointerEnter={event => { if (!event.buttons && event.pointerType !== 'touch') show(event) }}
        onPointerLeave={event => { if (event.pointerType !== 'touch') hide() }}
        onPointerDown={event => { if (event.pointerType === 'touch' && !ruler && event.isPrimary) show(event) }}
        onFocus={event => { if (event.currentTarget.matches(':focus-visible')) show(event) }}
        onBlur={hide}>
        <circle r="11" fill="transparent" />
        <Marker type={type} kind={kind} layers={layers} />
      </g>
    })}
    {tip && markers.some(m => m.symbol === tip.symbol) && <SocketTip {...tip} layers={layers} mirrored={plan.mirrored} />}
  </>
}
