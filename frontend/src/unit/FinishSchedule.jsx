import { MapPin, RotateCcw, X } from 'lucide-react'
import { IconButton } from '../Controls.jsx'
import atlas from './finishes.json' with { type:'json' }
import { finishes, productName, tileSize } from './finishes.js'
import { sinkSpec } from './appliances.js'

function Chip({paint:[color,,index]}) {
  const {columns,rows}=atlas
  const x=(index%columns)/(columns-1)*100, y=Math.floor(index/columns)/(rows-1)*100
  return <i aria-hidden="true" className="unit-chip"
    style={index<0 ? {background:color} : {backgroundColor:color,backgroundSize:columns*100+'% '+rows*100+'%',backgroundPosition:x+'% '+y+'%'}}/>
}

function Swatch({paint,label}) {
  const [,kind,,code]=paint
  const size=tileSize[kind]
  return <div className="unit-sample">
    <Chip paint={paint}/>
    <div><dt>{label}</dt><dd>{kind==='oak'||kind==='wideOak'?code.replace(/ \d+$/,'')+' · 지정 색상 및 패턴':productName(code)}
      {size && ' · '+size.join(' × ')+' mm'}</dd></div>
  </div>
}

export function FinishPanel({plan,layout,setLayout,close,watch,currentRoom}) {
  const f=finishes(plan,layout.finishes)
  const count=Object.keys(layout.finishes??{}).length
  function choose(group,id) {
    const next={...layout.finishes}
    if (id==='basic') delete next[group]
    else next[group]=id
    setLayout({...layout,finishes:next})
  }
  return <section id="unit-materials" className="unit-panel unit-materials" aria-label="마감재 선택">
    <header>
      <h2>{plan.typeId} 마감재</h2>
      <button className="unit-reset" disabled={!count} onClick={()=>setLayout({...layout,finishes:{}})}>
        <RotateCcw size={13}/>기본 마감 복원
      </button>
      <IconButton label="마감재 닫기" icon={X} size={17} onClick={close}/>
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
              <span className="unit-price">{item.id==='basic'?'기본':'유상'}</span>
            </label>
          })}
          {id==='doors' && !installed && !layout.shown.overhead && <button className="unit-show-cabinets"
            onClick={()=>setLayout({...layout,shown:{...layout.shown,kitchen:true,overhead:true}})}>
            숨긴 주방 가구 표시
          </button>}
        </section>)}
      <p>마루 폭과 패널 분할, 줄눈 방향은 예시입니다.</p>
    </div>
  </section>
}

export default function FinishSchedule({plan,selection,f=finishes(plan,selection),watch,currentRoom}) {
  const upgrades=f.groups.filter(g=>g.active.id!=='basic').map(g=>g.title)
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
  const rows=[
    ['바닥 마감',f.wood],['공통 천장',f.ceiling],['방문 · 걸레받이',f.trim],['창호 안쪽',f.window],
    ['현관 바닥',f.room('현관').floor],['현관 디딤판 · 걸레받이',f.natural],
    ['현관 벽',f.room('현관').wall],['복도 벽',f.hallWall],
    ...(plan.selection.entryFinish?[['현관 방화문 측벽',f.trim]]:[]),
    ...(plan.selection.hall||plan.selection.entryFinish && plan.spec?.terraces?[['특화 PET판넬',f.cabinet]]:[]),
    ['거실 벽',f.room('거실').wall],['거실 아트월',f.art],['소파 뒷벽',f.sofaWall],
    ['현관 신발장',f.cabinet],['팬트리 문',f.pantry],
    ...(f.shelf?[['특화 드레스룸 선반',f.shelf],['특화 드레스룸 벽 패널',f.backing]]:[]),
    ['주방 상판',f.top],['주방 벽',f.splash],['주방 상부장 도어',f.upperDoor],['주방 하부장 도어',f.lowerDoor],
    ...(plan.fittings.some(({item})=>item[5]==='tall')?[['주방 키큰장',f.tall]]:[]),
    ...(plan.fittings.some(r=>r.display)?[['주방 장식장 상판 · 뒷벽',f.displayStone]]:[]),
    ['욕실 바닥',f.bathTile],
    ...Array.from(walls.values(),({names,paint})=>[[...names].join(' · ')+' 벽',paint]),
    ['발코니 바닥',f.room('발코니').floor],['발코니 벽 · 천장',f.room('발코니').wall],
    ['발코니 걸레받이',f.room('발코니').skirt],
  ]
  if (currentRoom?.startsWith('욕실')) {
    const priority=([name])=>name==='욕실 바닥'?2:name.includes(currentRoom)?1:0
    rows.sort((a,b)=>priority(b)-priority(a))
  }
  const sinks=plan.fittings.filter(({item})=>item[0]==='sink').map(({item})=>sinkSpec(plan.key,item,plan.selection))
  return <details className="unit-finishes">
    <summary>{watch?'전체 견본 · 품번 · 규격 보기':plan.typeId+(changed?' 선택한':' 기본시공')+' 마감재 보기'}</summary>
    {changed && <p>유상 마감 적용 부위는 {upgrades.join(', ')}입니다.</p>}
    {watch && <div className="unit-bath-links">
      {plan.rooms.filter(r=>r.room.startsWith('욕실')).map(({room})=>
        <button key={room} aria-pressed={room===currentRoom} onClick={()=>watch(room)}><MapPin size={13}/>{room}</button>)}
    </div>}
    <p>타일은 화면의 가로 × 세로 방향으로 표기합니다.</p>
    <dl>{rows.map(([label,paint])=><Swatch key={label} {...{label,paint}}/>)}</dl>
    {plan.installation.fridge.length>0 && <p>빌트인 냉장고 · {plan.installation.fridge.map(m=>m.name).join(' + ')}</p>}
    {plan.installation.fridge.some(m=>m.scaled) && <p>가전 선택 후 칸막이 상세 치수가 없어 기본 도면의 개구부 폭에 맞춘 예시입니다.</p>}
    {plan.selection.dishwasher && <p>식기세척기 · LG {plan.selection.dishwasher.toUpperCase()}PT · 하부장 동일 마감</p>}
    {plan.selection.windows && <p>외부창호 · profine KPS88 · {plan.selection.windows==='living'?'거실':'지정 위치 전체'}</p>}
    {plan.selection.fan && <p>욕실팬 · 힘펠 FHD3-C150P</p>}
    {plan.selection.bidet && <p>일체형 비데 · 아메리칸 스탠다드 플랫내추럴</p>}
    {sinks.map(({bowl,tap})=><p key={bowl}>{bowl==='CANOVA 540'?'아일랜드 보조':'주방'} 싱크볼 {bowl} · 수전 {tap}</p>)}
    <p>색상과 무늬는 자료의 견본을 반복해 표현했습니다. 마루 폭, 줄눈 방향, 조명 위치와 가구 치수는 추정값이며 실제 시공 제품과 다를 수 있습니다.</p>
  </details>
}
