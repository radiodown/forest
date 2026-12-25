import { boardSize, floorTiles } from './flooring.js'

export function FloorPatterns({floor}) {
  const [width,length]=boardSize[floor?'wideOak':'oak']
  const wood=floor==='misty'?'#f0e8df':floor==='kencha'?'#e6dfd7':'#faf6ed'
  return <defs>
      {/* The outdoor terrace paving has no interior tile specification. */}
      <pattern id="tile" width="350" height="350" patternUnits="userSpaceOnUse">
        <rect width="350" height="350" fill="#e1ebf1" />
        <path d="M0 350V0H350" fill="none" stroke="#c5d4dd" strokeWidth="24" />
      </pattern>
      {Object.entries(floorTiles).map(([kind,[w,h]])=>
        <pattern key={kind} id={kind} width={w} height={h} patternUnits="userSpaceOnUse">
          <rect width={w} height={h} fill={kind==='entryTile'?'#efece7':'#e1ebf1'}/>
          <path d={'M0 '+h+'V0H'+w} fill="none" stroke={kind==='entryTile'?'#d9d3cb':'#c5d4dd'} strokeWidth={w*.06}/>
        </pattern>)}
      <pattern id="boards" width={length} height={3*width} patternUnits="userSpaceOnUse">
        <rect width={length} height={3*width} fill={wood}/>
        {[0,1,2].map(i=><path key={i}
          d={'M0 '+i*width+'h'+length+'M'+i*length/3+' '+i*width+'v'+width}
          fill="none" stroke={floor?'#c5b8a8':'#eee8de'} strokeOpacity={floor ? .36 : 1} strokeWidth="7"/>)}
      </pattern>
      <pattern id="shaft" width="120" height="120" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="120" height="120" fill="#c6cfd3" /><path d="M0 0V120" stroke="#849099" strokeWidth="38" />
      </pattern>
    </defs>
}

export function Basin({ x, y, angle = 0 }) {
  return <g transform={`translate(${x} ${y}) rotate(${angle})`}>
    <rect x="-220" y="-300" rx="70" width="440" height="600" />
    <rect x="-130" y="-215" rx="65" width="285" height="430" />
    <path d="M-220 0H-30" strokeWidth="44" />
  </g>
}

export function Toilet({ x, y, angle = 0 }) {
  return <g transform={`translate(${x} ${y}) rotate(${angle})`}>
    <rect x="60" y="-193" width="595" height="386" rx="190" />
    <ellipse cx="424" cy="0" rx="163" ry="125" />
    <rect y="-222" width="180" height="444" rx="42" />
  </g>
}
