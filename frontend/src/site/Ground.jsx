import { memo } from 'react'
import { Neighborhood } from './Neighborhood.jsx'

import { outdoorNamed, playPads, plays, workouts } from './facilityData.js'
import { boundary, walks, trails, trees, roads, estate, westPond, eastPond } from './landscape.js'
export { boundary }

// The same footprints also bound the ground-floor wall and stair details.
export const groundFacilities = [
  { d: 'M458 545H476V585H505V598H458Z', fill: '#e4d6f6', stroke: '#7769a0', strokeWidth: .65 },
  { d: 'M572 425H617V445H572ZM809 499H848V523H809Z', fill: '#ffe5b0', stroke: '#946647', strokeWidth: .7 },
]

const treePaths = ['', '', '', '']
for (const {cx,cy,r,species} of trees) {
  treePaths[species] += 'M'+(cx-r).toFixed(1)+' '+cy+'a'+r+' '+r+' 0 1 0 '+(2*r)+' 0a'+r+' '+r+' 0 1 0 -'+(2*r)+' 0'
}

const padColors = ['#f7c98f','#e9986e','#f5b779']
const art = outdoorNamed('아트필드')
const [[,,artWidth,artHeight]] = art.areas

function Play({at,scale}) {
  return <g transform={'translate('+at.join(' ')+') scale('+scale+')'} stroke="#fff7e6" strokeWidth="1">
    {playPads.map(([x,y,r],i)=><circle key={i} cx={x} cy={y} r={r} fill={padColors[i]}/>)}
    <circle cx="6" cy="-2" r="6" fill="none"/>
    <circle cx="-9" cy="5" r="6" fill="none"/>
  </g>
}

export const Ground = memo(function Ground({clip,appendix,showPlaces}) {
  return <>
    <path fill="#e1ebdd" d="M100 401L317 238L926 348 945 417V639H276Q214 638 188 576Z" />
    {!appendix && <Neighborhood showPlaces={showPlaces}/>}
    <path d={boundary} fill="#dbeaca" stroke="#fff" strokeWidth="7"/>
    {!appendix && <path d="M416.5 606H447.5L445.5 627H422Z" fill="#c6cdd1"/>}
    <g clipPath={'url(#'+clip+')'}>
      <path d="M176 419L278 354L354 372L346 445L238 457Z M321 350L344 340L522 355L492 453H372Z M555 453L648 387L688 395L686 454Z M683 463L724 462L779 465L772 521H680Z M805 403H894V438H822Z" fill="#c8e1bc"/>
      <g fill="none" strokeLinejoin="round" strokeLinecap="round">
        <path d={walks.join(' ')} stroke="#c6d7bb" strokeWidth="10"/>
        <path d={walks.join(' ')} stroke="#fffdf3" strokeWidth="8.6"/>
        <path d={trails.join(' ')} stroke="#fffdf3" strokeWidth="3.2"/>
      </g>
      <path d={estate} fill="#aed788" stroke="#fcfcf0" strokeWidth="3"/>
      <path d={westPond} fill="#70b7cb"/>
      <path d={eastPond} fill="#75bfd1" stroke="#fff" strokeWidth="1"/>
      <path d="M191 463H220V493H191ZM463 373H487V391H463Z" fill="#e9dbc1" stroke="#fff"/>
      <ellipse cx={art.at[0]} cy={art.at[1]} rx={artWidth} ry={artHeight} fill="#bedf85" stroke="#fff" strokeWidth="3"/>
      <ellipse cx={art.at[0]} cy={art.at[1]} rx={artWidth+3} ry={artHeight+3} fill="none" stroke="#9fbf7e" strokeWidth="1.8"/>
      <g fill="#badacb" stroke="#f9fff5" strokeWidth="2">
        {workouts.map(({name,at:[x,y],size:[width,height]})=>
          <rect key={name} x={x-width/2} y={y-height/2} width={width} height={height} rx="8"/>)}
      </g>
      {plays.map(({name,at,scale})=><Play key={name} at={at} scale={scale}/>)}
      {treePaths.map((d,i)=><path key={i} d={d} fill={['#b6d5ac','#99c5a1','#7cb295','#619d80'][i]} fillOpacity=".78" stroke="#eaf2da" strokeWidth=".38"/>)}
      <path d={roads} fill="none" stroke="#fff" strokeWidth="23" strokeLinejoin="round"/>
      <path d={roads} fill="none" stroke="#c1caca" strokeWidth="17" strokeLinejoin="round"/>
      <path d="M434 613V530M942 490H905M576 301L557 345" stroke="#fff" strokeDasharray="3 3" strokeWidth="1.4" fill="none" />
      <path d="M904 499H925V521H904Z" fill="#e4e9e8" stroke="#fff" strokeWidth=".8"/>
      {groundFacilities.map(shape => <path key={shape.d} {...shape}/>)}
    </g>
    <g fill="#65796f" fontSize="8.4" fontWeight="600" textAnchor="middle" letterSpacing="1">
      {!appendix && <>
        <text transform="translate(186 302) rotate(-36.5)">심학산로</text>
        <text transform="translate(736 304) rotate(11)">24m 도로</text>
        <text transform="translate(134 529) rotate(56.5)">24m 도로</text>
      </>}
      <text x="735" y="625">근린공원</text>
      <text x="460" y="265" transform="rotate(10 460 265)">경관녹지</text>
    </g>
  </>
})
