import { memo, useId } from 'react'
import { metres, origin } from './coordinates.js'
import { buildings, fieldLines, plannedSites, polygon, radius, roadPaths } from './neighborhoodMap.js'

const blocks = buildings.map(([,ring])=>polygon(ring)).join('')
const plans = plannedSites.map(({name,lot,buildings,field,label})=>({
  name, lot:polygon(lot), field, blocks:buildings.map(([,ring])=>polygon(ring)).join(''),
  label:label ?? [0,1].map(i=>lot.reduce((sum,p)=>sum+p[i],0)/lot.length),
}))

export const Neighborhood = memo(function Neighborhood({ showPlaces }) {
  const fade = useId()
  return <g className="site-neighborhood" transform={'translate('+origin+') scale('+1/metres+')'}
    strokeLinejoin="round" strokeLinecap="round">
    <defs>
      <radialGradient id={fade}>
        <stop offset=".55" stopColor="#f5f6f1" stopOpacity="0"/>
        <stop offset=".97" stopColor="#f5f6f1"/>
      </radialGradient>
    </defs>
    <path fill="#d9dfe1" stroke="#c9d1d4" strokeWidth=".8" d={blocks}/>
    {plans.map(({name,lot,field,blocks,label:[x,z]})=>
      <g key={lot} pointerEvents="visiblePainted">
        <title>{name} · 건물 형태 예시</title>
        <path d={lot} fill="#e8edec" stroke="#d8e0e0" strokeWidth=".8"/>
        <path d={blocks} fill="#f9fbfb" stroke="#d3dcdf" strokeWidth=".9"/>
        {field && <g stroke="white" strokeWidth="1.2">
          <path d={polygon(field)} fill="#cddbd6"/>
          <path d={fieldLines(field)} fill="none"/>
        </g>}
        {showPlaces && <text x={x} y={z} textAnchor="middle" dominantBaseline="central"
          fill="#718185" stroke="#f6f9f8" strokeWidth="2.4" paintOrder="stroke"
          fontSize="7.6" fontWeight="600">{name}</text>}
      </g>)}
    <g fill="none">
      {roadPaths.map((path,i)=><path key={i} {...path}/>)}
    </g>
    <rect x={-radius-20} y={-radius-20} width={2*radius+40} height={2*radius+40} fill={'url(#'+fade+')'}/>
  </g>
})
