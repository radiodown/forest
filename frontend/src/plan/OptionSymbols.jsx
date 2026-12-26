import { memo } from 'react'
import { roomFaces, facing } from '../unit/roomSurfaces.js'
import { wallPanel, cabinetRun } from './optionLayout.js'
import { bathFan, entryDrive } from './applianceSpecs.js'
import { isTray } from './ceilingLayout.js'

const teal='#176b77', gold='#ac650c', blue='#175e9a'
const lamps={
  tray:'우물천장',cove:'우물천장 간접조명',surface:'식탁·아일랜드 직부등',
  amber:'앰버 조명',sensor:'거울장 하부 살균 센서등',spot:'고급 다운라이트',
  fan:'힘펠 '+bathFan.model,diffuser:'I-Clean 전동 디퓨저',
}
const wallNames={entrySheet:'현관 측벽 시트판넬',entryPet:'현관 PET판넬',hall:'복도특화',living:'거실 세라믹 타일'}

function Rect({rect:[x,y,width,height],...attrs}) {
  return <rect {...{x,y,width,height}} {...attrs}/>
}

function Ceiling({item,mirrored}) {
  const {x,z,kind,w,d,room}=item
  const equipment=kind==='diffuser'
  if (kind==='fan') return <g data-installation="fan" stroke={teal} fill="#dbf2f1" strokeWidth="16"
    transform={'translate('+x+' '+z+') rotate('+(d>w?90:0)+') scale('+(mirrored?-1:1)+' 1)'}>
    <title>{room} · {lamps.fan}</title>
    <rect x={-bathFan.width/2} y={-bathFan.depth/2} width={bathFan.width} height={bathFan.depth} rx="18"/>
    <rect x="-207" y="-122" width="414" height="244" rx="122"/>
    <circle cx="108" r="55" fill={teal}/>
  </g>
  if (isTray(item)) return <rect data-installation={kind} x={x-w/2} y={z-d/2} width={w} height={d}
    stroke={kind==='tray'?'#79818b':gold} strokeWidth={kind==='tray'?16:26} strokeDasharray="92 46">
    <title>{room} · {lamps[kind]} · 약 {w.toLocaleString()} × {d.toLocaleString()} mm (추정)</title>
  </rect>
  return <g transform={'translate('+x+' '+z+')'} data-installation={kind}
    stroke={equipment?teal:gold} strokeWidth="22" fill={equipment?'#dbf2f1':'#fff2bf'}>
    <title>{room} · {lamps[kind]}</title>
    {kind==='spot'||kind==='surface'||kind==='diffuser'?<>
        <circle r={equipment?85:68}/>
        {(equipment || kind==='surface') && <circle r="40"/>}
      </>:<>
        <rect x={-w/2} y={-d/2} width={w} height={d} rx="30" fillOpacity=".47"/>
        {kind==='amber'?<rect x={-w/2+45} y={-d/2+45} width={w-90} height={d-90} rx="20" fill="none"/>:
            <circle r="33"/>}
      </>}
  </g>
}

function CookingSymbol({cooking,style}) {
  const {x,z,vertical,side,right,hob,hood}=cooking
  const axes=vertical?[0,right,side,0]:[right,0,0,side]
  const white=style==='white',hybrid=style==='hybrid'
  return <g transform={'matrix('+[...axes,x,z].join(' ')+')'}>
    {hob && <g data-installation="cooktop" fill={white?'white':'#35454c'}>
      <title>전기쿡탑 · {hob.model} · {hob.label}</title>
      <rect x={-hob.width/2} y={-hob.depth/2} width={hob.width} height={hob.depth} rx="12"/>
      <g stroke={white?teal:'#e0eef1'} strokeWidth="16">
        {hybrid?<circle cx="-150" cy="-134" r="79" stroke="#edaa8f"/>:
          <path d="M-229 -134h158m-79 -79v158"/>}
        <path d="M-241 79h182m-91 -91v182M16 -22h218m-109 -109v218"/>
        {white && <path d="M-285 181h570" strokeWidth="8"/>}
        <path d={'M'+(hybrid?10:-104)+' 222h220'} strokeDasharray="20 10"/>
      </g>
    </g>}
    {hood && <rect data-installation="hood" x={-hood.width/2} y={-hood.depth/2} width={hood.width} height={hood.depth}
      strokeDasharray="54 28" stroke={gold}><title>힘펠 HOOD-I · 독립형 렌지후드</title></rect>}
  </g>
}

function DishwasherSymbol({unit:{model,rect,run:{side,vertical}}}) {
  const [x,z,w,d]=rect
  const angle=(vertical?-90:0)+(side<0?180:0)
  return <g data-installation="dishwasher">
    <title>식기세척기 · {model}</title>
    <Rect rect={rect} fill="#d7ecf5"/>
    <g transform={'translate('+(x+w/2)+' '+(z+d/2)+') rotate('+angle+')'}>
      <path d="M-190 -155h380M-130 -75v170m85 -170v170m90 -170v170m85 -170v170M-160 110h320"/>
      <path d="M-280 232h560" strokeWidth="28"/>
    </g>
  </g>
}

function CabinetSymbols({fitting:{item,rings,option,mirror},selection:s,cooking}) {
  const [kind,x,z,angle]=item
  const pos='translate('+x+' '+z+') rotate('+(angle??0)+')'
  if (kind==='wc' && s.bidet) return <g transform={pos} data-installation="bidet" fill="#e1f6f5">
    <title>아메리칸 스탠다드 · 플랫내추럴</title>
    <rect x="8" y="-190" width="640" height="380" rx="160"/>
    <path d="M158 -178v356M70 -70V70"/>
  </g>
  if (kind==='hob' && cooking) return <CookingSymbol cooking={cooking} style={s.cooktop}/>
  if (kind==='sink' && (s.tap||s.bowl)) return <g transform={pos} data-installation="sink">
    {s.bowl && <rect x="-432" y="-215" width="864" height="430" rx="12" fill="#edf8fb"><title>리젠스 LQCR 9545</title></rect>}
    <path stroke={s.tap?teal:'#808c94'} d="M0 -257V-38h110" strokeWidth="44">
      <title>{s.tap?'Nobili MANIA':'기본 수전'}</title>
    </path>
  </g>
  if (kind==='counter' && s.worktop) return <polygon points={rings[0].join(' ')} stroke={teal}
    data-installation="worktop" strokeWidth="30"><title>주방 {s.worktop==='ceramic'?'세라믹':'엔지니어드 스톤'}</title></polygon>
  if (kind!=='storage') return
  const id=item[5]
  if (mirror) return <Rect rect={mirror} stroke={blue} strokeWidth="42" data-installation="mirror">
    <title>붙박이장 측면 거울</title></Rect>
  if ((option==='dress'||option==='dress4') && id.startsWith('dress') && item[6]!=='low') {
    const run=cabinetRun(rings[0],item[6])
    return <Rect rect={facing({...run,axis:run.face,side:-run.side},run.start,run.length,52)}
      stroke={gold} data-installation="shelf"><title>드레스룸 조명 선반</title></Rect>
  }
}

function FridgeSymbol({bay:{vertical,reverse},unit:{rect,name,title,columns,storage,windowColumn}}) {
  const [x,z,w,d]=rect
  const axis=vertical?(reverse?x+w:x):(reverse?z:z+d)
  const face={vertical,axis,side:vertical===reverse?-1:1}
  const span=(vertical?d:w)/columns
  return <g data-installation="fridge">
    <title>{storage?name:title+' · '+name}</title>
    <Rect rect={rect} rx="26" fill={storage?'#e9dfd1':'#d7ecf5'}/>
    {!storage && <>
      <path d={'M'+(x+w/2)+' '+(z+d/2)+'m-105 0h210m-158 -90l106 180m-106 0l106 -180'}/>
      {Array.from({length:columns},(_,i)=><Rect key={i}
        rect={facing(face,(vertical?z:x)+i*span+12,span-24,48)}
        fill={i===windowColumn?'#344751':'#ecded6'}/>)}
    </>}
  </g>
}

export const OptionSymbols=memo(function OptionSymbols({plan,fixtures,ceiling}) {
  const s=plan.selection
  const {fridge,cooking,dishwasher,glazing,entries,air}=plan.installation
  const selected=Object.keys(s).length>0
  if (!selected && !ceiling) return null
  const walls=s.entryFinish||s.hall||s.living?roomFaces(plan):[]
  const bay=fridge.length?plan.fittings.find(f=>f.bay).bay:null
  return <g data-plan-layer="option-symbols" fill="none" stroke={teal} strokeWidth="23" strokeLinejoin="round">
    {fixtures && selected && <>
      {walls.map((face,i)=>{
        const name=wallPanel(plan,face)
        if (!name) return null
        return <Rect key={i} data-installation={name} rect={facing(face,face.start,face.end-face.start,43)}
          stroke="#8a5b37" fill="#ce9a67"><title>{wallNames[name]}</title></Rect>
      })}
      {plan.fittings.map((fitting,i)=><CabinetSymbols key={i} {...{fitting,selection:s,cooking}}/>)}
      {fridge.map(unit=><FridgeSymbol key={unit.name} {...{unit,bay}}/>)}
      {dishwasher && <DishwasherSymbol unit={dishwasher}/>}
      {s.closer && entries.map((o,i)=>{
        const {edge,motor}=entryDrive(o)
        return <g key={i} data-installation="closer" fill={blue}>
          <title>현관도어 오토클로저</title>
          <Rect rect={facing(edge,edge.start,574,26,48)}/>
          <Rect rect={facing(motor,motor.start,380,55,35)}/>
        </g>
      })}
      {glazing.map(({opening:o,side,upgrade,track},i)=><g key={i}>
        {upgrade && <Rect rect={facing({...o,side},o.start,o.end-o.start,76,-38)}
          data-installation="windows" fill={blue} stroke={blue}><title>프로파인 KPS88 창호</title></Rect>}
        {track && <g data-installation="curtains">
          <title>전동커튼 레일·구동부</title>
          <Rect rect={facing({...o,side},o.start,o.end-o.start,32,o.depth/2+88)}/>
          <Rect rect={facing({...o,side},o.start,112,95,o.depth/2+60)} fill={teal}/>
        </g>}
      </g>)}
    </>}
    {ceiling && plan.installation.ceiling.map((item,i)=><Ceiling key={i} item={item} mirrored={plan.mirrored}/>)}
    {ceiling && <g data-plan-layer="air-options" fill="#d7ecf5" stroke={blue}>
      {air.map(({room,model,x,z,w,d,vertical,premium,purifier})=>{
        const span=vertical?d:w,depth=vertical?w:d
        return <g key={room} transform={'translate('+x+' '+z+')'+(vertical?' rotate(90)':'')+(plan.mirrored?' scale(-1 1)':'')} data-installation="air">
          <title>{room} 천장형 에어컨 · {model}{purifier?' · 공기청정':''}</title>
          <rect x={-span/2} y={-depth/2} width={span} height={depth} rx="32"/>
          <rect x={90-span/2} y="-190" width={span-180} height="110" rx="15"/>
          {premium && <path d={'M'+(90-span/2)+' -135h'+(span-180)}/>}
          {[58,110,162].map(y=><path key={y} d={'M'+(90-span/2)+' '+y+'h'+(span-180)}/>)}
          {purifier && <circle cx={span/2-45} cy="-103" r="19" fill={teal}/>}
        </g>
      })}
    </g>}
  </g>
})
