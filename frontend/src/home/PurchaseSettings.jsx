import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { Dialog } from '../Controls.jsx'
import { defaults, maxAmount, purchaseEstimate, purchaseSettings, referenceDiscount } from './purchase.js'
import './purchase.css'

export const won = value => value.toLocaleString('ko-KR') + '원'
export const rateLabel = rate => rate / 100 + '%'

function Source({ href, children }) {
  return <a href={href} target="_blank" rel="noreferrer">{children} ↗</a>
}

export function PurchaseSettings({ area, prices, costs, onApply, onClose }) {
  const [form, setForm] = useState(() => ({ ...defaults, ...costs }))
  const estimate = purchaseEstimate(prices, area, form)
  const { autoBase, base, taxes, bond, autoStamp } = estimate
  const set = (key, value) => setForm(prev => ({ ...prev, [key]: value }))
  const field = key => ({ value: form[key] ?? '', onChange: event => set(key, event.target.value) })
  function money(key, title, automatic, min = 0) {
    function paste(event) {
      const text = event.clipboardData.getData('text').trim()
      if (!/^(?:\d{1,3}(?:,\d{3})+|\d+)\s*원?$/.test(text)) return
      event.preventDefault()
      set(key, text.replace(/\D/g, ''))
    }
    return <label>{title}
      <span className="purchase-number" data-unit="원">
        <input type="number" inputMode="numeric" min={min} max={maxAmount} step="1"
          aria-label={title} placeholder={automatic == null ? '0' : '자동 · ' + automatic.toLocaleString('ko-KR')}
          onPaste={paste} {...field(key)} />
      </span>
    </label>
  }

  function apply(event) {
    event.preventDefault()
    onApply(purchaseSettings({ ...form, firstHome: taxes.canReduce && form.firstHome }))
  }

  return <Dialog title="세금·비용 설정" onClose={onClose}>
    <form className="purchase-form" onSubmit={apply}>
      <div className="purchase-scroll">
        <section>
          <h3>취득세 <small>전용 85㎡ {area > 85 ? '초과' : '이하'} · {rateLabel(taxes.rate)}</small></h3>
          <div className="purchase-pair">
            <label>취득 후 세대 주택 수
              <select {...field('homes')}>
                <option value="1">1주택 · 중과 제외</option>
                <option value="2">2주택</option>
                <option value="3">3주택</option>
                <option value="4">4주택 이상</option>
              </select>
            </label>
            <label>조정대상지역 여부
              <select value={String(form.regulated)} onChange={e => set('regulated', e.target.value === 'true')}>
                <option value="false">비조정대상지역</option>
                <option value="true">조정대상지역</option>
              </select>
            </label>
          </div>
          {money('taxBase', '취득세 과세표준', autoBase, 1)}
          <p>자동 계산 시 계약금액에서 부가세 {won(estimate.vat)}을 뺍니다. 확장비와 유상옵션은 모두 고정 설치로 가정합니다.
            신고 과세표준이 다르면 직접 입력하세요.</p>
          <label className="purchase-check">
            <input type="checkbox" disabled={!taxes.canReduce} checked={taxes.canReduce && form.firstHome}
              onChange={event => set('firstHome', event.target.checked)} />
            생애최초 감면 요건 충족 · 최대 200만원
          </label>
          <p>2028년 말까지 12억원 이하 주택을 취득하는 경우로, 본인과 배우자의 주택 소유 이력과 실거주 등
            {' '}<Source href="https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1025285313">감면 요건</Source>을 확인한 경우에만 선택하세요.
            {taxes.reduction > 0 && area > 85 && ' 감면액의 20%를 농어촌특별세에 더했습니다.'}</p>
          <div className="purchase-breakdown">
            <div><span>취득세·교육세·농특세 합계</span><b>{won(taxes.acquisition + taxes.education + taxes.rural)}</b></div>
          </div>
        </section>
        <section>
          <h3>국민주택채권 <small>파주시 · 소유권 이전</small></h3>
          <div className="purchase-pair">
            <label>소유 명의
              <select value={String(form.joint)} onChange={e => set('joint', e.target.value === 'true')}>
                <option value="false">단독명의</option>
                <option value="true">공동명의 · 2인</option>
              </select>
            </label>
            <label>채권 처리
              <select value={String(form.hold)} onChange={e => set('hold', e.target.value === 'true')}>
                <option value="false">즉시 매도</option>
                <option value="true">채권 보유</option>
              </select>
            </label>
          </div>
          {form.joint && <label>첫 번째 소유자 지분
            <span className="purchase-number" data-unit="%">
              <input type="number" inputMode="decimal" min="0.01" max="99.99" step="0.01" required
                aria-label="첫 번째 소유자 지분" {...field('share')} />
            </span>
          </label>}
          {money('bondBase', '채권 매입 기준액', base, 1)}
          <p>공시가격이 없는 신규 분양은 취득세 과세표준을 사용합니다. 공시 후에는 주택 전체 시가표준액을 입력하세요.</p>
          {!form.hold && <label>즉시 매도 할인율
            <span className="purchase-number" data-unit="%">
              <input type="number" inputMode="decimal" min="0" max="100" step="0.0001" required
                aria-label="즉시 매도 할인율" {...field('discount')} />
            </span>
          </label>}
          <div className="purchase-breakdown">
            {bond.owners.map((owner, index) =>
              <div key={index}><span>{won(owner.base)} × {owner.perThousand / 10}%</span><b>{won(owner.face)}</b></div>)}
            <div><span>{form.hold ? '채권 매입액' : '즉시 매도 부담액'}</span><b>{won(bond.cash)}</b></div>
          </div>
          <p>{form.hold ? '매입액 전부를 필요 자금에 포함합니다. 보유한 채권은 자산으로 남습니다.' : <>
            기본 할인율은 <Source href="https://wooribond.com/sub/1_2.htm?code=today&ptype=list">2026.12.24. 참고값 {referenceDiscount}%</Source>입니다.
            매도일에 따라 달라지므로 <Source href="https://nhuf.molit.go.kr/FP/FP07/FP0705/FP070505.jsp">실제 부담금</Source>을 확인하세요.
          </>}</p>
        </section>
        <section>
          <h3>인지세·등기 비용</h3>
          {money('stamp', '인지세 본인 부담액', autoStamp)}
          <p>분양·확장·유상옵션을 각각 한 건으로 계산하고 최초 계약자 부담을 50%로 가정합니다. 실제 계약서별 부담액이 다르면 합계를 입력하세요.</p>
          <label>소유권이전등기 신청 방식
            <select {...field('filing')}>
              <option value="18000">서면 신청 · 18,000원</option>
              <option value="15000">전자표준양식 · 15,000원</option>
              <option value="10000">전자 신청 · 10,000원</option>
            </select>
          </label>
          <p>주택 취득에 따른 소유권이전등기에는 <Source href="https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1029491703">등록면허세</Source>를 별도로 더하지 않습니다.</p>
          {money('extra', '기타 비용')}
          <p>법무사 보수와 대출 관련 비용 등은 직접 입력한 금액만 더합니다. 자동 계산 항목은 입력값을 지우면 다시 계산됩니다.</p>
        </section>
        <div className="purchase-sources">
          <p>2026.12.24. 기준 개인의 신규 분양 예산용 추정치입니다. 취득 시점의 세법과 실제 신고 금액에 따라 달라질 수 있습니다.</p>
          <Source href="https://etax.seoul.go.kr/jsp/AcqutaxCalcAction.view?gnb_id=0610">취득세율</Source>
          <Source href="https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1034463965">과세표준</Source>
          <Source href="https://nhuf.molit.go.kr/FP/FP07/FP0705/FP070504.jsp">채권 매입 기준</Source>
          <Source href="https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1031595995">인지세</Source>
          <Source href="https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1016432303">등기 수수료</Source>
        </div>
      </div>
      <div className="purchase-actions">
        <div aria-live="polite">
          <span>{prices.partial ? '가격 미기재 제외' : '최종 예상 금액'}</span>
          <strong>{won(estimate.total)}</strong>
        </div>
        <button className="home-action" type="button" onClick={() => setForm(defaults)}><RotateCcw size={14} />기본값</button>
        <button className="home-primary" type="submit">적용</button>
      </div>
    </form>
  </Dialog>
}
