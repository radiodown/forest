import { MapPin, RotateCcw, X } from 'lucide-react'
import { IconButton } from '../Controls.jsx'
import atlas from './finishes.json' with { type:'json' }
import details from './finishDetails.json' with { type:'json' }
import { boardDimensions, boardSize, floorTiles } from '../plan/flooring.js'
import { fridgeHeight } from '../plan/fridgeLayout.js'
import { bathFan, ovenModel } from '../plan/applianceSpecs.js'
import { openingSides } from '../plan/doors.js'
import { finishURL, finishes, floorURL, isFloor, panelURL, productName, tileSize, windowSwatches } from './finishes.js'
import { furnishedOpening } from '../plan/paidOptions.js'
import { bathroomProducts } from '../plan/bathroomLayout.js'
import { sinkSpec } from './appliances.js'

function Chip({paint:[color,kind,cell,code]}) {
  const floor=isFloor(kind), vanity=kind==='vanityStone'
  const sheet=floor?details.floors:vanity?details.panels:atlas
  const index=vanity?sheet.codes.indexOf(code):cell
  const url=floor?floorURL:vanity?panelURL:finishURL
  const count=floorTiles[kind]?4:1
  const columns=sheet.columns*count, rows=sheet.rows
  const x=(index%sheet.columns)*count/(columns-1)*100, y=Math.floor(index/sheet.columns)/(rows-1)*100
  return <i aria-hidden="true" className="unit-chip"
    style={index<0 ? {background:color} : {backgroundColor:color,backgroundImage:'url("'+url+'")',
      backgroundSize:columns*100+'% '+rows*100+'%',backgroundPosition:x+'% '+y+'%'}}/>
}

function Swatch({paint,label}) {
  const [,kind,,code]=paint
  const size=tileSize[kind]
  return <div className="unit-sample">
    <Chip paint={paint}/>
    <div><dt>{label}</dt><dd>{boardSize[kind]?code.replace(/ \d+$/,''):productName(code)}
      {boardSize[kind] && ' · '+boardDimensions(kind)}
      {size && ' · '+size.join(' × ')+' mm'}
      {kind==='oak' && ' 추정 · 품번 미정'}</dd></div>
  </div>
}

export function FinishPanel({id,plan,layout,setLayout,close,watch,currentRoom}) {
  const f=finishes(plan,layout.finishes)
  const count=Object.keys(layout.finishes??{}).length
  function choose(group,id) {
    const next={...layout.finishes}
    if (id==='basic') delete next[group]
    else next[group]=id
    setLayout({...layout,finishes:next})
  }
  return <section id={id} className="unit-panel unit-materials" aria-label="마감재 선택">
    <header>
      <h2>{plan.typeId} 마감재</h2>
      <button className="unit-reset" disabled={!count} onClick={()=>setLayout({...layout,finishes:{}})}>
        <RotateCcw size={13}/>기본 마감 복원
      </button>
      <IconButton label="마감재 닫기" text="닫기" icon={X} size={17} onClick={close}/>
    </header>
    <div className="unit-material-list">
      <p>타입별 마감재 리스트의 견본입니다. 유상 품목은 개별 비교용이며 실제 계약 조합과 다를 수 있습니다.</p>
      <FinishSchedule plan={plan} f={f} watch={watch} currentRoom={currentRoom}/>
      {f.groups.map(({id,title,room,page,items,active,installed})=>
        <section key={id} aria-label={title}>
          <div className="unit-material-heading">
            <h3>{title}</h3><small>{page}쪽</small>
            <button onClick={()=>watch(room)} aria-label={title+' 공간 보기'}><MapPin size={13}/>{room}</button>
          </div>
          {installed && <p>세대 옵션에서 선택한 마감입니다.</p>}
          {items.filter(item=>!installed || item===active).map(item=>{
            const paints=[...new Map(Object.values(item.paints).map(p=>[p[2],p])).values()]
            return <label key={item.id} data-active={active===item}>
              <input type="radio" name={id} value={item.id} checked={active===item} disabled={installed}
                onChange={()=>choose(id,item.id)}/>
              <span className="unit-chips">{paints.map(p=><Chip key={p[2]} paint={p}/>)}</span>
              <span className="unit-product">
                <strong>{item.label}</strong><small>{item.detail}</small>
              </span>
              <span className="unit-price">{item.id==='basic'?'기본':id==='floor' && item.id==='wide'?'참고':'유상'}</span>
            </label>
          })}
          {id==='floor' && <p>광폭 마루 두 색상은 옵션 카탈로그 41쪽 기준입니다. 마감표의 색상명 없는 견본은 비교용입니다.</p>}
          {id==='doors' && !installed && !layout.shown.overhead && <button className="unit-show-cabinets"
            onClick={()=>setLayout({...layout,shown:{...layout.shown,kitchen:true,overhead:true}})}>
            숨긴 주방 가구 표시
          </button>}
        </section>)}
      <p>기본 마루 규격과 시공 방향은 추정값입니다.</p>
    </div>
  </section>
}

export default function FinishSchedule({plan,selection,f=finishes(plan,selection),watch,currentRoom}) {
  const upgrades=f.groups.filter(g=>g.active.id!=='basic').map(g=>g.title)
  const {fridge,cooking,dishwasher,air}=plan.installation
  if (fridge.length) upgrades.push('빌트인 냉장고')
  if (plan.selection.entryFinish) upgrades.push('현관 방화문 측벽')
  if (f.shelf) upgrades.push('드레스룸 선반·벽 패널')
  const changed=upgrades.length>0
  const walls=new Map()
  for (const {room} of plan.rooms) {
    if (!/^(욕실|침실|알파룸|드레스룸|팬트리|주방팬트리)/.test(room) || room.includes('발코니')) continue
    const paint=f.room(room).wall
    if (!walls.has(paint[3])) walls.set(paint[3],{paint,names:new Set()})
    walls.get(paint[3]).names.add(room.replace(/^(드레스룸|팬트리) \d+$/,'$1'))
  }
  const vanity=plan.fittings.some(r=>r.item[0]==='storage' && r.item[5].startsWith('powder') &&
    !r.dressCase && r.powderStyle!=='integrated')
  const displayCase=plan.fittings.some(r=>r.dressCase)
  const dressDoor=plan.geometry.openings.some(o=>o.paired &&
    openingSides(plan,o).some(s=>s.room.includes('드레스룸')))
  const rows=[
    ['바닥 마감',f.wood],['공통 천장',f.ceiling],['침실·욕실 문',f.roomDoor],
    ['실내 걸레받이 · PVC 시트',f.room('거실').skirt],
    ...(plan.rooms.some(r=>r.room==='다용도실')?[['다용도실 터닝도어 DF180',f.turningDoor]]:[]),
    ...windowSwatches(plan,f),
    ['현관 바닥',f.room('현관').floor],['현관 디딤판 · 걸레받이',f.natural],
    ['현관 벽',f.room('현관').wall],[plan.selection.hall?'복도 시트 패널 · PVC':'복도 벽',f.hallWall],
    ...(plan.selection.entryFinish?[['현관 방화문 측벽',f.trim]]:[]),
    ...(plan.selection.hall||plan.selection.entryFinish && plan.spec?.terraces?[['신발장 쪽 패널 · PET',f.cabinet]]:[]),
    ...(plan.selection.hall && f.pantry[3]!==f.cabinet[3]?[['팬트리 쪽 패널 · PET',f.pantry]]:[]),
    ['거실 벽',f.room('거실').wall],['거실 아트월',f.art],['소파 뒷벽',f.sofaWall],
    ['신발장 · 붙박이장 도어 · PET',f.cabinet],['현관·복도 팬트리 문 · PET',f.pantry],
    ...(dressDoor?[['드레스룸 양개문 · PET · 추정',f.cabinet]]:[]),
    ['팬트리 내부 선반 · PVC 시트',f.rack],
    ...(plan.fittings.some(r=>r.item[0]==='storage' && r.item[5].startsWith('dress') && !['dress','dress4'].includes(r.option))?
      [['일반 드레스룸 선반 · PVC 시트',f.rack]]:[]),
    ...(plan.geometry.openings.some(o=>furnishedOpening(plan,o).pantry)?
      [[plan.key==='84A'?'팬트리 3 양개문 · PET':'주방 특화 팬트리 문 · PET',f.kitchenPantry]]:[]),
    ...(f.shelf?[['특화 드레스룸 선반',f.shelf],['특화 드레스룸 벽 패널',f.backing]]:[]),
    ...(vanity?[['화장대 상판',f.vanityTop],['화장대 전면 · PET',f.vanityFront]]:[]),
    ...(displayCase?[['파우더룸 유리 장식장 상판 · 추정',f.shelf]]:[]),
    ['주방 상판',f.top],['주방 벽',f.splash],['주방 상부장 도어',f.upperDoor],['주방 하부장 도어',f.lowerDoor],
    ...(plan.fittings.some(({item})=>item[5]==='tall') || fridge.some(m=>m.name==='키큰장')?[['주방 키큰장',f.tall]]:[]),
    ...(plan.fittings.some(r=>r.bay)?[['냉장고장',f.lower]]:[]),
    ...(plan.fittings.some(r=>r.display)?[['주방 장식장 상판 · 뒷벽',f.displayStone]]:[]),
    ['주방 후드 · 금속',f.hood],
    ...(fridge.length?[['빌트인 냉장고 도어',f.fridgeDoor]]:[]),
    ...(fridge.some(m=>m.doors===4)?[['4도어 냉장고 우측 상단',f.fridgeWindow]]:[]),
    ['욕실 바닥',f.bathTile],
    ...Array.from(walls.values(),({names,paint})=>[[...names].join(' · ')+' 벽',paint]),
    ['발코니 바닥',f.room('발코니').floor],['발코니 벽 · 천장',f.room('발코니').wall],
    ['발코니 걸레받이 · 도장',f.room('발코니').skirt],
  ]
  const bath=currentRoom?.startsWith('욕실') && bathroomProducts(plan,currentRoom)
  const storage=currentRoom?.match(/팬트리|드레스룸/)?.[0]
  const powder=vanity && currentRoom?.startsWith('파우더룸')
  const local=([name])=>powder?/^(화장대|파우더룸)/.test(name):storage && name.includes(storage)
  const priority=([name])=>name.includes('선반')?2:name.includes('벽 패널')?1:0
  const swatches=items=><dl>{items.map(([label,paint])=><Swatch key={label} {...{label,paint}}/>)}</dl>
  if (bath) {
    const priority=([name])=>name==='욕실 바닥'?2:name.includes(currentRoom)?1:0
    rows.sort((a,b)=>priority(b)-priority(a))
  }
  const sinks=plan.fittings.filter(({item})=>item[0]==='sink').map(({item})=>sinkSpec(plan.key,item,plan.selection))
  return <details className="unit-finishes">
    <summary>{watch?'전체 견본 · 품번 · 규격 보기':plan.typeId+(changed?' 선택한':' 기본시공')+' 마감재 보기'}</summary>
    {powder && <>
      {swatches(rows.filter(local))}
      {plan.key==='113' && <p>113 전시 세대는 멀티룸형의 입식 화장대입니다. 마감표 7쪽에는 천연석의 세부 품번이 없습니다.</p>}
      {displayCase && <p>파우더형 유리 장식장 상판은 별도 사양이 없어 특화 드레스룸 선반 마감으로 표현했습니다.</p>}
    </>}
    {storage && <>
      {swatches(rows.filter(local).sort((a,b)=>priority(b)-priority(a)))}
      <p>선반 품번은 표면 시트 기준입니다. 지지대의 색과 치수는 전시 세대를 참고한 추정값입니다.</p>
    </>}
    {changed && <p>유상 마감 적용 부위는 {upgrades.join(', ')}입니다.</p>}
    {watch && <div className="unit-bath-links">
      {plan.rooms.filter(r=>r.room.startsWith('욕실')).map(({room})=>
        <button key={room} aria-pressed={room===currentRoom} onClick={()=>watch(room)}><MapPin size={13}/>{room}</button>)}
    </div>}
    {bath && <p><strong>{currentRoom} 설비</strong><br/>
      {bath.basin} · 수전 GL-9013 CR<br/>
      양변기 · {bath.toilet}<br/>{bath.holder}
      {bath.cleaner && <><br/>청소용 수전 DL-105 S</>}
      {plan.selection.lightBath && <><br/>거울장 하부 센서등 ICD-H-1754 (유상)</>}
    </p>}
    <p>침실·욕실 문 손잡이 · 동성산업 TP147<br/>현관문 · HDC 개선형</p>
    {plan.expanded && <p><strong>기본 PVC 이중창 손잡이</strong><br/>
      거실 내창 · 이노베이션 HL / 외창 · 이노베이션 HM<br/>
      침실 내창 · 이노베이션 HM / 외창 · 프레임 핸들<br/>
      주방과 다용도실 등의 손잡이는 사진을 참고한 예시입니다.
    </p>}
    {plan.geometry.openings.some(o=>o.kind==='glass' && !o.exterior) &&
      <p>발코니 분합창은 창마다 손잡이를 한 곳에 표시합니다.</p>}
    {plan.selection.windows && <p>외부창호 · profine KPS88 · {plan.selection.windows==='living'?'거실':'지정 위치 전체'}<br/>
      해당 창에는 실내 쪽 레버 한 개를 표시합니다.</p>}
    <p>기본 창호의 PVC 시트는 실내 쪽 마감입니다.
      {plan.expanded && ' 발코니·다용도실 단창은 시트 품번이 없어 무늬 없는 밝은 PVC로 표현했습니다.'}</p>
    <p>타일은 화면의 가로 × 세로 방향으로 표기합니다.</p>
    {swatches(rows.filter(row=>!local(row)))}
    {fridge.length>0 && <p><strong>LG전자 오브제컬렉션</strong> · 폭 × 높이 × 깊이<br/>
      {fridge.map(({name,title,width,depth,storage})=><span key={name}>
        {storage?'냉장고장 · '+name:<>{title} · {name}<br/>{width} × {fridgeHeight} × {depth} mm</>}<br/>
      </span>)}
    </p>}
    {fridge.some(m=>m.scaled) && <p>옵션용 칸막이 치수가 없어 도면과 3D에서는 제품 폭을 줄여 표시했습니다.</p>}
    {cooking?.hob && <p><strong>LG {cooking.hob.model}</strong> · {cooking.hob.label}<br/>
      {cooking.hob.detail}<br/>상판 약 {cooking.hob.width} × {cooking.hob.depth} mm · 동급 제품 기준<br/>
      하부 전기오븐 · 삼성 {ovenModel} · 36 L</p>}
    {cooking?.hood && <p>독립형 렌지후드 · 힘펠 HOOD-I · {f.hood[3]}<br/>분리형 필터 2개 · 양측 조명</p>}
    {dishwasher && <p><strong>LG {dishwasher.model}</strong> · 식기세척기 14인용<br/>
      {dishwasher.dry}<br/>598 × 815 × 573 mm · 도어는 하부장과 같은 마감</p>}
    {air.length>0 && <p><strong>LG 휘센 시스템 에어컨</strong> · {air[0].premium?'고급형 이중 날개':'일반형'}
      {air[0].purifier?' · 공기청정':''}<br/>
      {air.map(({room,model})=><span key={room}>{room} · {model}<br/></span>)}
      실내기 그릴 크기와 표시창 숫자는 예시입니다.</p>}
    {plan.selection.ventilation && <p>각실제어 환기시스템 · HDC랩스 I-Clean 전동 디퓨저</p>}
    {plan.selection.curtains && <p>전동커튼 · {plan.selection.curtains==='full'?'전실':'거실·안방'}<br/>한쪽 구동부와 양방향 레일 · 원단 미포함</p>}
    {plan.selection.closer && <p>현관도어 오토클로저 · 상부 개폐기<br/>380 × 50 × 55 mm</p>}
    {plan.selection.fan && <p>욕실팬 · 힘펠 휴젠뜨 3 {bathFan.model}<br/>{bathFan.width} × {bathFan.depth} mm · 무드 조명과 원형 송풍구</p>}
    {!bath && plan.selection.bidet && <p>일체형 비데 · 아메리칸 스탠다드 플랫내추럴</p>}
    {!bath && plan.selection.lightBath && <p>욕실 거울장 하부 센서등 · HDC랩스 ICD-H-1754</p>}
    {sinks.map(({bowl,tap})=><p key={bowl}>{bowl==='CANOVA 540'?'아일랜드 보조':'주방'} 싱크볼 {bowl} · 수전 {tap}</p>)}
    <p>색상과 무늬는 마감표 견본을 기준으로 표현했습니다. 문 시트 결 방향, 손잡이와 유리 치수, 기본 마루 규격, 줄눈 방향, 조명 위치와 가구 치수는 실제 시공과 다를 수 있습니다.</p>
  </details>
}
