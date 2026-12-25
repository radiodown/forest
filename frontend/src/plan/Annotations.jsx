import { memo } from 'react'
import { distance, format } from './model.js'
import { isTray } from './ceilingLayout.js'

export const RoomNames = memo(function RoomNames({ plan, rooms, scale, labels, roomAreas, roomSizes, ceiling, mobile }) {
  const trays = ceiling ? plan.installation.ceiling.filter(isTray) : []
  const lastLight = ceiling && plan.installation.ceiling.findLast(c => c.kind === 'surface')
  return <g className="room-names" textAnchor="middle" dominantBaseline="central">
    {rooms.map(({ room, label, x: cx, y: cy, font, width, height, area, pyeong, path }) => {
      // Keep the name clear of the row of dining lights, including the
      // lengthwise rows in 192-P and 197-P.
      const tray = trays.find(t => t.room === room)
      const x = tray?.x ?? cx
      const y = tray && room === '주방' && lastLight
        ? (lastLight.z + tray.z + tray.d / 2) / 2 : tray?.z ?? cy
      const small = width < 2200 || height < 1400
      // Show more names as the plan is enlarged, without shrinking text into the walls.
      const name = mobile && room === '주방' && width * scale < 72 ? room : label
      const pixels = name.length === 2 && width * scale < 24 ? 11 : 12
      const size = mobile ? Math.max(font, pixels / scale) : Math.min(font * 1.42, Math.max(font, 11 / scale))
      const showName = labels && (!mobile || (height > size * 1.3 && width > size * (name.replace(/\s/g,'').length - .2)))
      // Allow for both Korean units and the fixed-width digits in the area line.
      const detail = mobile ? Math.max(160, 11 / scale)
        : Math.min(small ? 183 : 248, width / (roomAreas ? 9.5 : 7), Math.max(160, 10 / scale))
      const lines = []
      if (roomAreas && (!mobile || width > detail * 4.5)) {
        const metres = area.toFixed(2) + '㎡'
        lines.push(mobile && width < detail * 10 ? metres : [metres, pyeong.toFixed(2) + '평'].join(small ? '·' : ' · '))
      }
      if (roomSizes && (!mobile || width > detail * 7)) lines.push(width + ' × ' + height)
      const step = detail * 1.25
      if (mobile) {
        const available = height - (showName ? size * 1.3 : 0)
        lines.splice(Math.max(0, Math.floor(available / step)))
      }
      const top = y - lines.length * step / 2
      return <g key={room} data-room={room} className="room-detail" transform={plan.mirrored ? `translate(${plan.width - 2*x} 0)` : undefined}>
        {!!lines.length && <path d={path} fillRule="evenodd" transform={plan.mirrored ? `translate(${2*x} 0) scale(-1 1)` : undefined}>
          <title>{room} · 약 {lines.join(' · ')}{roomSizes && ' mm'}</title>
        </path>}
        {showName && <text x={x} y={top} fontSize={size}>{name}</text>}
        {lines.map((line, index) =>
          <text key={line} className="measurement" x={x} y={top + (showName ? (size + step) / 2 : step / 2) + index * step}
            fontSize={detail} fill="#075878">{line}</text>)}
      </g>
    })}
  </g>
})

export function ShaftLayer({ plan }) {
  const runs = plan.spec ? [] : [
    ['PS', '배관 공간', 1110, 125, 2440, 1370],
    ['TPS/EPS', '통신·전기 배선 공간', 1110, 1495, 510, 1640],
    ['ST', '원도 ST 표기', 1110, 3135, 510, 1765],
  ]
  return <g aria-label="배관·설비 공간" textAnchor="middle" dominantBaseline="central">
    {runs.map(([name, note, x, y, w, h]) => <g key={note}>
      <title>{note}{!name && ' · 용도 미확인'}</title>
      <rect x={x} y={y} width={w} height={h} fill={name ? '#c4e7ee' : '#00a8b0'}
        fillOpacity={name ? 1 : .25} stroke="#117887" strokeWidth="30" />
      <text transform={`translate(${x + w / 2} ${y + h / 2}) rotate(${w < h ? -90 : 0}) scale(${plan.mirrored?-1:1} 1)`}
        fontSize={name === 'TPS/EPS' ? 255 : 310} fontWeight="700" fill="#155266">{name}</text>
    </g>)}
    <path d={plan.shaftPath} fill="#00a8b0" fillOpacity=".25" stroke="#117887" strokeWidth="24" fillRule="evenodd">
      <title>설비 공간 추정 · 용도 미확인</title>
    </path>
  </g>
}

function DimensionLine({ values, edge, scale, mobile, compactOffset }) {
  const total = values.at(-1)
  const font = mobile ? Math.max(235, 11 / scale) : Math.min(365, Math.max(235, 12 / scale))
  if (compactOffset) {
    const tick = 4 / scale
    return <g transform={`translate(0 ${edge+compactOffset})`}>
      <path d={`M0 0H${total}M0 ${-tick}V${tick}M${total} ${-tick}V${tick}`}
        stroke="currentColor" strokeWidth={1/scale} />
      <text x={total/2} textAnchor="middle" dominantBaseline="central" fontSize={font}
        stroke="var(--editor)" strokeWidth={5/scale} paintOrder="stroke" fill="currentColor">{format(total)}</text>
    </g>
  }
  return <g transform={`translate(0 ${edge+650})`}>
    <g fill="none" stroke="currentColor" strokeWidth={Math.max(12, 0.85 / scale)}>
      <path d={`M-100 0H${total + 100}M-100 570H${total + 100}`} />
      {values.map(n => <path key={n} d={`M${n} -390V${n && n !== total ? 100 : 670}M${n - 75} 75l150 -150`} />)}
      <path d={`M-75 645l150 -150M${total - 75} 645l150 -150`} />
    </g>
    <g fontSize={font} textAnchor="middle" fill="currentColor">
      {values.slice(1).map((n, i) => {
        const label = format(n - values[i])
        if (mobile && n - values[i] < (label.length * .62 + .4) * font) return null
        return <text key={n} x={(values[i] + n) / 2} y="-90">{label}</text>
      })}
      <text x={total / 2} y="475">{format(total)}</text>
    </g>
  </g>
}

export function Dimensions({ plan: { width, height, xAxes, yAxes }, ...layout }) {
  return <g className="plan-dimensions measurement">
    <DimensionLine values={xAxes} edge={height} {...layout} />
    <g transform={`translate(${width} ${height}) rotate(-90)`}>
      <DimensionLine values={yAxes.map(n => height - n).reverse()} edge={0} {...layout} />
    </g>
  </g>
}

export const colors = { revised: '#ea4553', outlets: '#286bd1', equipment: '#9055cd' }
export function Socket({ type }) {
  return <g fill={colors[type]} stroke="white" strokeWidth="1.5">
    {type === 'outlets' ? <rect x="-9" y="-8" width="18" height="16" rx="4" /> : <circle r="9" />}
    {type === 'equipment' ? <path d="M0 -5V5M-5 0H5" strokeWidth="2" /> :
      <g fill="white" stroke="none"><circle cx="-3" r="1.8" /><circle cx="3" r="1.8" /></g>}
  </g>
}

function Endpoint({ point, part, selected, scale }) {
  return <g data-endpoint={part} transform={`translate(${point.x} ${point.y}) scale(${1 / scale})`}>
    <circle r={selected ? 6 : 4.5} strokeWidth="2" />
    <circle r="11" stroke="none" fill="transparent" />
  </g>
}

export function Measurement({ start, end, scale, index, selected }) {
  const label = end && format(distance(start, end)) + ' mm'
  const color = selected ? '#cf520e' : '#0766ce'
  return <g data-measurement={index} data-selected={selected} stroke={color}
    strokeWidth={(selected ? 3 : 2) / scale} fill="white" pointerEvents={index == null ? 'none' : undefined}>
    {end && <>
      <line x1={start.x} y1={start.y} x2={end.x} y2={end.y}
        stroke="transparent" strokeWidth={18 / scale} />
      <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} />
      <g transform={`translate(${(start.x + end.x) / 2} ${(start.y + end.y) / 2}) scale(${1 / scale})`}>
        <rect x="-45" y="-34" width="90" height="25" rx="5" fill={color} stroke="white" strokeWidth="1" />
        <text className="measurement" textAnchor="middle" y="-17" fontSize="13" stroke="none">{label}</text>
      </g>
      <Endpoint point={end} part="end" selected={selected} scale={scale} />
    </>}
    <Endpoint point={start} part="start" selected={selected} scale={scale} />
  </g>
}
