import { Fragment } from 'react'
import { ChevronRight, Eye, EyeOff } from 'lucide-react'
import { format } from './model.js'
import { floorPath } from './floorRegions.js'
import { areaText, signedPercent } from './exclusiveArea.js'

const boundaryNotes = {
  '63': '욕실 1의 욕조 쪽 750 mm 구간과 팬트리 뒤 설비벽, 욕실 2와 발코니 사이 벽을 따라 계산했습니다.',
  '74': '욕실 1의 욕조와 세면대 쪽 벽을 나눠 계산했습니다. 후면 발코니의 설비 구획은 별도로 제외했습니다.',
  '84A': '욕실 1의 욕조와 세면대 쪽 벽을 나눠 계산했습니다. 주방과 팬트리 뒤쪽은 발코니가 꺾이는 위치를 따랐습니다.',
  '84B': '기본형 스캔과 216동 확장형 원도에서 현관 문턱과 욕실 1의 단차를 대조했습니다. 욕실 2 뒤 설비 구획은 내부에서 한 번 뺐습니다.',
  '84C': '현관 옆 설비 구획과 맞닿은 욕실 1의 벽과 욕실 2의 샤워실 쪽 단차를 반영했습니다.',
  '99': '욕실 1의 단차를 반영하고, 같은 설비 구획에 접한 냉장고 뒤와 욕실 2의 벽을 나눠 계산했습니다.',
  '113': '기본형 A1-1213에서 팬트리 2 옆, 냉장고 뒤, 침실 1 위쪽 설비벽의 실내 쪽 면을 기준으로 삼았습니다.',
  '152': '팬트리 4와 주방 뒤, 드레스룸 1과 욕실 3 사이의 설비벽을 반영했습니다.',
  '171': '기본형 스캔과 212동 확장형 원도에서 현관과 욕실 세 곳의 설비벽을 대조했습니다. 주방과 발코니 경계는 스캔에서 추정했습니다.',
  '192': '욕실 1~4와 맞닿은 설비 공간을 따라 경계를 잡았습니다. 테라스는 제외했습니다.',
  '197': '기본형 원도가 없어 192-P와 구조가 같은 구간은 두 타입의 설비벽을 대조했습니다. 부현관 쪽은 197-P 확장형, 침실 4 옆은 분양 평면도를 참고했습니다.',
}

export function ExclusiveLayer({ basis: { rings, cutoutRings }, reflection }) {
  const excluded = [...rings.slice(1), ...cutoutRings]
  return <g data-plan-layer="exclusive" transform={reflection} pointerEvents="none">
    <path d={floorPath(rings)} aria-label="기본형 외벽 내부선 추정" fillRule="evenodd"
      fill="#f7a908" fillOpacity=".18" stroke="none" />
    <path d={floorPath([rings[0]])} fill="none" stroke="#c36a00" strokeWidth="2.4"
      strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    {!!excluded.length && <path d={floorPath(excluded)} aria-label="제외한 설비 공간"
      fill="#bd4823" fillOpacity=".23" stroke="#bd4823" strokeWidth="1.8"
      strokeDasharray="4 2" vectorEffect="non-scaling-stroke" />}
  </g>
}

export function AreaSummary({ basis, floorAreas, showInfo, layers, setLayers }) {
  const { official, total, percent } = basis
  const EstimateIcon = layers.exclusive ? Eye : EyeOff
  const ServiceIcon = layers.service ? Eye : EyeOff
  const toggle = key => setLayers({ ...layers, [key]: !layers[key] })
  return <div className="area-summary">
    <button className="area-official" aria-haspopup="dialog" onClick={showInfo} title="공고와 원도 전용면적 계산 비교">
      공고 전용 <strong>{official ? official.toFixed(4) + ' ㎡' : '–'}</strong>
      <ChevronRight size={13} aria-hidden="true"/>
    </button>
    <button className="area-estimate" aria-pressed={layers.exclusive} onClick={() => toggle('exclusive')}
      title={'원도 전용 추정 '+areaText(total)+' ㎡ · 기본형 외벽 내부선 표시'}>
      원도 추정 <strong>{total.toFixed(2)} ㎡</strong>
      {layers.exclusive && percent != null && <b>{signedPercent(percent)}</b>}
      <EstimateIcon size={13} aria-hidden="true"/>
    </button>
    <button className="area-floors" aria-pressed={layers.service} onClick={() => toggle('service')}
      aria-label="서비스 면적 구역 표시" title="확장으로 바닥이 된 벽·창틀 자리도 파란색 실내 편입분에 포함합니다. 초록색은 미확장 바닥입니다.">
      <span>총 면적 <strong>약 {floorAreas.indoor.toFixed(2)} ㎡</strong></span>
      <span>서비스 면적 <strong>약 {floorAreas.service.toFixed(2)} ㎡</strong></span>
      {layers.service && <>
        <span className="area-part">실내 편입 <b>{floorAreas.added.toFixed(2)} ㎡</b></span>
        <span className="area-part">미확장 <b>{floorAreas.remaining.toFixed(2)} ㎡</b></span>
      </>}
      <ServiceIcon size={13} aria-hidden="true"/>
    </button>
  </div>
}

export function AreaInfo({ basis, floorAreas, plan }) {
  const { official, inner, innerDelta, voidArea, excess, total, delta, percent, faces } = basis
  return <>
    <h3>공고 전용면적과 원도 대조</h3>
    <dl>
      <dt>공고 전용면적</dt><dd>{official ? official.toFixed(4)+' ㎡' : '미확인'}</dd>
      <dt>외벽 내부선 추정</dt><dd>{areaText(inner)} ㎡</dd>
      <dt>발코니 산입 추정</dt><dd>+{areaText(excess)} ㎡</dd>
      <dt>원도 전용 추정</dt><dd>{areaText(total)} ㎡</dd>
      {official && <><dt>추정 − 공고</dt><dd>{areaText(delta,true)} ㎡ ({signedPercent(percent)})</dd></>}
      <dt>원도 외곽 치수</dt><dd>{format(plan.width)} × {format(plan.height)} mm</dd>
    </dl>
    {innerDelta > 0 && <p className="area-caution">발코니 산입분을 빼도 내부선 추정 면적이 공고보다 <strong>{areaText(innerDelta)} ㎡</strong> 큽니다. 벽과 설비 공간의 경계는 추가 확인이 필요합니다.</p>}
    <p>전용면적은 공고값을 기준으로 보세요. 추정치와의 차이는 방의 치수 오차를 뜻하지 않습니다. 치수선, 줄자와 3D는 원도 축척을 유지합니다.</p>
    <details>
      <summary>{plan.typeId} 전용면적 경계와 제외 항목</summary>
      <p>{boundaryNotes[plan.key]}</p>
      <p><a href="https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1032750457" target="_blank" rel="noreferrer">주택법 시행규칙 제2조제2호 ↗</a>를 참고해 기본형 외벽 안쪽의 칸막이 자리는 포함하고 공용부는 제외했습니다. 주황색은 내부선 추정 범위입니다.</p>
      {voidArea > 0 && <p>붉은 점선 안의 {areaText(voidArea)} ㎡는 내부선 추정값에서 이미 뺀 면적입니다.</p>}
      <p>승인 면적산출표가 없어 설비 통로의 공용 여부와 제외 범위, 발코니 구분은 추정입니다.</p>
      <p><a href="https://unjeong-iparkcity.com/images/recruitment_full.pdf?ver=1#page=71" target="_blank" rel="noreferrer">정정공고 71쪽 ↗</a>은 1~3층과 필로티 상부 세대를 하향식 피난구 설치 대상에서 제외합니다. 실외기실이 법정 대피공간인지 확인되지 않아 별도 공제를 적용하지 않았습니다.</p>
      <p><a href="https://www.law.go.kr/LSW/expcInfoP.do?expcSeq=338967" target="_blank" rel="noreferrer">법제처 해석 24-0286 ↗</a>에 따르면 세대별 법정 대피공간에 하향식 피난구를 설치한 경우 그 공간은 최대 3 ㎡까지 바닥면적에서 제외하며 발코니 1.5 m 공제를 중복 적용하지 않습니다.</p>
    </details>
    <details>
      <summary>원도 발코니 산입 근거와 구간별 계산</summary>
      <p><a href="https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1032681725" target="_blank" rel="noreferrer">건축법 시행령 제119조제1항제3호 나목 ↗</a>에 따라 외벽 중심선부터 끝까지의 면적에서 가장 긴 외벽에 접한 길이 × 1.5 m를 뺀 양수 부분을 계산했습니다. 같은 면의 구간을 묶어 추정했습니다.</p>
      {plan.key === '84B' && <p>발코니 1은 전면과 거실 측면을 나눠 추정했습니다. 모서리는 측면 면적에 한 번만 포함하고 공제 길이에서 뺐습니다. 발코니 2의 위쪽 깊이는 기본형 도면의 벽 중심선 단차로 추정했습니다.</p>}
      {faces.some(f=>f.cutout>0) && <p>붉은 점선으로 표시한 설비 공간은 해당 발코니에서 한 번 뺐습니다.</p>}
      <p>길이는 m, 면적은 ㎡ 단위입니다. 반올림 전 값으로 합산합니다.</p>
      <dl>{faces.map(({name, sections, length, gross, cutout, area, excess}) => <Fragment key={name}>
        <dt>{name}</dt><dd>{sections.map(([w,d]) => (w/1000)+' × '+(d/1000)).join(' + ')}</dd>
        {cutout > 0 && <><dt>설비 공간 제외</dt><dd>{areaText(gross)} − {areaText(cutout)} = {areaText(area)}</dd></>}
        <dt>산입 추정</dt><dd>{areaText(area)} − {length.toFixed(3)} × 1.5 → {areaText(excess)} ㎡</dd>
      </Fragment>)}</dl>
    </details>
    <h3>{plan.expanded ? '확장형' : '비확장형'} 바닥 추정 면적</h3>
    <dl>
      <dt>총 면적</dt><dd>{floorAreas.indoor.toFixed(2)} ㎡</dd>
      <dt>서비스 면적</dt><dd>{floorAreas.service.toFixed(2)} ㎡</dd>
      <dt>서비스 중 실내 편입</dt><dd>{floorAreas.added.toFixed(2)} ㎡</dd>
      <dt>미확장</dt><dd>{floorAreas.remaining.toFixed(2)} ㎡</dd>
      <dt>전체 바닥</dt><dd>{floorAreas.total.toFixed(2)} ㎡</dd>
    </dl>
    <p>서비스 면적은 실내 편입분(파란색)과 미확장 바닥(초록색)의 합입니다. 발코니를 확장한 곳은 기본형 외벽의 실내 쪽 면부터 계산해 철거된 벽과 창틀 자리에 생긴 바닥도 포함합니다. 현재 벽과 창틀, 설비 통로는 제외합니다.</p>
    {plan.expanded && plan.key === '84C' && <p>84C는 기본형 주방의 일부가 확장형 다용도실과 겹칩니다. 두 경계를 함께 켜면 색이 겹쳐 보이며, 서비스 면적에는 미확장 바닥으로 한 번만 들어갑니다.</p>}
    <p>총 면적에는 붙박이장 자리와 실내 편입분이 이미 들어 있습니다. 전체 바닥은 총 면적에 미확장 바닥만 더해 계산합니다.</p>
  </>
}
