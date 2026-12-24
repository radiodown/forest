import { useRef, useState } from 'react'
import {
  Box, Building2, Check, ChevronDown, DraftingCompass, Import, RotateCcw, Save, SlidersHorizontal, Trash2,
} from 'lucide-react'
import { Dialog, IconButton, TypeIcon } from '../Controls.jsx'
import { formatWon, optionAmount, OptionFields } from '../PaidOptions.jsx'
import { optionQuote, optionSource } from '../plan/optionsCatalog.js'
import { hasModel } from '../unit/types.js'
import { contractFor, sameHome } from './contract.js'
import { homePrices } from './prices.js'
import { purchaseEstimate, referenceDiscount } from './purchase.js'
import { PurchaseSettings, rateLabel, won } from './PurchaseSettings.jsx'
import './myHome.css'

function Costs({ home, area, expanded, quote, summaryRef, costs, onChange }) {
  const [open, setOpen] = useState(false)
  const prices = homePrices(home, expanded, quote)
  const { sale, expansion, partial } = prices
  const { settings, contract, taxes, bond, stamp, additional, total } = purchaseEstimate(prices, area, costs)
  const { selected } = quote
  const source = optionSource(home.typeId)
  return (
    <section className="home-costs" aria-label="계약 금액" ref={summaryRef}>
      <header>
        <h2>최종 예상 금액</h2>
        <button className="home-action" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <SlidersHorizontal size={14} />세금·비용 설정
        </button>
      </header>
      <div aria-live="polite">
        <strong className="home-total">{won(total)}</strong>
        {partial && <p className="home-notice">가격표에 없는 항목은 계약금액과 세금 계산에서 제외했습니다.</p>}
        <dl>
          <dt>분양가</dt><dd>{formatWon(sale)}</dd>
          <dt>발코니 확장비</dt><dd>{expanded ? formatWon(expansion) : '비확장'}</dd>
          <dt>옵션 합계</dt><dd>{formatWon(quote.total)}</dd>
          <dt className="cost-sub">계약금액 소계</dt><dd className="cost-sub">{won(contract)}</dd>
        </dl>
        <dl className="purchase-taxes">
          <dt>취득세 <small>{rateLabel(taxes.rate)}</small></dt><dd>{won(taxes.acquisition)}</dd>
          <dt>지방교육세</dt><dd>{won(taxes.education)}</dd>
          <dt>농어촌특별세</dt><dd>{won(taxes.rural)}</dd>
          <dt>인지세</dt><dd>{won(stamp)}</dd>
          <dt>등기 신청 수수료</dt><dd>{won(settings.filing)}</dd>
          <dt>{settings.hold ? '채권 매입액' : '채권 할인비용'}</dt><dd>{won(bond.cash)}</dd>
          {!settings.hold && <dd className="bond-note">국민주택채권 매입액 {won(bond.face)} × {settings.discount}%</dd>}
          {settings.extra > 0 && <><dt>기타 비용</dt><dd>{won(settings.extra)}</dd></>}
          <dt className="cost-sub">세금·부대비용</dt><dd className="cost-sub">{won(additional)}</dd>
        </dl>
        <p className="cost-assumptions">
          {settings.homes}주택{settings.homes === 4 && ' 이상'}{settings.homes > 1 && (settings.regulated ? ' · 조정대상지역' : ' · 비조정대상지역')}
          {' · '}{settings.joint ? '공동명의' : '단독명의'} · 채권 {settings.hold ? '보유' : '즉시 매도'}
          {taxes.reduction > 0 && <><br />생애최초 취득세 {won(taxes.reduction)} 감면 반영</>}
          {settings.hold ? <><br />보유할 국민주택채권 원금 포함</> :
            settings.discount === referenceDiscount && <><br />할인율은 2026.12.24. 기준 참고값입니다.</>}
        </p>
        {settings.taxBase != null && <p className="home-notice">직접 입력한 과세표준 {won(settings.taxBase)} 적용 중</p>}
      </div>
      {selected.length > 0 &&
        <details open className="home-items">
          <summary>선택 내역 · {selected.length}개<ChevronDown size={15} /></summary>
          <ul>
            {selected.map(({ id, title, label, price }) =>
              <li key={id}>
                <span>{title}{label !== title && <small>{label}</small>}</span>
                <span>{optionAmount(price)}</span>
              </li>)}
          </ul>
        </details>}
      <p className="home-source">입주자모집 정정공고 2025.10.29. 8~10쪽, 41쪽
        {expanded && source && <><br />옵션 카탈로그 {source.page}쪽 판매가 기준 · 부가세 포함</>}
      </p>
      {open && <PurchaseSettings {...{ area, prices, costs }}
        onClose={() => setOpen(false)} onApply={next => { onChange(next); setOpen(false) }} />}
    </section>
  )
}

const sameOptions = (a, b) => a.expanded === b.expanded &&
  JSON.stringify(a.selection) === JSON.stringify(b.selection)

export function MyHome({ complex, home, area, units, draft, setDraft, saved, viewed, onSave, onPlan, onUnit }) {
  const [confirm, setConfirm] = useState(null)
  const [error, setError] = useState(false)
  const summaryRef = useRef(null)
  const { buildingId, number, expanded, memo } = draft
  const differentHome = saved && !sameHome(saved, draft)
  const dirty = !saved || differentHome || memo !== saved.memo || !sameOptions(draft, saved) ||
    JSON.stringify(draft.costs ?? {}) !== JSON.stringify(saved.costs ?? {})
  const selection = expanded ? draft.selection : {}
  const quote = home && optionQuote(home.typeId, selection)
  const canImport = sameHome(home, viewed) && !sameOptions(draft, viewed) &&
    (sameHome(saved, viewed) ? !sameOptions(saved, viewed) : !viewed.expanded || Object.keys(viewed.selection).length > 0)

  function edit(values) {
    setError(false)
    setDraft({ ...draft, ...values })
  }

  function selectUnit(value) {
    setError(false)
    const item = units.find(unit => unit.number === value)
    if (sameHome(item, saved)) setDraft(saved)
    else if (sameHome(item, viewed)) setDraft(viewed)
    else setDraft(contractFor(item))
  }

  function commit(record) {
    setConfirm(null)
    setError(!onSave(record))
  }

  return (
    <div className="my-home">
      <header className="home-toolbar">
        <h1>내집</h1>
        <span role="status">{!dirty ? <><Check size={14} />저장됨</> : saved ? '수정 중' : '저장 전'}</span>
        {saved && (dirty
          ? <button className="home-action" onClick={() => { setDraft(saved); setError(false) }}>취소</button>
          : <IconButton label="내집 삭제" icon={Trash2} size={16} onClick={() => setConfirm('delete')} />)}
        <button className="home-primary" disabled={!home || !dirty}
          onClick={() => differentHome ? setConfirm('replace') : commit(contractFor(home, draft))}>
          <Save size={15} />저장
        </button>
        {error && <p className="home-notice" role="alert">저장하지 못했습니다. 브라우저의 사이트 데이터 설정과 저장 공간을 확인하세요.</p>}
      </header>
      <section className="home-address" aria-label="동·호수 설정">
        <h2><Building2 size={17} />{complex.name}</h2>
        <div className="home-address-row">
          <select aria-label="동" value={buildingId}
            onChange={event => edit({ buildingId: event.target.value, number: '' })}>
            {complex.buildings.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <select aria-label="호수" value={number} onChange={event => selectUnit(Number(event.target.value))}>
            <option value="" disabled>호수 선택</option>
            {units.map(item => <option key={item.number} value={item.number}>{item.number}호</option>)}
          </select>
          {home && <>
            <span className="home-type"><TypeIcon id={home.typeId} />{home.typeId} · {home.floor}층</span>
            <div className="home-views">
              <button className="home-action" onClick={onPlan}>
                <DraftingCompass size={15} />도면 보기
              </button>
              {hasModel(home.typeId) &&
                <button className="home-action" onClick={onUnit}>
                  <Box size={15} />3D 보기
                </button>}
            </div>
          </>}
        </div>
        <p>{!home ? '호수를 선택하면 계약 옵션과 금액을 확인할 수 있습니다. ' :
          !saved && sameHome(home, viewed) && '보고 있던 세대를 불러왔습니다. '}내집 정보는 이 브라우저에만 저장됩니다.</p>
      </section>
      {home && <div className="home-content">
        <Costs {...{ home, expanded, quote, summaryRef }} area={area ?? Number.parseInt(home.typeId, 10)}
          costs={draft.costs} onChange={costs => edit({ costs })} />
        <section className="home-options" aria-label="계약 옵션">
          <header>
            <div className="home-options-title">
              <h2>계약 옵션</h2>
              {expanded && <button className="home-subtotal" title="금액 상세 보기"
                onClick={() => summaryRef.current.scrollIntoView({ block: 'start' })}>
                {quote.partial ? '미기재 제외' : '옵션 합계'}
                <strong>{formatWon(quote.total)}</strong><ChevronDown size={14} />
              </button>}
            </div>
            {canImport &&
              <button className="home-action" onClick={() => edit({ expanded: viewed.expanded, selection: viewed.selection })}>
                <Import size={14} />뷰어 선택 가져오기
              </button>}
            {quote.selected.length > 0 &&
              <button className="home-action" onClick={() => edit({ selection: {} })}>
                <RotateCcw size={13} />선택 초기화
              </button>}
          </header>
          <div className="home-balcony" role="group" aria-label="발코니 확장 여부">
            발코니 확장
            <div>
              <button aria-pressed={expanded} onClick={() => edit({ expanded: true })}>확장</button>
              <button aria-pressed={!expanded} onClick={() => edit({ expanded: false })}>비확장</button>
            </div>
          </div>
          {expanded
            ? <OptionFields key={home.typeId} typeId={home.typeId} sections={quote.sections}
                selection={selection} change={selection => edit({ selection })} />
            : <p>세대 옵션은 확장형에서 선택할 수 있습니다. 비확장으로 저장하면 이전 선택은 제외됩니다.</p>}
          <label className="home-memo">계약 메모
            <textarea rows={3} value={memo} placeholder="추가 품목이나 계약서에서 확인할 내용을 기록하세요."
              onChange={event => edit({ memo: event.target.value })} />
          </label>
        </section>
      </div>}
      {confirm && <Dialog title={confirm === 'delete' ? '내집 삭제' : '내집 변경'} onClose={() => setConfirm(null)}>
        <p className="home-confirm">{saved.buildingId}동 {saved.number}호의 계약 옵션, 비용 설정과 메모를
          {confirm === 'delete' ? ' 삭제할까요?' : ` 지우고 ${buildingId}동 ${number}호로 변경할까요?`}</p>
        <div className="home-confirm-actions">
          <button className="home-action" onClick={() => setConfirm(null)}>취소</button>
          <button className="home-primary" onClick={() => commit(confirm === 'delete' ? null : contractFor(home, draft))}>
            {confirm === 'delete' ? '삭제' : '변경 후 저장'}
          </button>
        </div>
      </Dialog>}
    </div>
  )
}
