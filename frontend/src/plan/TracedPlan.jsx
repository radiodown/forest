import { memo } from 'react'
import { FloorPatterns, Basin, Toilet } from './Architecture.jsx'
import { panelDepth } from './floorRegions.js'
import { furnishedOpening } from './paidOptions.js'

function Opening({ opening:o, layers, mirrored }) {
  const {axis,start,end,kind,vertical,side,hingeEnd}=o
  const w=end-start
  const width=Math.round(w)
  if (kind==='gap') return null
  if (o.paired) {
    const mid=(start+end)/2
    return <>
      <Opening opening={{...o,paired:false,end:mid}} {...{layers,mirrored}}/>
      <Opening opening={{...o,paired:false,start:mid,hingeEnd:true}} {...{layers,mirrored}}/>
    </>
  }
  const position=vertical?'translate('+axis+' '+start+') matrix(0 1 1 0 0 0)':'translate('+start+' '+axis+')'
  const upright=vertical?'matrix(0 1 1 0 0 0) ':''
  const reflect=mirrored?'scale(-1 1)':''
  if (kind==='cabinet') return <g transform={position} data-opening="cabinet">
    <title>주방특화 · 복도 수납장</title>
    <rect y={-o.depth/2} width={w} height={o.depth} fill="#f3ebe0"/>
    <path d={'M0 '+o.depth/2+'h'+w} stroke="#957d63" strokeWidth="28"/>
  </g>
  if (kind==='screen') return <g transform={position} data-opening="screen">
    <title>{o.panels===1?'원슬라이딩 도어':'유리 슬라이딩 도어'}</title>
    <rect y="-62" width={w} height="124" fill="#e5f6ff" stroke="#175b82" strokeWidth="20"/>
    {Array.from({length:o.panels??3},(_,i)=><rect key={i} x={i*w/(o.panels??3)}
      y={o.panels===1?-13:i*36-49} width={w/(o.panels??3)} height="26"
      fill="#4184af" stroke="#175b82" strokeWidth="14"/>)}
    <path d={'M'+(w*.25)+' 155h'+(w*.5)+'l-90 -65'} fill="none" stroke="#175b82" strokeWidth="25"/>
  </g>
  if (kind==='door') {
    const hinge=hingeEnd?w:0
    const tip=side*w
    const arc='M'+(w-hinge)+' 0A'+w+' '+w+' 0 0 '+((hingeEnd?-side:side)>0?1:0)+' '+hinge+' '+tip
    return <g transform={position} data-opening="door">
      <path d={arc} fill="none" stroke="#89949e" strokeWidth="21" strokeDasharray="58 30"/>
      <path d={'M'+hinge+' 0V'+tip} stroke="#506473" strokeWidth="45"/>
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
  const label=kind==='grille'?'AG':'↔'
  return <g transform={position} data-opening={kind}>
    <g stroke="#577181" strokeWidth="23">
      <rect width={w} height={depth} y={-depth/2} fill={kind==='slide'?'#f3ebe0':'#def1fc'}/>
      <path d={'M0 0H'+w+'M'+w/2+' '+(-depth/2)+'v'+depth}/>
      {kind==='grille' && Array.from({length:Math.floor(w/90)-1},(_,i)=>
        <path key={i} d={'M'+(i+1)*90+' '+(-depth/2)+'v'+depth}/>)}
    </g>
    {layers.windows && kind!=='slide' && <g transform={'translate('+w/2+' 0) '+upright+reflect+(vertical?' rotate(-90)':'')}>
      <rect width={Math.min(w,o.height?1680:1250)} x={-Math.min(w,o.height?1680:1250)/2} y="-158" height="316" rx="60" fill="#075b90"/>
      <text fill="white" fontSize={Math.min(215,w/(o.height?7.6:4.5))}>{label} {size}</text>
      <title>{kind==='grille'?'실외기실 그릴':'창 이동축 추정'} · {o.height?size+' mm':'폭 약 '+width+' mm · 높이 미확인'}</title>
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

function Fitting({ item:[kind,x,y,a,b,side],rings,path,bay,option,display,dressCase }) {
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
    {display ? <DisplayCabinet layout={display}/> :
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
    {kind==='shower' && <path transform={side==='right'?'translate('+a+' 0) scale(-1 1)':undefined}
      d="M0 190H250m-110 -80v160" strokeWidth="40"/>}
  </g>
}

export const TracedPlan=memo(function TracedPlan({plan,layers}) {
  const {frame,mirrored,spec,expanded}=plan
  const {solids,openings}=plan.geometry
  return <g data-plan-layer="schematic" textAnchor="middle" dominantBaseline="central">
    <FloorPatterns/>
    <polygon points={frame.points.join(' ')} fill="url(#boards)"/>
    {plan.selection.floor && <g data-installation="floor">
      <title>광폭 강마루 · {plan.selection.floor==='misty'?'미스티 그레이':'켄챠 그레이'}</title>
      <defs><pattern id="wide-floor" width="483" height="1215" patternUnits="userSpaceOnUse">
        <rect width="483" height="1215" fill={plan.selection.floor==='misty'?'#f0e8df':'#e6dfd7'}/>
        <path d="M0 0v1215M161 0v1215M322 0v1215M0 0h161M161 405h161M322 810h161"
          fill="none" stroke="#c5b8a8" strokeOpacity=".36" strokeWidth="7"/>
      </pattern></defs>
      {plan.rooms.filter(r=>!r.tiled).map(r=><path key={r.room} d={r.path} fillRule="evenodd" fill="url(#wide-floor)"/>)}
    </g>}
    <clipPath id="home-floor"><polygon points={frame.points.join(' ')}/></clipPath>
    <g clipPath="url(#home-floor)">
      <g data-plan-layer="finishes" fillRule="evenodd">
        {plan.rooms.filter(r=>r.tiled).map(({room,path})=>
          <path key={room} data-room={room} d={path} fill="url(#tile)"/>)}
        {plan.voids && <path d={plan.voids} fill="#c6cfd3"/>}
      </g>
      <path d={plan.shaftPath} fill="url(#shaft)" fillRule="evenodd"/>
      {layers.fixtures && <g stroke="#8d9ba5" fill="white" strokeWidth="22" data-plan-layer="fixtures">
        {plan.fittings.map((fitting,i)=>!fitting.optional && <Fitting key={i} {...fitting}/>)}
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
    <g className="measurement" data-plan-layer="openings">
      {openings.map((o,i)=><Opening key={i} opening={furnishedOpening(plan,o)} {...{layers,mirrored}}/>)}
    </g>
  </g>
})
