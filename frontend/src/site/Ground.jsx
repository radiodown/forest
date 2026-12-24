import { memo } from 'react'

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

function Play({x,y,scale=1}) {
  return <g transform={'translate('+x+' '+y+') scale('+scale+')'} stroke="#fff7e6" strokeWidth="1">
    <circle cx="-6" cy="3" r="13" fill="#f7c98f"/>
    <circle cx="6" cy="-2" r="11" fill="#e9986e"/>
    <circle cx="-2" cy="-7" r="8" fill="#f5b779"/>
    <circle cx="6" cy="-2" r="6" fill="none"/>
    <circle cx="-9" cy="5" r="6" fill="none"/>
  </g>
}

export const Ground = memo(function Ground({clip}) {
  const road = 'M70 414L319 226Q342 209 374 225Q490 302 577 278Q785 334 972 304 M965 293L978 485V662 M1020 656H272Q208 656 177 605L53 425 M434 670V602 M573 285L551 341 M931 490H998'
  return <>
    <path fill="#e1ebdd" d="M100 401L317 238L926 348 945 417V639H276Q214 638 188 576Z" />
    <path fill="none" d={road} stroke="#d6ddd9" strokeWidth="18"/>
    <path fill="none" d={road} stroke="#fff" strokeWidth="1.25" strokeDasharray="7 5"/>
    <path d={boundary} fill="#dbeaca" stroke="#fff" strokeWidth="7"/>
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
      <ellipse cx="250" cy="421" rx="30" ry="21" fill="#bedf85" stroke="#fff" strokeWidth="3"/>
      <ellipse cx="250" cy="421" rx="33" ry="24" fill="none" stroke="#9fbf7e" strokeWidth="1.8"/>
      <g fill="#badacb" stroke="#f9fff5" strokeWidth="2">
        <rect x="314" y="344" width="38" height="17" rx="8"/>
        <rect x="497" y="540" width="42" height="20" rx="8"/>
        <rect x="711" y="540" width="42" height="20" rx="8"/>
      </g>
      <Play x={316} y={532}/><Play x={633} y={407}/><Play x={847} y={551}/><Play x={580} y={404} scale={.64}/>
      {treePaths.map((d,i)=><path key={i} d={d} fill={['#b6d5ac','#99c5a1','#7cb295','#619d80'][i]} fillOpacity=".78" stroke="#eaf2da" strokeWidth=".38"/>)}
      <path d={roads} fill="none" stroke="#fff" strokeWidth="23" strokeLinejoin="round"/>
      <path d={roads} fill="none" stroke="#c1caca" strokeWidth="17" strokeLinejoin="round"/>
      <path d="M434 613V530M942 490H905M576 301L557 345" stroke="#fff" strokeDasharray="3 3" strokeWidth="1.4" fill="none" />
      <path d="M904 499H925V521H904Z" fill="#e4e9e8" stroke="#fff" strokeWidth=".8"/>
      {groundFacilities.map(shape => <path key={shape.d} {...shape}/>)}
    </g>
    <g fill="#65796f" fontSize="8.4" fontWeight="600" textAnchor="middle" letterSpacing="1">
      <text transform="translate(186 330) rotate(-37)">심학산로</text>
      <text x="735" y="625">근린공원</text>
      <text x="736" y="298">24m 도로</text>
      <text x="460" y="265" transform="rotate(10 460 265)">경관녹지</text>
      <text transform="translate(177 551) rotate(57)">24m 도로</text>
    </g>
  </>
})
