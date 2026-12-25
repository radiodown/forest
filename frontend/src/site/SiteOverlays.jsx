import { memo, useId } from 'react'
import { markerIcons } from './SiteLayers.jsx'
import { symbols } from './amenities.js'
import { buildingLabel, labels } from './site.js'
import { metres, shadowPath, walksPath } from './siteMetrics.js'
import towers from './cad/towers.json' with {type:'json'}

const dot = '#c34812'
const blue = '#1556a5'
const teal = '#026d60'
const at = (x,y) => 'translate('+x+' '+y+')'

export const Walks = memo(function Walks() {
  return <g pointerEvents="none" fill="none" strokeLinejoin="round" strokeLinecap="round">
    <path d={walksPath} stroke="white" strokeWidth="3.1"/>
    <path d={walksPath} stroke={teal} strokeWidth="1.45" opacity=".76"/>
  </g>
})

export function SunShade({analysis}) {
  const mask = useId()
  if (analysis?.mode!=='sun') return null
  return analysis.night
    ? <rect data-sky="night" x="-2000" y="-2000" width="5000" height="5000" fill="#102542" opacity=".58"/>
    : <>
      <defs><clipPath id={mask}>
        <path d={'M-100000 -100000H200000V200000H-100000Z'+Object.values(towers).map(t=>t.outline).join('')}
          clipRule="evenodd" transform="scale(.01)"/>
      </clipPath></defs>
      <path data-sky="day" d={shadowPath(analysis.sun)} clipPath={'url(#'+mask+')'} fill="#243755" opacity=".39"/>
    </>
}

// Preserve the CAD anchor and move only the badge when two targets collide.
function markerPositions(items,r,blocks) {
  const taken=[]
  return items.map(item=>{
    let best=0, pos=[item.x,item.y]
    for (let i=0;i<33;i++) {
      const angle=(i%8)*Math.PI/4
      const distance=Math.ceil(i/8)*r*1.38
      const x=item.x+distance*Math.cos(angle),y=item.y+distance*Math.sin(angle)
      const clear=!blocks.some(([a,b,w,h])=>Math.abs(x-a)<w+r && Math.abs(y-b)<h+r)
      const spaced=!taken.some(([a,b])=>(x-a)**2+(y-b)**2<4.6*r*r)
      const score=(clear?1:0)+(spaced?2:0)
      if (score>best) {pos=[x,y];best=score}
      if (score===3) break
    }
    taken.push(pos)
    return {item,pos}
  })
}

export function AmenityMarks({items,floor,onPlace,hit,place,zoom,scale:s,showBuildings,places,detail}) {
  const prefix=useId()
  if (!items.length) return null
  const t=detail ? .205 : 1
  const r=5.9*t/Math.max(1,zoom**.72)
  const blocks=places.map(p=>{
    const [dx,dy]=p.offset ?? [0,0]
    return [p.x+dx,p.y+dy,(p.label.length+1)*4.4*s*t,8*s*t]
  })
  if (showBuildings && !detail) {
    for (const id of Object.keys(labels)) blocks.push([...buildingLabel(floor,id),15*s,8.5*s])
  }
  const marks=markerPositions(items,r,blocks)
  marks.sort((a,b)=>Number(a.item.id===place?.id)-Number(b.item.id===place?.id))
  return <g className="site-markers">
    <defs>{Array.from(new Set(items.map(p=>p.category))).map(category=>{
      const Icon=markerIcons[category]
      return <g id={prefix+category} key={category}>
        <Icon x={-8} y={-8} size={16} color="white" strokeWidth={2.25}/>
      </g>
    })}</defs>
    {marks.map(({item:p,pos:[x,y]})=>{
      const selected=place?.id===p.id
      const color=selected?dot:symbols[p.category][1]
      const radius=r*(selected?1.3:1)
      return <g key={p.id} data-site-marker={p.category} data-estimated={p.estimated || undefined}
        {...hit(onPlace && (()=>onPlace(p)),p.name,selected)}>
        <title>{p.name+' · '+p.note}</title>
        {p.rect && <rect x={p.rect[0]} y={p.rect[1]} width={p.rect[2]-p.rect[0]} height={p.rect[3]-p.rect[1]}
          stroke={color} strokeWidth=".32" fill={color} fillOpacity=".35" pointerEvents="none"/>}
        {(x!==p.x || y!==p.y) && <g pointerEvents="none">
          <path d={'M'+p.x+' '+p.y+'L'+x+' '+y} stroke={color} strokeWidth={r*.18}/>
          <circle cx={p.x} cy={p.y} r={r*.34} fill={color} stroke="white" strokeWidth={r*.11}/>
        </g>}
        <g transform={at(x,y)+' scale('+radius/12+')'}>
          {selected && <circle r="17" fill="white" stroke={dot} strokeWidth="2.2"/>}
          <circle className="site-badge" r="12" fill={color} stroke="white" strokeWidth="1.7"/>
          {p.estimated && <circle r="13" stroke={color} strokeWidth="2" strokeDasharray="4 3" fill="none"/>}
          <use href={'#'+prefix+p.category} pointerEvents="none"/>
          {p.category==='outlet' && <path d="M5 -5h4v4" fill="none" stroke="white" strokeWidth="1.6"/>}
        </g>
      </g>
    })}
  </g>
}

function Pin({point:[x,y],color,r,label}) {
  const w=(label?.length??0)*7.1+11
  const dy=-21
  return <g transform={at(x,y)+' scale('+r+')'}>
    <circle r="5" stroke="white" strokeWidth="1.5" fill={color}/>
    <circle r="1.6" fill="white"/>
    {label && <g>
      <path d={'M0 3V'+dy} stroke={color} strokeWidth="1.1"/>
      <rect x={-w/2} y={dy-7.6} width={w} height="15.2" fill={color} rx="4" stroke="white" strokeWidth=".85"/>
      <text textAnchor="middle" fontSize="8.5" fontWeight="700" fill="white" y={dy+3}>{label}</text>
    </g>}
  </g>
}

export function AnalysisDrawing({analysis:p,zoom}) {
  if (!p) return null
  const r=Math.max(.22,1/zoom**.77)
  const group={pointerEvents:'none','data-analysis':p.mode}
  if (p.mode==='sun') {
    const [x,y]=p.face.origin
    const [dx,dy]=p.sun.direction
    return <g {...group}>
      {!p.night && <g transform={at(x,y)}>
        <path d={'M0 0L'+dx*46+' '+dy*46} stroke="#995407" strokeWidth={1.6*r} strokeDasharray="2 1"/>
        <circle cx={dx*46} cy={dy*46} r={6*r} fill="#ffc129" stroke="#985413" strokeWidth={1*r}/>
      </g>}
      <Pin point={[x,y]} r={r} color={p.night||p.blocker||!p.facing?blue:dot} label={p.storey*100+p.row.line+'호'}/>
    </g>
  }
  if (p.mode==='parking') {
    if (!p.origins) return null
    return <g {...group}>
      {p.origins.map(([x,y])=><circle key={x+'-'+y} cx={x} cy={y} r={p.radius/metres}
        fill={blue} fillOpacity=".035" stroke={blue} strokeWidth={r*1.25} strokeDasharray="3 1.5"/>)}
      <path transform="scale(.01)" d={p.stalls} stroke="#00635e" strokeWidth="36" fill="#16bdb4" fillOpacity=".17"/>
    </g>
  }

  return <g {...group}><Pin point={p.origin} color={dot} r={r}/></g>
}

export const outlookColors={front:blue,side:teal}

export function OutlookDrawing({view,zoom}) {
  const r=Math.max(.22,1/zoom**.77)
  const gradient=useId()
  const {origin:[x,y],edge,path,hit,sides,range}=view
  const end=path[1]
  const d='M'+path.join('L')
  const sector='M'+view.origin+'L'+edge.join('L')+'Z'
  return <g pointerEvents="none">
    <defs>
      <radialGradient id={gradient} gradientUnits="userSpaceOnUse" cx={x} cy={y} r={range/metres}>
        <stop stopColor="#1876ed" stopOpacity=".46"/>
        <stop offset="1" stopColor="#3599ff" stopOpacity=".15"/>
      </radialGradient>
    </defs>
    <path d={sector} fill={'url(#'+gradient+')'} stroke={blue} strokeWidth={r*1.1}
      strokeDasharray={4*r+' '+3*r} strokeLinejoin="round"/>
    <g transform="scale(.01)" strokeLinejoin="round">
      {sides.map(({id})=><path key={id} d={towers[id].outline} fill={teal} fillOpacity=".18"
        stroke={teal} strokeWidth="125"/>)}
      {hit && <path d={towers[hit.id].outline} fill={blue} fillOpacity=".26" stroke={blue} strokeWidth="155"/>}
    </g>
    <g fill="none" strokeLinecap="round">
      <path d={d} stroke="white" strokeWidth={r*5.4}/>
      <path d={d} stroke={blue} strokeWidth={r*3.1}/>
    </g>
    {hit ? <Pin point={end} color={blue} r={r}/> :
      <path transform={at(...end)+' rotate('+(view.direction[0]?0:90)+') scale('+r+')'}
        d="M-8 -7L6 0L-8 7L-5 0Z" stroke="white" strokeWidth="1.5" fill={blue}/>}
  </g>
}
