import { memo, useId } from 'react'
import { Basement, ParkingOverlay, stallColors } from './Basement.jsx'
import { boundary, Ground, groundFacilities } from './Ground.jsx'
import { b1RampLabelShift, buildingLabel, categories, labels, placesAt } from './site.js'
import { AmenityMarks, AnalysisDrawing, OutlookDrawing, outlookColors, SunShade, Walks } from './SiteOverlays.jsx'
import towers from './cad/towers.json'
const orange = '#c64712'
const ink = '#163a4d'
export const mapBackground = { G: '#f5f6f1', B1: '#eff3f5', B2: '#eff3f5' }
export const storageColor = '#ce2363'
const shift = (x,y) => 'translate('+x+' '+y+')'
const towerPaths = Object.entries(towers).map(([id,tower]) => <path key={id} d={tower.outline}/>)

const Base = memo(function Base({ floor, detail, cad, appendix, showPlaces }) {
  const above = floor === 'G'
  const clip = useId()
  const buildingsClip = useId()
  return <g pointerEvents="none">
    {above ? <>
      <defs>
        <clipPath id={clip}><path d={boundary}/></clipPath>
        <clipPath id={buildingsClip}>
          {towerPaths}
          {/* CAD coordinates are in hundredths of a point. */}
          {groundFacilities.map(({d}) => <path key={d} d={d} transform="scale(100)"/>)}
        </clipPath>
      </defs>
      <Ground {...{clip,appendix,showPlaces}}/>
      <path d={cad.wide} transform="scale(.01)" fill={stallColors.wide} stroke="#8296a8" strokeWidth="24"/>
    </> : <Basement floor={floor} cad={cad}/>}
    <path d={boundary} stroke={above?'#457963':'#728694'} strokeWidth="1" fill="none"/>
    <g transform="scale(.01)" fill={above?'#f7fcfe':'#d0e1ed'} stroke={above?'#244859':'#657f94'} strokeWidth={above?90:58} strokeLinejoin="round">
      {towerPaths}
    </g>
    <g transform="scale(.01)" fill="none" stroke="#385061" strokeLinejoin="round"
      clipPath={above ? 'url(#'+buildingsClip+')' : undefined}>
      <path d={cad.stairs} strokeWidth="18" opacity=".65"/>
      <path d={cad.walls} strokeWidth={detail ? 20 : 25} opacity={above ? .64 : .81}/>
    </g>
    {!detail && <g transform={above ? 'translate(118 277) rotate(-32)' : 'translate(883 293) rotate(-32)'} fill={ink}>
      <circle r="16" stroke={ink} strokeWidth=".8" fill="none"/>
      <path d="M0 -18L6 10L0 6L-6 10Z" stroke={ink} strokeWidth=".8"/>
      <path d="M0 -17L5 9L0 5Z" fill="white"/>
      <text textAnchor="middle" y="-22" fontSize="10" fontWeight="800">N</text>
    </g>}
    {!above && <g fill="#526879" textAnchor="middle" fontWeight="650">
      <rect x={floor==='B1'?394:430} y={floor==='B1'?313:327} width={floor==='B1'?142:102} height={floor==='B1'?94:80}
        fill="none" stroke="#00746f" strokeWidth={detail ? .25 : 1.1} strokeDasharray={detail?'1 .8':'4 2'}/>
      {detail && (floor==='B1'
        ? <text x="509" y="396" fontSize="2.2">B2 실내체육관 상부</text>
        : <text x="444" y="370" fontSize="2.1">수영장·사우나 기계실</text>)}
    </g>}
  </g>
})

function hit(onChoose, label, selected) {
  if (!onChoose) return {}
  return {
    className: 'site-target', role: 'button', tabIndex: 0, 'aria-label': label,
    'aria-pressed': selected, onClick: onChoose,
    onKeyDown: event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        onChoose()
      }
    },
  }
}

function Place({ place, selected, scale, onPlace }) {
  const { name, label, x, y, detail, category, offset = [0,0] } = place
  const color = selected ? orange : categories[category][1]
  const solid = selected || category==='gate' || (!detail && ['club','ramp'].includes(category))
  const compact = category==='ramp' && place.floor==='B1'
  const fontSize = (detail ? 2.23 : compact ? 7.5 : category==='ramp' ? 8.4 : 9.25) * scale
  const width = Array.from(label).reduce((sum,c) => sum + (c===' ' ? .28 : c.charCodeAt(0)<128 ? .62 : .91),0)
  const w = (width + (compact ? .44 : solid ? 1.12 : .83)) * fontSize
  const h = fontSize * 1.66
  return <g transform={shift(x,y)} {...hit(onPlace && (() => onPlace(place)), name, selected)}>
    <title>{name+' · '+place.note}</title>
    {place.offset && <>
      <path d={'M0 0L'+offset.join(' ')} stroke={color} strokeWidth={detail ? .25 : .9}/>
      <circle r={detail ? .45 : 2} fill={color} stroke="white" strokeWidth={detail ? .1 : .65}/>
    </>}
    <g transform={compact ? shift(b1RampLabelShift[label] ?? 0, 0) : shift(...offset)}>
      <rect className="site-badge" x={-w/2} y={-h/2} rx={h*.29} width={w} height={h}
        fill={solid?color:'#ffffff'} fillOpacity={solid?1:.94} stroke={solid?'white':color}
        strokeOpacity={solid?1:.44} strokeWidth={fontSize*.09}/>
      <text fill={solid?'white':color} y={fontSize*.34} textAnchor="middle" fontSize={fontSize}
        fontWeight="750" letterSpacing={-fontSize*.03}>{label}</text>
    </g>
  </g>
}

export function PlanMap({ floor, cad, detail, building, place, appendix=false, showPlaces=!appendix, showBuildings=true,
  showStorage, showEV, showAccessible, showWalk, showPlant=true,
  zoom = 1, onSelect, onPlace, analysis, ...layers }) {
  const scale = Math.max(.48,Math.min(floor==='G' ? 1.14 : 1,1/Math.sqrt(zoom)))
  const view=analysis?.mode==='view' ? analysis : null
  const all = placesAt(floor,detail)
  const places = all.filter(p=>!p.layer && (p.category==='plant'?showPlant:showPlaces) &&
    !coversAnalysis(p,view,scale))
  const items = all.filter(p=>p.layer && layers[p.layer])
  return <g fontFamily="Pretendard Variable, Malgun Gothic, sans-serif">
    <Base {...{floor,detail,cad,appendix,showPlaces}}/>
    {floor==='G' && showWalk && <Walks/>}
    <g pointerEvents="none"><SunShade analysis={analysis}/></g>
    {view && <OutlookDrawing {...{view,zoom}}/>}
    {analysis?.mode==='parking' && <AnalysisDrawing {...{analysis,zoom}}/>}
    {!detail && showBuildings && Object.keys(labels).map(id => {
      const [x,y] = buildingLabel(floor,id)
      const selected = !place && building?.id === id
      const target=view?.hit?.id===id ? view.hit : view?.sides.find(t=>t.id===id)
      const role=target && (target===view.hit?'front':'side')
      const color=selected?orange:outlookColors[role] ?? ink
      const caption=selected && view ? view.storey*100+view.row.line+'호' : target && target.distance.toFixed(1)+'m'
      return <g key={id} data-outlook={role} {...hit(onSelect && (()=>onSelect(id)), id+'동', selected)}>
        <title>{id}동</title>
        <path transform="scale(.01)" d={towers[id].outline} className="site-outline"
          stroke={selected?orange:'none'} fill={selected?'#ff9250':'transparent'} strokeLinejoin="round"
          strokeWidth="170" fillOpacity=".53"/>
        <g transform={shift(x,y)+' scale('+scale+')'}>
          <rect className="site-badge" x={caption?-19:-14.75} y={caption?-14:-8.25}
            width={caption?38:29.5} height={caption?28:16.5} rx="4.7"
            stroke="white" strokeWidth="1" fill={color}/>
          <text y={caption?-1.8:3.95} textAnchor="middle" fontWeight="800" fontSize="11.1" fill="white">{id}</text>
          {caption && <text y="9" textAnchor="middle" fontWeight="650" fontSize="8.5" fill="white">{caption}</text>}
        </g>
      </g>
    })}
    <ParkingOverlay cad={cad} showEV={!detail && showEV} showAccessible={showAccessible}
      showSymbols={detail || zoom>=2.5}/>
    {analysis?.mode==='parking' && analysis.origins && <g pointerEvents="none">
      {analysis.origins.map(([x,y],i)=><circle key={i} cx={x} cy={y} r={scale*3.6}
        fill={orange} stroke="white" strokeWidth={scale*.9}/>)}
      {showEV && analysis.closest && <circle cx={analysis.closest.point[0]} cy={analysis.closest.point[1]} r="4"
        stroke={orange} strokeWidth={scale*1.4} fill="none"/>}
    </g>}
    {showStorage && !detail && floor==='B2' && cad.storage &&
      <path className="site-storage-cells" d={cad.storage} transform="scale(.01)"
        fill={storageColor} stroke={zoom > 1.8 ? '#fff4f8' : '#a5144f'} strokeWidth="10" pointerEvents="none">
        <title>세대창고 예정 위치</title>
      </path>}
    {places.map(item =>
      <Place key={item.id} place={item} scale={scale} selected={place?.id === item.id} onPlace={onPlace}/>)}
    <AmenityMarks {...{items,places,place,floor,detail,zoom,scale,showBuildings,hit,onPlace}}/>
    {analysis?.mode!=='parking' && <AnalysisDrawing {...{analysis,zoom}}/>}
  </g>
}

// Keep floating labels clear of the measurement line and its endpoint badges.
function coversAnalysis(place,analysis,scale) {
  const path=analysis?.path
  if (!path) return false
  const [dx,dy]=place.offset ?? [0,0]
  const x=place.x+dx, y=place.y+dy
  const width=scale*(place.label.length+1)*4.8
  for (const target of [analysis,analysis.hit,...analysis.sides]) {
    if (!target) continue
    const [a,b]=buildingLabel('G',target.id)
    if (Math.abs(a-x)<width+19*scale && Math.abs(b-y)<24*scale) return true
  }
  return path.some(([a,b],i)=>{
    if (Math.abs(a-x)<width+12*scale && Math.abs(b-y)<32*scale) return true
    if (i===0) return false
    const [u,v]=path[i-1]
    const t=Math.min(1,Math.max(0,((x-u)*(a-u)+(y-v)*(b-v))/((a-u)**2+(b-v)**2||1)))
    return Math.abs(u+t*(a-u)-x)<width && Math.abs(v+t*(b-v)-y)<10*scale
  })
}
