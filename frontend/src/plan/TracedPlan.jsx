import { memo } from 'react'
import { FloorPatterns, Basin, Toilet } from './Architecture.jsx'
import { floorTile, wideBoards } from './flooring.js'
import { panelDepth } from './floorRegions.js'
import { furnishedOpening } from './paidOptions.js'
import { openingCenter, swingLeaves } from './wallGeometry.js'
import { doorClosed, openingSides, screenLeaves, screenTrack } from './doors.js'
import { sashDividers } from './windowLayout.js'
import { cabinetRun } from './optionLayout.js'

function Opening({ opening:o, layers, mirrored, closed, upgraded }) {
  const {axis,start,end,kind,vertical,side,hingeEnd}=o
  const w=end-start
  const width=Math.round(w)
  if (kind==='gap') return null
  if (o.paired) return swingLeaves(o).map(leaf=>
    <Opening key={leaf.start} opening={leaf} {...{layers,mirrored,closed}}/>)
  const position=vertical?'translate('+axis+' '+start+') matrix(0 1 1 0 0 0)':'translate('+start+' '+axis+')'
  const upright=vertical?'matrix(0 1 1 0 0 0) ':''
  const reflect=mirrored?'scale(-1 1)':''
  if (kind==='cabinet') return <g transform={position} data-opening="cabinet">
    <title>복도 수납장</title>
    <rect y={-o.depth/2} width={w} height={o.depth} fill="#f3ebe0"/>
    <path d={'M0 '+o.depth/2+'h'+w} stroke="#957d63" strokeWidth="28"/>
  </g>
  if (kind==='screen') {
    const leaves=screenLeaves(o)
    const track=screenTrack(leaves)
    const direction=closed?o.direction:-o.direction
    const arrow=leaves[0].axis-axis+(side??1)*170
    return <g transform={position} data-opening="screen" data-screen={o.style}>
      <rect y="-48" width={w} height="96" fill="#e5f6ff"/>
      {leaves.map(leaf=>{
        const x=(closed?leaf.closed:leaf.open)-start, y=leaf.axis-axis
        return <g key={y}>
          <path d={'M'+(track.start-start)+' '+y+'h'+track.length}
            stroke="#5591b0" strokeWidth="13"/>
          <rect x={x} y={y-13} width={leaf.span} height="26"
            fill="#74bfdf" stroke="#175b82" strokeWidth="11"/>
          {o.style==='dress' && <path d={'M'+x+' '+y+'h'+leaf.span}
            stroke="#175b82" strokeWidth="42" strokeDasharray="14 40"/>}
        </g>
      })}
      <path transform={'translate('+w/2+' '+arrow+') scale('+direction+' 1)'}
        d={'M'+(-w*.25)+' 0h'+(w*.5)+'l-90 -65'} fill="none" stroke="#175b82" strokeWidth="25"/>
      <path d={'M0 0H'+w} stroke="transparent" strokeWidth="16" vectorEffect="non-scaling-stroke"/>
    </g>
  }
  if (kind==='door') {
    const hinge=hingeEnd?w:0
    const tip=side*w
    const arc='M'+(w-hinge)+' 0A'+w+' '+w+' 0 0 '+((hingeEnd?-side:side)>0?1:0)+' '+hinge+' '+tip
    return <g transform={position} data-opening="door">
      {closed ? <rect y="-22.5" width={w} height="45" fill="#506473"/> : <>
        <path d={arc} fill="none" stroke="#89949e" strokeWidth="21" strokeDasharray="58 30"/>
        <path d={'M'+hinge+' 0V'+tip} stroke="#506473" strokeWidth="45"/>
      </>}
      <path d={closed?'M0 0H'+w:arc+'V0Z'} fill="transparent" stroke="transparent"
        strokeWidth="14" vectorEffect="non-scaling-stroke"/>
      {layers.swings && <g>
        <path d={arc+'V0Z'} fill="#e58919" fillOpacity=".3" stroke="#c1620a" strokeWidth="25"/>
        <text transform={'translate('+w/2+' '+tip*.4+') '+upright+reflect}
          stroke="white" paintOrder="stroke" strokeWidth="45" fill="#883406" fontSize="175">R{width}</text>
        <title>문 개폐 반경 약 {width} mm</title>
      </g>}
    </g>
  }
  const depth=panelDepth(o)
  const size=o.height?width+'×'+o.height:width
  const dividers=sashDividers(o,upgraded)
  const spans=[...dividers,w].map((u,i)=>u-(dividers[i-1]??0))
  if (mirrored && !vertical) spans.reverse()
  const showSpans=kind==='glass' && w>=2200
  const badge=Math.min(1680,Math.max(940,w))
  const label=kind==='grille'?'AG':dividers.length?'↔':'PW'
  return <g transform={position} data-opening={kind}>
    {kind!=='slide' && <title>{kind==='grille'?'실외기실 그릴':upgraded?'KPS88 예시':'창호'} · {size} mm
      {kind==='glass' && (dividers.length?' · 창짝 폭 약 '+spans.join(' / ')+' mm':' · 한 칸')}</title>}
    <g stroke="#577181" strokeWidth="23">
      <rect width={w} height={depth} y={-depth/2} fill={kind==='slide'?'#f3ebe0':'#def1fc'}/>
      <path d={'M0 0H'+w}/>
      {dividers.map(u=><path key={u} d={'M'+u+' '+(-depth/2)+'v'+depth}/>)}
      {kind==='grille' && Array.from({length:Math.floor(w/90)-1},(_,i)=>
        <path key={i} d={'M'+(i+1)*90+' '+(-depth/2)+'v'+depth}/>)}
    </g>
    {layers.windows && kind!=='slide' && <g transform={'translate('+w/2+' 0) '+upright+reflect+(vertical?' rotate(-90)':'')}>
      <rect width={badge} x={-badge/2} y={showSpans?-246:-158} height={showSpans?492:316} rx="60" fill="#075b90"/>
      <text fill="white" y={showSpans?-92:0} fontSize={Math.min(215,badge/7.6)}>{label} {size}</text>
      {showSpans && <text fill="#d0f2ff" y="118" fontSize="165">{spans.join(' · ')}</text>}
    </g>}
  </g>
}

function Cabinet({points}) {
  // Section lines stop at the actual back panel, even at a wall step.
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
  const vertical=Math.max(...ys)-Math.min(...ys)>Math.max(...xs)-Math.min(...xs)
  const axis=vertical?1:0,coords=vertical?ys:xs
  const min=Math.min(...coords),length=Math.max(...coords)-min
  const count=Math.max(1,Math.round(length/675))
  const lines=[]
  for (let i=1;i<count;i++) {
    const at=min+length*i/count
    const edges=points.filter((p,j)=>{
      const a=p[axis],b=points[(j+1)%points.length][axis]
      return Math.min(a,b)<=at && at<Math.max(a,b)
    }).map(p=>p[1-axis]).sort((a,b)=>a-b)
    for (let j=0;j<edges.length;j+=2)
      lines.push(vertical?'M'+edges[j]+' '+at+'H'+edges[j+1]:'M'+at+' '+edges[j]+'V'+edges[j+1])
  }
  return <path d={lines.join('')} stroke="#aba399" strokeWidth="16"/>
}

function DisplayCabinet({ layout:{vertical,start,length,front,depth,style,left,right} }) {
  const transform=vertical?'matrix(0 1 -1 0 '+front+' '+start+')':'matrix(1 0 0 -1 '+start+' '+front+')'
  const width=length-left-right
  return <g transform={transform} data-cabinet={style} strokeWidth="15">
    <title>주방특화 · 조명형 장식장</title>
    <rect x={left} y="6" width={width} height={depth-12} fill="#f7f1e5"/>
    <path d={'M'+left+' '+(depth-52)+'h'+width} stroke="#b88547" strokeWidth="24"/>
    <path d={'M'+left+' 57h'+width} strokeDasharray="50 24"/>
    {style==='glass' && [1,2].map(i=><path key={i} d={'M'+(left+i*width/3)+' 6v'+(depth-12)} strokeDasharray="30 28"/>)}
  </g>
}

function PowderTable({points,front,style}) {
  const {vertical,side,back,start,length,depth}=cabinetRun(points,front)
  const transform=vertical?`matrix(0 1 ${side} 0 ${back} ${start})`:`matrix(1 0 0 ${side} ${start} ${back})`
  const standing=style==='standing'
  const name=standing?'입식 화장대 · 하부 서랍':style==='integrated'?'드레스룸특화 화장대':'좌식 화장대'
  return <g transform={transform} data-installation="powder" data-powder-style={style}
    stroke="#176b77" strokeWidth="20" strokeLinejoin="round">
    <title>{name} · 거울</title>
    <rect width={length} height={depth} fill={style==='seated'?'#f5efe6':'#d9edf0'}/>
    <rect x="38" y="24" width={length-76} height="44" fill="#8abec9"/>
    {standing ? <path d={`M0 78L${length} ${depth}M0 ${depth}L${length} 78`}/> :
      <rect x={length/2-150} y={depth-290} width="300" height="270" rx="58" fill="white"/>}
  </g>
}

function Fitting({ item:[kind,x,y,a,b,side,front],rings,path,bay,option,display,dressCase,powderStyle }) {
  if (bay) {
    const [l,t,w,h]=bay.opening
    return <g data-fitting={kind}>
      <title>냉장고장 · 점선은 가전 설치 공간</title>
      <rect x={l} y={t} width={w} height={h} fill="none" strokeDasharray="75 40"/>
      {bay.sides.map(([x,y,w,h],i)=>
        <rect key={i} x={x} y={y} width={w} height={h} fill="#e6e0d6"/>)}
    </g>
  }
  if (path) return <g data-fitting={kind} data-option={option} stroke={option?'#3478a3':undefined}>
    {option && <title>{{kitchen:'유상옵션 · 주방특화',dress:'유상옵션 · 드레스룸특화',dress4:'유상옵션 · 침실 4 드레스룸특화',
      bedroom:'유상옵션 · 침실특화',wardrobeMove:'무상옵션 · 붙박이장 위치 변경'}[option]}</title>}
    <path d={path} fill={option?'#cfe6f3':kind==='storage'?'#e6e0d6':'#fff'} strokeLinejoin="round"/>
    {dressCase && <path d={path} fill="#dbebea" stroke="#957d63" strokeWidth="34">
      <title>드레스룸특화 · 유리 장식장</title>
    </path>}
    {powderStyle ? <PowderTable points={rings[0]} front={front} style={powderStyle}/> :
      display ? <DisplayCabinet layout={display}/> :
      kind==='storage' && rings.map((points,i)=><Cabinet key={i} points={points}/>)}
  </g>
  if (kind==='basin') return <Basin x={x} y={y} angle={a}/>
  if (kind==='wc') return <Toilet x={x} y={y} angle={a}/>
  if (kind==='sink') return <g transform={'translate('+x+' '+y+') rotate('+(a??0)+')'}>
    <rect x={-(b??860)/2} y="-220" width={b??860} height="440" rx="63"/>
    <path d="M0 -270V-44h90" fill="none" strokeWidth="42"/>
  </g>
  if (kind==='hob') return <g transform={'translate('+x+' '+y+') rotate('+(a??0)+')'}>
    <rect x="-315" y="-245" width="630" height="490" rx="30"/>
    <circle cx="-130" r="125"/><circle cx="135" cy="109" r="88"/><circle cx="135" cy="-109" r="88"/>
  </g>
  if (kind==='washer') return <g transform={'translate('+x+' '+y+') scale('+(a??710)/710+')'}>
    <rect x="-355" y="-355" width="710" height="710" rx="42"/><circle r="263"/>
  </g>
  return <g transform={'translate('+x+' '+y+')'}>
    <rect width={a} height={b} rx={kind==='bath'?60:12}
      fill={kind==='shower'?'none':'#fff'}/>
    {kind==='bath' && <>
      <rect x="75" y="75" width={a-150} height={b-150} rx="195"/>
      <circle cx={a>b?260:a/2} cy={a>b?b/2:260} r="44"/>
    </>}
    {kind==='shower' && <path transform={a<b?'translate(0 '+b+') rotate(-90)':
      side==='right'?'translate('+a+' 0) scale(-1 1)':undefined}
      d="M0 190H250m-110 -80v160" strokeWidth="40"/>}
  </g>
}

export const TracedPlan=memo(function TracedPlan({plan,layers}) {
  const {frame,mirrored,spec,expanded}=plan
  const {solids}=plan.geometry
  return <g data-plan-layer="schematic" textAnchor="middle" dominantBaseline="central">
    <FloorPatterns floor={plan.selection.floor}/>
    <polygon points={frame.points.join(' ')} fill="url(#boards)" data-installation={plan.selection.floor?'floor':undefined}>
      {plan.selection.floor && <title>광폭 강마루 · {wideBoards[plan.selection.floor]}</title>}
    </polygon>
    <clipPath id="home-floor"><polygon points={frame.points.join(' ')}/></clipPath>
    <g clipPath="url(#home-floor)">
      <g data-plan-layer="finishes" fillRule="evenodd">
        {plan.rooms.filter(r=>r.tiled).map(({room,path})=>
          <path key={room} data-room={room} d={path} fill={'url(#'+floorTile(room)+')'}/>)}
        {plan.voids && <path d={plan.voids} fill="#c6cfd3"/>}
      </g>
      <path d={plan.shaftPath} fill="url(#shaft)" fillRule="evenodd"/>
      {layers.fixtures && <g stroke="#8d9ba5" fill="white" strokeWidth="22" data-plan-layer="fixtures">
        {plan.fittings.map((fitting,i)=>!fitting.optional && !(fitting.item[0]==='hob' && plan.selection.cooktop) && <Fitting key={i} {...fitting}/>)}
      </g>}
    </g>
    {spec?.plantTerrace && <g fill="url(#tile)" stroke="#53616b" strokeWidth="80">
      <polygon points={spec.plantTerrace.join(' ')}/>
      {spec.eastTerrace && <polygon points={spec.eastTerrace.join(' ')}/>}
      {layers.labels && [24800,...(spec.eastTerrace?[43800]:[])].map(x=>
        <text key={x} transform={'translate('+x+' 2600) scale('+(mirrored?-1:1)+' 1)'}
          fontSize="360" fill="#51606a" stroke="white" strokeWidth="60" paintOrder="stroke">테라스</text>)}
    </g>}
    {spec?.terraceExtension && <polygon points={spec.terraceExtension.join(' ')} fill="url(#tile)" stroke="#53616b" strokeWidth="80"/>}
    {spec?.terraces?.map(([x,y,r,b])=><g key={x}>
      <rect x={x} y={y} width={r-x} height={b-y} fill="url(#tile)" stroke="#53616b" strokeWidth="80"/>
      {layers.labels && <text transform={'translate('+(x+r)/2+' '+(y+b)/2+') scale('+(mirrored?-1:1)+' 1)'}
        fontSize="360" fill="#51606a" stroke="white" strokeWidth="60" paintOrder="stroke">테라스</text>}
    </g>)}
    <g data-plan-layer="walls">
      {solids.map(({box:[x,y,w,h],depth,matched,id},i)=>
        <rect key={i} x={x} y={y} width={w} height={h} data-floor={matched||undefined}
          fill={layers.structure && !spec ? (id?'#128477':depth>=300?'#d57a19':depth<120?'#8050bd':'#45515e') : layers.structure && expanded ? (matched?'#128477':depth<150?'#8050bd':'#45515e')
            : depth>=150?'#35444f':depth<100?'#74838d':'#52616c'}>{id && <title>구조벽 · 84B-{id}</title>}</rect>)}
    </g>
  </g>
})

// Keep door targets above the room area overlays and below measurements.
export const OpeningSymbols=memo(function OpeningSymbols({plan,layers,toggledDoors,ruler}) {
  const {mirrored}=plan
  return <g className="measurement" data-plan-layer="openings" textAnchor="middle" dominantBaseline="central">
    {plan.geometry.openings.map((o,i)=>{
      const opening=furnishedOpening(plan,o)
      if (opening.kind!=='door' && opening.kind!=='screen') {
        const upgraded=plan.installation?.glazing.some(g=>g.opening===o && g.upgrade)
        return <Opening key={i} {...{opening,layers,mirrored,upgraded}}/>
      }
      const id=openingCenter(opening).join()
      const closed=doorClosed(openingSides(plan,opening).map(s=>s.room),id,toggledDoors)
      const name=opening.kind==='screen'?(opening.style==='dress'?'세로살 원슬라이딩 도어':
        opening.panels===1?'원슬라이딩 현관중문':opening.panels===3?'3연동 현관중문':'두 짝 유리 슬라이딩 도어'):
        opening.paired?'양개문':'문'
      const action=name+(closed?' 열기':' 닫기')
      return <g key={id} data-door={id} data-closed={closed} role="button" tabIndex={ruler?-1:0}
        aria-label={action} aria-disabled={ruler}>
        <title>{ruler?name:action}</title>
        <Opening {...{opening,layers,mirrored,closed}}/>
      </g>
    })}
  </g>
})
