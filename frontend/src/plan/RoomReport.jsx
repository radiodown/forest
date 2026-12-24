import { useState } from 'react'
import { Dialog } from '../Controls.jsx'
import { format, socketCounts } from './model.js'

function Counts({ room, source }) {
  const counts = socketCounts(room, source)
  return ['power', 'data', 'tv', 'phone', 'unknown'].map(key =>
    <td key={key}>{counts[key] || '–'}</td>)
}

export function RoomReport({ plan, rooms, floorAreas, onClose }) {
  const {expanded, electrical} = plan
  const showPower = expanded && electrical
  const [showCounts, setShowCounts] = useState(false)
  return <Dialog title={`공간별 면적·수량 · ${expanded ? '확장형' : '비확장형 추정'}`} onClose={onClose}>
    <div className="room-report">
      <p><strong>원도 치수</strong> 기준의 바닥 추정치입니다. 붙박이 가구 자리를 포함하며 거실·주방·복도는 임의로 나눴습니다. 꺾인 공간은 각 방향의 최대 길이를 표시합니다.</p>
      {showPower && <div className="report-mode" role="group" aria-label="집계표 항목">
        <button aria-pressed={!showCounts} onClick={() => setShowCounts(false)}>면적·치수</button>
        <button aria-pressed={showCounts} onClick={() => setShowCounts(true)}>전기·통신 수량</button>
      </div>}
      <div className="report-scroll" data-counts={showCounts} tabIndex={0}>
        <table>
          <thead><tr>
            <th scope="col">공간</th><th scope="col">㎡</th><th scope="col">평</th>
            <th scope="col">가로 × 세로 (mm)</th>
            {showPower && <><th>전원(구)</th><th>랜</th><th>TV</th><th>전화</th><th>수정(곳)</th></>}
          </tr></thead>
          <tbody>
            {showPower && <tr className="report-total">
              <th scope="row">세대 합계</th><td colSpan={3}>전기·통신 단자 추정</td><Counts source={electrical} />
            </tr>}
            {rooms.map(({ room, area, pyeong, width, height }) =>
              <tr key={room}>
                <th scope="row">{room}</th><td>{area.toFixed(2)}</td><td>{pyeong.toFixed(2)}</td>
                <td>{format(width)} × {format(height)}</td>
                {showPower && <Counts source={electrical} room={room} />}
              </tr>)}
          </tbody>
        </table>
      </div>
      <p>실내 {floorAreas.indoor.toFixed(2)}㎡ · 미확장 {floorAreas.remaining.toFixed(2)}㎡ · 전체 바닥 {floorAreas.total.toFixed(2)}㎡. 벽과 설비 통로를 제외하고 반올림 전에 합산했습니다.</p>
      <p>{!electrical ? '해당 타입의 전기 설치 예정도 자료가 없습니다.' : expanded
        ? '표시 여부와 관계없이 설치 예정도의 판독 가능한 기호를 84B 구도면 전기 범례와 대조했습니다. 수정 위치는 구 수를 알 수 없어 따로 셌습니다. 대시는 집계된 기호가 없는 경우입니다.'
        : '비확장형 전기 도면이 없어 콘센트 수량은 확장형에서만 표시합니다.'}</p>
    </div>
  </Dialog>
}
