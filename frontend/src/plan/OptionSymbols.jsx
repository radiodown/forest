import { memo } from 'react'
import { roomFaces, facing } from '../unit/roomSurfaces.js'
import { wallPanel, cabinetRun } from './optionLayout.js'
import { isTray } from './ceilingLayout.js'

const teal='#176b77', gold='#ac650c', blue='#175e9a'
const lamps={
  tray:'우물천장',cove:'우물천장 간접조명',surface:'식탁·아일랜드 직부등',
  amber:'앰버 조명',sensor:'거울장 하부 살균 센서등',spot:'고급 다운라이트',
  fan:'힘펠 FHD3-C150P',diffuser:'I-Clean 전동 디퓨저',
}
const wallNames={entrySheet:'현관 측벽 시트판넬',entryPet:'현관 PET판넬',hall:'복도특화',living:'거실 세라믹 타일'}

function Rect({rect:[x,y,width,height],...attrs}) {
  return <rect {...{x,y,width,height}} {...attrs}/>
}

function Ceiling({item}) {
  const {x,z,kind,w,d,room}=item
  const equipment=kind==='fan'||kind==='diffuser'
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
        {equipment?<path d="M-125 -75h250m-250 75h250m-250 75h250"/>:
          kind==='amber'?<rect x={-w/2+45} y={-d/2+45} width={w-90} height={d-90} rx="20" fill="none"/>:
            <circle r="33"/>}
      </>}
  </g>
}

function CabinetSymbols({fitting:{item,rings,option,mirror},selection:s}) {
  const [kind,x,z,angle]=item
  const pos='translate('+x+' '+z+') rotate('+(angle??0)+')'
  if (kind==='wc' && s.bidet) return <g transform={pos} data-installation="bidet" fill="#e1f6f5">
    <title>아메리칸 스탠다드 · 플랫내추럴</title>
    <rect x="8" y="-190" width="640" height="380" rx="160"/>
    <path d="M158 -178v356M70 -70V70"/>
  </g>
  if (kind==='hob') return <g transform={pos}>
    {s.cooktop && <g data-installation="cooktop" fill={s.cooktop==='white'?'white':'#35454c'}>
      <title>전기쿡탑 · {({hybrid:'BEY3GSBIE',white:'BEI3ANHLBIE',black:'BEI3ASB4BIE'})[s.cooktop]}</title>
      <rect x="-310" y="-240" width="620" height="480" rx="28"/>
      <g stroke={s.cooktop==='white'?teal:'#e0eef1'} strokeWidth="17">
        <circle cx="-130" r="125"/><circle cx="135" cy="109" r="86"/><circle cx="135" cy="-109" r="86"/>
        {s.cooktop==='hybrid' && <circle cx="135" cy="109" r="51" stroke="#edaa8f"/>}
      </g>
    </g>}
    {(s.hood||s.kitchen) && <rect data-installation="hood" x="-376" y="-270" width="752" height="540"
      strokeDasharray="54 28" stroke={gold}><title>{s.hood?'힘펠 아일랜드형 후드':'주방특화 · 쿡탑 상부'}</title></rect>}
  </g>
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

export const OptionSymbols=memo(function OptionSymbols({plan,fixtures,ceiling}) {
  const s=plan.selection
  const {fridge,dishwasher,glazing,entries,air}=plan.installation
  const selected=Object.keys(s).length>0
  if (!selected && !ceiling) return null
  const walls=s.entryFinish||s.hall||s.living?roomFaces(plan):[]
  return <g data-plan-layer="option-symbols" fill="none" stroke={teal} strokeWidth="23" strokeLinejoin="round">
    {fixtures && selected && <>
      {walls.map((face,i)=>{
        const name=wallPanel(plan,face)
        if (!name) return null
        return <Rect key={i} data-installation={name} rect={facing(face,face.start,face.end-face.start,43)}
          stroke="#8a5b37" fill="#ce9a67"><title>{wallNames[name]}</title></Rect>
      })}
      {plan.fittings.map((fitting,i)=><CabinetSymbols key={i} {...{fitting,selection:s}}/>)}
      {fridge.map(({name,rect,storage},i)=><g key={i} data-installation="fridge">
        <title>{name}</title>
        <Rect rect={rect} rx="26" fill={storage?'#e9dfd1':'#d7ecf5'}/>
        {!storage && <path d={'M'+(rect[0]+rect[2]/2)+' '+(rect[1]+rect[3]/2)+'m-105 0h210m-158 -90l106 180m-106 0l106 -180'}/>}
      </g>)}
      {dishwasher && <g data-installation="dishwasher"><title>식기세척기 · {s.dishwasher.toUpperCase()}PT</title>
        <Rect rect={dishwasher.rect} fill="#d7ecf5"/>
        <g transform={'translate('+(dishwasher.rect[0]+dishwasher.rect[2]/2)+' '+(dishwasher.rect[1]+dishwasher.rect[3]/2)+')'}>
          <path d="M-190 -155h380M-130 -75v170m85 -170v170m90 -170v170m85 -170v170M-160 110h320"/>
        </g>
      </g>}
      {s.closer && entries.map((o,i)=><Rect key={i} data-installation="closer" fill={blue}
        rect={facing({...o,side:-o.side},o.hingeEnd?o.end-634:o.start+60,574,92,35)}>
        <title>현관도어 오토클로저</title></Rect>)}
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
    {ceiling && plan.installation.ceiling.map((item,i)=><Ceiling key={i} item={item}/>)}
    {ceiling && <g data-plan-layer="air-options" fill="#d7ecf5" stroke={blue}>
      {air.map(({room,model,x,z,w,d,vertical})=>{
        const span=vertical?d:w
        return <g key={room} transform={'translate('+x+' '+z+')'+(vertical?' rotate(90)':'')} data-installation="air">
          <title>{room} 천장형 에어컨 · {model}</title>
          <rect x={-span/2} y="-152" width={span} height="304" rx="32"/>
          <path d={'M'+(54-span/2)+' -62h'+(span-108)+'m'+(108-span)+' 99h'+(span-108)}/>
        </g>
      })}
    </g>}
  </g>
})
