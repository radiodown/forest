import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUpFromLine, DoorOpen, EthernetPort, Grid2X2, MoveDiagonal2, Phone, Pipette,
  Refrigerator, TableProperties, Tv, Zap,
  ArrowLeftRight, BrickWall, DraftingCompass, Hand, Info,
  Ruler, Sofa, SquareDashed, Trash2, Type, Undo2,
} from 'lucide-react'
import { areaBasis } from './exclusiveArea.js'
import { OptionSymbols } from './OptionSymbols.jsx'
import { drawingDatum } from './drawingDatum.js'
import { usePlan } from './usePlan.js'
import { ZoomControls } from '../ZoomControls.jsx'
import { planStep } from '../zoom.js'
import { BalconyChoice, Dialog, IconButton } from '../Controls.jsx'
import { LayerMenu, LayerToggle } from '../LayerMenu.jsx'
import { PaidButton, PaidPanel } from '../PaidOptions.jsx'
import { Dimensions, Measurement, RoomNames, ShaftLayer, Socket } from './Annotations.jsx'
import { AreaInfo, AreaSummary, ExclusiveLayer } from './AreaControls.jsx'
import { RoomReport } from './RoomReport.jsx'
import { SocketLayer } from './SocketLayer.jsx'
import { serviceOverlay } from './floorRegions.js'
import { CadPlan } from './CadPlan.jsx'
import { OpeningSymbols, TracedPlan } from './TracedPlan.jsx'
import { defaultLayers, distance, format, visibleSymbols } from './model.js'
import { useDrawing } from './useDrawing.js'
import './plan.css'

function hasOriginal(plan) {
  return !plan.selection.wardrobeMove && !Object.keys(plan.paid).length &&
    (plan.expanded || !['84B', '171', '197'].includes(plan.key))
}

const electrical = {
  revised: ['수정 콘센트', null, '수정 설치 예정 위치 · 세부 사양 미표기'],
  outlets: ['콘센트 박스', null, '전원과 랜·TV·전화 단자를 조합한 통합형 배선기구'],
  equipment: ['기타 전기 기호', null, '비데·보일러·세탁기·냉장고·후드 및 일반 콘센트'],
  panel: ['세대분전반', Zap], data: ['인터넷·랜', EthernetPort], tv: ['TV', Tv], phone: ['전화', Phone],
  appliances: ['가전 전용', Refrigerator], heights: ['설치 높이', ArrowUpFromLine, 'H 높이 mm · 구도면 기준'],
}
const architectural = {
  labels: ['공간 이름', Type], roomAreas: ['공간별 면적', SquareDashed, '벽 안쪽 추정 면적 · ㎡와 평'],
  roomSizes: ['내부 치수', MoveDiagonal2, '최대 가로 × 세로 mm · 추정'],
  dimensions: ['치수선', ArrowLeftRight], fixtures: ['가구·설비', Sofa], structure: ['벽체 구분', BrickWall, '색상 범례는 도면 기준 및 면적에서 확인할 수 있습니다'],
  ceiling: ['우물천장·조명·천장 설비', Grid2X2, '우물천장은 회색 점선, 선택 조명은 황색, 환기와 욕실팬은 청록색, 에어컨은 청색 · 위치 추정'],
  windows: ['창호 크기·방향', Grid2X2, '폭 × 높이 mm · 하단은 창짝 폭 추정'],
  swings: ['문 개폐 반경', DoorOpen, 'R 반경 mm · 여닫이문 추정'],
  shafts: ['배관·설비 공간', Pipette, 'PS 배관 · TPS/EPS 통신·전기 · 빗금은 용도 미확인'],
  exclusive: ['전용면적 경계', SquareDashed, '기본형 외벽 내부선 추정 · 발코니 산입분 별도'],
  service: ['서비스 면적', SquareDashed], original: ['건축 원도', DraftingCompass],
}
function LayerPanel({ layers, setLayers, plan, showReport }) {
  const { expanded } = plan
  const counts = Object.fromEntries(Object.keys(electrical).map(key =>
    [key, visibleSymbols({ [key]: true },plan.electrical).length]))
  function buttons(group) {
    return Object.entries(group).map(([key, [name, Icon, note]]) => {
      const locked = hasOriginal(plan) && layers.original && ['fixtures', 'structure', 'windows', 'swings','ceiling'].includes(key)
      const disabled = Boolean(key === 'structure' && !expanded && plan.spec) || locked ||
        (!expanded && key in electrical) || (key === 'original' && !hasOriginal(plan))
      const enabled = layers[key] && !disabled
      return <LayerToggle key={key} {...{name,enabled,disabled}}
        title={locked ? '건축 원도를 끄면 변경할 수 있습니다' :
          key==='original' && disabled && expanded ? '배치 옵션을 초기화하면 건축 원도를 볼 수 있습니다' :
          disabled ? '확장형 도면에서만 확인할 수 있습니다' :
            [name + (enabled ? ' 숨기기' : ' 표시'), note].filter(Boolean).join('\n')}
        onClick={() => setLayers({ ...layers, [key]: !layers[key] })}>
        {Icon ? <Icon size={17} className={'layer-' + key} /> :
          <svg width="18" height="18" viewBox="-10 -10 20 20"><Socket type={key} /></svg>}
        {name}{expanded && !!counts[key] && <small>{counts[key]}</small>}
      </LayerToggle>
    })
  }
  return <>
    <button className="report-link" onClick={showReport}><TableProperties size={17} />공간별 면적·수량</button>
    <div className="layer-section">전기·통신 {!plan.electrical ? '· 자료 없음' : expanded ? '· 위치 수' : '· 확장형만 제공'}</div>
    {expanded && plan.electrical && buttons(electrical)}
    <div className="layer-section">공간·건축{hasOriginal(plan) && layers.original && ' · 원도를 끄면 잠금 해제'}</div>
    {buttons(architectural)}
  </>
}

function ServiceLayer({ plan }) {
  const {kept,limitsPath,floor}=serviceOverlay(plan)
  return <g aria-label="서비스 면적 구역" data-plan-layer="service" pointerEvents="none" fillRule="evenodd">
    <path d={kept} fill="#009576" fillOpacity=".3"/>
    {floor && <>
      <clipPath id="service-floor"><path d={floor} clipRule="evenodd"/></clipPath>
      <path d={limitsPath} fill="#1973cb" fillOpacity=".3" clipPath="url(#service-floor)"/>
    </>}
  </g>
}

function SourceInfo({ unit, basis, floorAreas, expanded, plan, address, wall, onClose }) {
  const { typeId, spec } = plan
  return <Dialog title={address+' '+typeId+' · 도면 기준'} onClose={onClose}>
    <div className="plan-info">
      <AreaInfo {...{basis, floorAreas, plan}}/>
      <h3>도면 출처</h3>
      {!hasOriginal(plan) && expanded && <p>옵션 도면을 참고해 벽, 문과 가구를 배치하고 공간별 면적을 다시 계산했습니다. 전기 기호는 기본 설치 예정도의 위치를 사용합니다. ‘옵션’에서 ‘선택 초기화’를 누르면 건축 원도를 켤 수 있습니다.</p>}
      <p>{wall && expanded ? <>동별 건축도 {wall.page}쪽에서 기준 벽과 위치가 맞는 구간의 두께를 반영했습니다. {wall.note} 건축 원도에서 해당 층의 벽선을 볼 수 있습니다.</> : '타입 기준 벽선을 사용 중입니다.'}</p>
      <p>분양 동호표에 따라 세대를 구분하고 동별 건축도의 거실과 안방 배치에 맞춰 기준 도면을 적용했습니다. 좌우는 타입 기준도와 비교해 {plan.mirrored ? '반전했습니다.' : '같습니다.'} 층별 마감과 세부 시공 차이는 미확인입니다.</p>
      {spec ? <>
        <p>기본 화면은 벽과 가구를 단순화한 평면입니다. 건축 원도를 켜면 확장형은 동별 건축도 {spec.source}의 세부선과 층별 주요 벽선이 표시됩니다. 굵은 선은 주요 벽으로 추정하며 구조 여부와 철거 가능성을 판단할 수 없습니다.</p>
        {plan.key === '197' && <p>210동 PH3은 건축도에 198㎡형으로 적혀 있습니다. 213동 PH3 및 분양 세대정보와 대조해 197-P로 연결했습니다.</p>}
        <p>{plan.key === '197' ? '비확장형 원도가 없어 192-P의 공통 구간에서 발코니와 주방 벽을 추정했습니다. 침실 4 옆 발코니는 분양 평면도의 점선을 참고해 추정했습니다.' :
          plan.key === '171' ? '비확장형은 171 구도면을 참고해 발코니 경계와 주방 벽을 재구성했습니다.' :
          '비확장형은 타입별 기본형 도면을 사용했습니다.'} 면적은 벽과 창틀 안쪽의 바닥 윤곽을 따릅니다. 문턱은 문 중심선에서 나누고 개방된 공간의 경계는 추정했습니다. 문 반경은 추정치입니다.</p>
        {spec.terraces && <p>옥외 테라스는 총 면적 및 서비스 면적 집계에서 제외했습니다.</p>}
        <p>{plan.electrical ? '수정 설치 예정도에서 판독한 기호를 표시합니다. 전기 구성과 설치 높이는 84B 구도면 범례를 참조한 추정치입니다.' : '수정 콘센트 설치 예정도가 없어 전기 위치와 수량을 제공하지 않습니다.'}</p>
      </> : <>
      <p>건축도 A2-1603과 구조도 S2-1603, 84B 단위세대 구조도 S1-0104를 바탕으로 재구성했습니다. 가로 10,675 mm, 세로 15,500 mm는 외곽 치수선 사이 거리입니다. 레이어에서 건축 원도를 켜면 PDF에서 추출한 벽체·창호·설비 선을 볼 수 있습니다.</p></>}
      <h3>공고 면적</h3>
      {unit?.contractArea && <dl>
        <dt>전용</dt><dd>{unit.area.toFixed(4)} m²</dd>
        <dt>공급</dt><dd>{unit.supplyArea.toFixed(4)} m²</dd>
        <dt>계약</dt><dd>{unit.contractArea.toFixed(4)} m²</dd>
      </dl>}
      <p>계약면적에는 주거공용·기타공용 면적이 포함됩니다. <a href="https://unjeong-ipark.kr/contents/sub04_01.html" target="_blank" rel="noreferrer">분양 안내 확인 ↗</a></p>
      {!spec && <><h3>비확장형 및 전기 기호</h3>
      <p>비확장형은 84B 구도면 A1-1207의 알파룸·주방·발코니를 기준으로 재구성했습니다. 실제 시공과 차이가 있을 수 있습니다.</p>
      <p>벽체 색은 구조도에서 확인한 벽과 비구조로 추정한 칸막이, 구도면의 발코니 벽을 구분합니다. 회색은 미분류입니다. 이 정보로 철거 여부를 판단할 수 없습니다.</p>
      <p>문 반경은 여닫이문 규격을 참고한 추정치입니다.</p>
      <p>PS는 배관, TPS/EPS는 통신·전기용 공간입니다. 빗금 구역은 용도가 명시되지 않아 AD로 특정하지 않았습니다.</p>
      <p>확장형 콘센트 설치 예정도에서 빨간 기호 8개와 검은 박스·원형 기호를 구분했습니다. 주방 외벽 쪽 일반 콘센트 1곳은 수정도에 벽 바깥으로 그려져 정확한 설치 지점이 미확인입니다.</p>
      <p>기호에 마우스를 올리거나 이동 모드에서 터치하면 용도와 구성을 볼 수 있습니다. 단자 수와 높이는 84B 구도면 EP-B1-015 전열설비 범례와 대조한 추정값입니다. 통신 레이어를 함께 켜면 같은 박스의 단자는 한곳에 모아 표시합니다.</p>
      </>}
      {(expanded || !spec) && <>
        <h3>벽체 구분</h3>
        <div className="layer-key">
          <span>{spec?'주요 벽 추정':'구조벽'}</span><span>{spec?'칸막이 추정':'비구조 추정'}</span>
          {!expanded && <span>구도면 벽</span>}<span>미분류</span>
        </div>
      </>}
      <h3>창호 크기와 분할</h3>
      <p>창호 레이어의 첫 줄은 도면상 폭 × 높이(mm)입니다. 큰 창 아래 숫자는 창틀 중심선 기준으로 나눈 폭입니다. 실제 유리는 창틀 두께만큼 더 좁습니다.</p>
      <p>↔는 미닫이 이동축을 추정한 표시입니다. PW는 창호, AG는 실외기실 그릴입니다. 개별 창짝의 열림 방향, 층별 설치 치수와 옵션 창호 분할은 현장에서 달라질 수 있습니다.</p>
      {plan.key==='197' && <p>197-P 창 높이는 192-P의 공통 구간과 펜트하우스 단면을 참고한 추정값입니다.</p>}
      <h3>문 여닫기</h3>
      <p>기본 평면의 이동 모드에서 문을 누르면 닫히고, 닫힌 문을 누르면 열립니다. 양개문은 양쪽이 함께 움직입니다.</p>
      <h3>줄자 사용법</h3>
      <p>이동과 줄자 모드에서 측정선이나 숫자를 끌면 선 전체가 이동합니다. 끝점을 끌면 길이가 바뀝니다. 선을 선택한 뒤 하단의 선택 삭제 버튼이나 Delete 키로 지울 수 있습니다.</p>
      <p>두 점을 누르거나 드래그하세요. Shift로 수평·수직을 맞추고 Esc로 취소합니다. 치수선 눈금에 자동으로 맞춰지며 Alt를 누르면 해제됩니다. 시공·가구 주문 전에는 현장에서 실측하세요.</p>
    </div>
  </Dialog>
}

function ScaleBar({ scale }) {
  const mm = [5000, 2000, 1000, 500, 200, 100, 50].find(n => n * scale <= 100) ?? 50
  return <div className="plan-scale measurement" style={{ width: mm * scale }}>
    <span>원도 치수</span>
    <b>{mm >= 1000 ? mm / 1000 + ' m' : mm + ' mm'}</b>
  </div>
}

export function PlanViewer({ active, mobile, unit, home, expansion, options, toggledDoors, toggleDoor }) {
  const localExpansion = useState(true)
  const [expanded, setExpanded] = expansion ?? localExpansion
  const [paidSelection,change] = options
  const {address, wallData, wall, plan} = usePlan(home, expanded, active, paidSelection)
  const basis = useMemo(() => areaBasis(plan.key, unit?.area), [plan.key, unit?.area])
  const { rooms, floorAreas } = plan
  const [panel,setPanel] = useState(null)
  const paidOpen = panel === 'paid'
  const open = panel === 'layers'
  const areaOpen = mobile && panel === 'area'
  const areaButton = useRef(null)
  const paidButton=useRef(null)
  function closePaid() {
    setPanel(null)
    paidButton.current?.focus({preventScroll:true})
  }
  const [layers, setLayers] = useState(defaultLayers)
  const [info, setInfo] = useState(false)
  const [report, setReport] = useState(false)
  const { canvasProps, scale, compactOffset, zoom, changeZoom, ruler, setRuler, draft, measurements, remove,
    selected, preview, deleteSelected } =
    useDrawing({ active, mobile, dimensions: layers.dimensions, plan, address, toggleDoor })
  const appliedLayout=!!Object.keys(plan.paid).length || !!plan.selection.wardrobeMove
  useEffect(() => {
    setLayers(current=>({...current,original:false,
      fixtures:current.fixtures || appliedLayout}))
  }, [expanded,appliedLayout])
  const selection = preview ?? measurements[selected]
  const latest = draft ?? selection ?? measurements.at(-1)
  const canClear = !!latest
  if (!active) return null
  const [dx,dy]=drawingDatum(plan.key,true)
  const origin=`translate(${plan.mirrored?dx:-dx} ${-dy})`
  const reflection=plan.mirrored ? `translate(${plan.width} 0) scale(-1 1)` : ''
  const [cx,cy]=drawingDatum(plan.key,expanded)
  const original=layers.original && hasOriginal(plan)
  return <div className="plan-view" data-wide={!!plan.spec} data-paid={paidOpen}
    onPointerDown={e=>{
      if (open && !e.target.closest('.plan-layers')) setPanel(null)
      if (areaOpen && !e.target.closest('.area-summary,.area-toggle')) setPanel(null)
    }}
    onKeyDown={e=>{
      if (areaOpen && e.key==='Escape' && !info) {
        e.stopPropagation()
        setPanel(null)
        areaButton.current?.focus({preventScroll:true})
      } else if (paidOpen && e.key==='Escape' && !info && !report) {
        e.stopPropagation()
        closePaid()
      }
    }}>
    {wallData.error && <button className="plan-warning" style={{pointerEvents:'auto'}} onClick={wallData.retry}>층별 벽선 다시 불러오기</button>}
    {paidOpen && <PaidPanel {...{plan,change}} expand={()=>setExpanded(true)} close={closePaid}/>}
    {(!mobile || areaOpen) && <AreaSummary {...{basis, floorAreas, layers, setLayers}} showInfo={() => setInfo(true)} />}
    <div className="plan-stage">
      <svg {...canvasProps} className="drawing" aria-label={`${address} ${home.typeId} ${expanded ? '확장형' : '비확장형 추정'} 평면도`}
        data-ruler={ruler} data-scale-basis="source">
        <g transform={origin+' '+reflection}>
        {original
          ? <g transform={`translate(${dx-cx} ${dy-cy})`}><CadPlan plan={plan} wall={wall} /></g>
          : <TracedPlan {...{plan,layers}}/>}
        {layers.service && <ServiceLayer plan={plan} />}
        {layers.shafts && <ShaftLayer plan={plan} />}
        {!original && <OptionSymbols plan={plan} fixtures={layers.fixtures} ceiling={layers.ceiling}/>}
        </g>
        {layers.exclusive && <ExclusiveLayer basis={basis} reflection={reflection} />}
        <g transform={origin}><RoomNames {...{ plan, rooms, scale, mobile }} labels={layers.labels} roomAreas={layers.roomAreas}
          roomSizes={layers.roomSizes} ceiling={layers.ceiling && !original} /></g>
        {!original && <g transform={origin+' '+reflection}><OpeningSymbols {...{plan,layers,toggledDoors,ruler}}/></g>}
        {layers.dimensions && <Dimensions {...{plan,scale,mobile,compactOffset}} />}
        {expanded && <g transform={origin}><SocketLayer key={address} {...{ layers, scale, ruler, plan }} drawing={!!draft || !!preview} /></g>}
        {measurements.map((line, i) => i !== selected &&
          <Measurement key={i} index={i} {...line} scale={scale} />)}
        {selection && <Measurement index={selected} {...selection} scale={scale} selected />}
        {draft && <Measurement {...draft} scale={scale} />}
      </svg>
    </div>
    {!expanded && <div className="plan-warning">{plan.key==='197' ? '비확장 원도 없음 · 192-P 참고 추정' : plan.key==='171' ? '구도면 판독 · 경계 추정' : '구도면 기준'} · 전기 위치 미확인</div>}
    <ScaleBar scale={scale} />
    {(ruler || selection) && <div className="measure-hint" role="status">
      {latest?.end ? <>{mobile ? '약 ' : '원도 약 '}<span className="measurement">{format(distance(latest.start, latest.end))} mm</span></>
        : draft ? '끝점을 선택하세요' : '두 점을 선택하거나 드래그하세요'}
      <span className="measure-help">{selection ? '선 이동 · 끝점 조절 · Delete 삭제' :
        canClear && !draft ? '선 선택 시 이동·삭제' : 'Shift 수평·수직　Esc 취소'}</span>
    </div>}
    <div className={mobile ? 'viewer-dock' : 'plan-controls'}>
      <div className="plan-tools" role="group" aria-label="도면 도구">
        <IconButton label="이동" caption={mobile && '이동'} icon={Hand} aria-pressed={!ruler} onClick={() => setRuler(false)} />
        <IconButton label="줄자" caption={mobile && '줄자'} icon={Ruler} aria-pressed={ruler} onClick={() => setRuler(true)} />
        {(canClear || (!mobile && ruler)) && <div className="measure-actions">
          {selection ? <IconButton label="선택 삭제" tooltip="선택 삭제 (Delete)" icon={Trash2} size={16}
            className="delete-measurement" onClick={deleteSelected} /> : <>
            <IconButton label="마지막 측정 취소" text="취소" icon={Undo2} disabled={!canClear} onClick={() => remove(false)} />
            <IconButton label="측정 전체 지우기" text={mobile?'삭제':'전체 지우기'} icon={Trash2} disabled={!canClear} onClick={() => remove(true)} />
          </>}
        </div>}
      </div>
      <div className="plan-options">
        {(!mobile || !expansion) && <BalconyChoice expanded={expanded} onChange={setExpanded}/>}
        {mobile && <IconButton ref={areaButton} className="area-toggle" label="면적 요약" caption="면적"
          icon={SquareDashed} aria-expanded={areaOpen} onClick={()=>setPanel(areaOpen ? null : 'area')}/>}
        <PaidButton plan={plan} caption={mobile && '옵션'} open={paidOpen} buttonRef={paidButton} onClick={()=>setPanel(paidOpen ? null : 'paid')}/>
        <IconButton label="도면 기준 및 면적" text="기준" caption={mobile && '기준'} icon={Info} onClick={() => setInfo(true)} />
      </div>
      <LayerMenu compact={mobile} open={open} onOpenChange={value=>setPanel(value ? 'layers' : null)} onReset={() => setLayers(defaultLayers)}>
        <LayerPanel {...{ layers, setLayers, plan }} showReport={() => setReport(true)} />
      </LayerMenu>
    </div>
    <ZoomControls zoom={zoom} step={planStep} onZoom={changeZoom}/>
    {info && <SourceInfo {...{ unit, basis, floorAreas, expanded, plan, address, wall }} onClose={() => setInfo(false)} />}
    {report && <RoomReport {...{ plan, rooms, floorAreas }} onClose={() => setReport(false)} />}
  </div>
}
