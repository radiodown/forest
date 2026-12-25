import { memo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Layers, Map as MapIcon, Printer, Table2 } from 'lucide-react'
import { Tabs } from '../../frontend/src/Tabs.jsx'
import { overview, siteTabs } from '../../frontend/src/workspace.js'
import { SitePanels } from '../../frontend/src/site/SitePanels.jsx'
import SiteViewer from '../../frontend/src/site/SiteViewer.jsx'
import { markerIcons, useSiteLayers } from '../../frontend/src/site/SiteLayers.jsx'
import { amenities, symbols } from '../../frontend/src/site/amenities.js'
import { gaps, nearby, parkingNear, walk } from '../../frontend/src/site/siteMetrics.js'
import { PlanMap, mapBackground, storageColor } from '../../frontend/src/site/PlanMap.jsx'
import { floors, neighborhoodBox, parkingCount, parkingTypes, placesAt, siteBox } from '../../frontend/src/site/site.js'
import { parkingColors, stallColors } from '../../frontend/src/site/Basement.jsx'
import G from '../../frontend/src/site/cad/G.json'
import B1 from '../../frontend/src/site/cad/B1.json'
import B2 from '../../frontend/src/site/cad/B2.json'
import './book.css'

const complex = __COMPLEX__
const {buildings} = complex
const cad = {G,B1,B2}
const total = buildings.reduce((sum,b)=>sum+b.households,0).toLocaleString('ko-KR')
const fmt = n => n.toLocaleString('ko-KR')
const number = n => String(n).padStart(2,'0')
const siteName = complex.name

function UnitTable({ choose }) {
  return <table className="units">
    <thead><tr>
      <th>동</th><th>최고층</th><th>세대 수</th>
      {[1,2,3,4,5,6].map(line=><th key={line}>{line}호 라인</th>)}<th>펜트하우스</th>
    </tr></thead>
    <tbody>{buildings.map(b=>{
      const ph = b.placements.find(row=>row.typeId.endsWith('-P'))
      return <tr key={b.id} onClick={choose ? ()=>choose(b) : undefined}>
        <th>{choose ? <button>{b.name}</button> : b.name}</th>
        <td>{b.floors}층</td><td>{b.households}</td>
        {[1,2,3,4,5,6].map(line=>{
          const row = b.placements.find(r=>r.line===line && r!==ph)
          return <td key={line}>{row
            ? <><b>{row.typeId}</b> <small>{row.firstFloor}~{row.lastFloor}층</small></>
            : <span>-</span>}</td>
        })}
        <td>{ph ? <><b>{ph.typeId}</b> <small>{ph.firstFloor*100+ph.line}호</small></> : <span>-</span>}</td>
      </tr>
    })}</tbody>
  </table>
}

function Viewer({ layers }) {
  const [active, setActive] = useState(overview)
  const [building, setBuilding] = useState(buildings.find(b=>b.id==='216'))
  const [site,setSite] = useState({floor:'G',detail:false,place:null})
  const [table,setTable] = useState(false)
  const select = item => {
    setActive(overview)
    setBuilding(item)
    setSite({floor:site.floor,detail:false,place:null})
    setTable(false)
  }
  return <div className="offline">
    <div className="book-head">
      <Layers size={23}/>
      <h1>{siteName}<span>단지 배치도</span></h1>
      <button onClick={()=>setTable(!table)}>{table ? <><MapIcon/>배치도</> : <><Table2/>동별 정보</>}</button>
      <button onClick={()=>window.print()} title="현재 레이어로 안내도 6장과 주제별 부록 7장 인쇄"><Printer/>인쇄</button>
    </div>
    {table && <div className="book-table">
      <h2>동별 세대 구성</h2>
      <p>25개 동 · {total}세대 · 동을 선택하면 배치도에서 위치를 확인할 수 있습니다.</p>
      <UnitTable choose={select}/>
    </div>}
    <div className="book-workbench" hidden={table}>
      <Tabs tabs={siteTabs} active={active} dispatch={({tab}) => setActive(tab)}/>
      <div id="workspace" role="tabpanel" aria-labelledby={'tab-' + active.id}>
        <SitePanels active={active} onShowPlan={() => setActive(overview)}>
          <SiteViewer {...{complex,building,site,layers}} cad={cad[site.floor]} onSite={setSite} onSelect={select}
            active={!table && active.id===overview.id}/>
        </SitePanels>
      </div>
    </div>
    <div className="book-note">
      <span>운정 아이파크 포레스트 · 안내용 초안</span>
      {site.floor==='G' && <a className="site-credit"
        href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>}
      <span>분양 배치도와 건축 도면 기준 · 시설과 조경 위치는 변경될 수 있습니다.</span>
    </div>
  </div>
}

function Sheet({ page, tag, title, context, source, children }) {
  return <section className="sheet">
    <header>
      <div><div className="eyebrow">{siteName}　/　단지 안내도</div><h1>{title}</h1></div>
      <div className="context">{context}</div><div className="tag">{tag}</div>
    </header>
    {children}
    <footer>
      <div>자료　{source}</div>
      <div>안내용 초안　·　축척 없음　·　실제 시공 시 변경 가능</div>
      <strong>{number(page)}　/　13</strong>
    </footer>
  </section>
}

function Diagram({ floor, detail = false, visible, appendix = false }) {
  const box = detail ? floors[floor].detail : floor==='G' && !appendix ? neighborhoodBox : siteBox
  return <svg className="paper-map" style={{background:mapBackground[floor]}} viewBox={box.join(' ')}>
    <PlanMap floor={floor} detail={detail} {...visible} cad={cad[floor]} appendix={appendix}/>
  </svg>
}

function GroundGuide({ showAccessible }) {
  return <div className="ground-guide">
    <div><h2>동 번호와 주출입구</h2>
      <p>201~225동의 번호는 짙은 남색으로 표시했습니다. 주출입구 1은 202·203동 사이, 2는 207·219동 사이, 3은 222·223동 사이에 있습니다.</p>
      {showAccessible && <p><span style={{color:stallColors.accessible}}>■</span> 주출입구 2 옆 상가 장애인전용 주차 {floors.G.retailAccessible}대</p>}
    </div>
    <div><h2>보육과 놀이</h2>
      <p>어린이집 1은 216·217동 사이, 어린이집 2는 207동 1층에 있습니다. 어린이놀이터는 3곳이며 유아놀이터는 어린이집 1 옆에 있습니다.</p>
    </div>
    <div><h2>조경과 운동</h2>
      <p>215·216동 사이의 시그니처필드를 중심으로 아트·네이처·포레스트·커뮤니티필드와 주민운동시설 3곳이 있습니다. 수목과 보행로는 개략적으로 표시했습니다.</p>
    </div>
    <div><h2>다른 도면 찾기</h2>
      <p>02~03　B1·B2 시설 및 주차장<br/>04~05　커뮤니티 상세<br/>06　　  동별 세대 구성<br/>07~12　생활 시설과 출입구<br/>13　　  동별 거리와 주차 비교</p>
    </div>
  </div>
}

function ParkingGuide({ floor, visible }) {
  const first = floor === 'B1'
  const data = floors[floor]
  const colors = Object.values(parkingColors({showEV:first && visible.showEV, showAccessible:visible.showAccessible}))
  return <div className="parking-guide">
    <div className="parking-numbers">
      <h2>공동주택 주차 계획 <span>지하 합계 {fmt(parkingCount('B1')+parkingCount('B2'))}대</span></h2>
      <div className="stall-counts">
        {parkingTypes.map((type,i)=>
          <div key={type}><small><i style={{background:colors[i]}}/>{type}</small>
            <b>{fmt(data.parking[i])}</b>대</div>)}
      </div>
      <p>상가 주차는 별도입니다. 지상 {floors.G.retail}대 중 {floors.G.retailAccessible}대, B1 {floors.B1.retail}대 중 {floors.B1.retailAccessible}대가 장애인전용입니다.
        {first && visible.showEV && ' 상가용 완속 4대는 위치 미표기입니다.'}</p>
    </div>
    <div><h2>{first?'생활 시설':'체육·설비 시설'}</h2>
      <p>{first ? '주출입구 3곳에 경비실과 셔틀스테이션이 있습니다. 작은도서관과 다함께돌봄센터는 212·201동 쪽, 경로당은 203·204동 사이에 있습니다.'
        : '실내체육관과 골프연습장, 탁구장은 223동과 216동 사이에 있습니다. 수영장·사우나 기계실은 B1 수영장 아래에 있습니다.'}</p>
    </div>
    <div><h2>도면 기호</h2>
      <p>R1~R6　B1과 B2 사이의 경사로<br/>남색 번호　해당 동의 지하 연결부<br/>청록 점선　커뮤니티 확대 범위 · {first?'04':'05'}쪽</p>
      {!first && visible.showStorage && <p><span style={{color:storageColor}}>■</span> 세대창고 예정 위치 · 호수별 배정 미표기</p>}
    </div>
  </div>
}

function SiteSheet({ floor, page, visible }) {
  const data = floors[floor]
  const ground = floor === 'G'
  return <Sheet {...{page}} tag={floor} title={data.title+' '+data.name}
    context={ground ? '25개 동　·　'+total+'세대　·　최고 29층' : '공동주택 주차　'+fmt(parkingCount(floor))+'대'}
    source={(ground ? '분양 단지 배치도 · ' : '')+'건축 도면 '+data.sheet+' (2026.04)'+
      (ground ? ' · 주변 약도 © OpenStreetMap contributors' : '')}>
    <div className="sheet-map"><Diagram {...{floor,visible}}/></div>
    {ground ? <GroundGuide showAccessible={visible.showAccessible}/> : <ParkingGuide floor={floor} visible={visible}/>}
  </Sheet>
}

function ClubSheet({ floor, page, visible }) {
  const data = floors[floor]
  const rooms = placesAt(floor,true).filter(p=>p.category==='club')
  return <Sheet page={page} tag={floor} title={data.title+' 커뮤니티 상세도'}
    context={'주민공동시설　·　전체 위치 '+(floor==='B1'?'02':'03')+'쪽'}
    source={'분양 커뮤니티 안내도 · 건축 도면 '+data.sheet+' (2026.04)'}>
    <div className="detail-plate">
      <div className="detail-map"><Diagram floor={floor} detail visible={visible}/></div>
      <div className="room-list">
        <h2>시설별 위치</h2>
        {rooms.map(p=><div key={p.id} className="room-row">
          <b>{p.name}</b><span>{p.note}</span>
        </div>)}
        <div className="room-foot">
          <strong>표시 기준</strong>
          <p>주황색은 주차장 쪽 출입구입니다. 벽과 계단은 건축 도면을 따랐으며, 분양 안내도에서만 확인한 일부 시설과 운동 기구의 위치는 개략적으로 표시했습니다.</p>
        </div>
      </div>
    </div>
  </Sheet>
}

function Schedule() {
  return <Sheet page={6} tag="25" title="동별 세대 구성" context={total+'세대　·　주택형 11종'}
    source="분양 동·호 배치도 · 프로젝트 동별 세대 및 호 라인 자료">
    <div className="schedule">
      <p>각 라인에는 주택형과 해당 세대가 있는 층 범위를 표시했습니다. 펜트하우스는 별도 열에 주택형과 호수를 표시했습니다.</p>
      <UnitTable/>
      <div className="schedule-end"><b>합계　{total}세대</b><span>주택형의 숫자는 전용면적 구분입니다.　예시　84B　2~26층　/　84B 타입이 2층부터 26층까지 배치된 라인</span></div>
    </div>
  </Sheet>
}

const themes = [
  ['G','지상 생활 시설과 승하차 구역',['bins','racks','pickup','lift','stair'],
    '동별 분리수거장 1곳씩 총 25곳이 계획돼 있습니다. 점선은 반복 도형으로 추정한 분리수거장과 자전거 보관소입니다. 실제 배치와 수량은 달라질 수 있습니다.'],
  ['G','동 출입구와 필로티',['door','pilotis'],
    '녹색 선은 개략 보행로입니다. 필로티는 동별 1층 평면도의 표기 지점을 나타냅니다. 정확한 통행 가능 구간은 현장에서 확인해 주세요.'],
  ['G','지상 급기구와 배기구',['inlet','outlet'],
    '지하 환기 설비와 이어지는 지상 통풍구를 표시했습니다. 단독 HTML에서 급기·배기구 레이어를 켜고 지도에 표시된 기호를 누르면 번호와 위치를 확인할 수 있습니다.'],
  ['B1','우편함과 차량·관리 시설',['mail','moto','loading','waste','vehicle','electricRoom'],
    '점선은 우편함 묶음입니다. 택배함을 함께 표시했으나 설치 위치는 추정입니다. 폐기물 공간 4곳은 상가 쪽 처리장 3곳과 커뮤니티 옆 1곳입니다.'],
  ['B1','지하 1층 출입구와 환기 설비',['door','lift','stair','inlet','outlet'],
    '각 동의 주차장 쪽 출입구와 외부로 통하는 계단·엘리베이터를 구분했습니다. 급기와 배기는 지하 팬룸의 표기 위치입니다.'],
  ['B2','지하 2층 출입구와 설비',['door','lift','inlet','outlet','tank'],
    '우수저류조는 빗물을 일시적으로 저장하는 시설입니다. 지하 2층에 표시된 저류조와 급기·배기 팬룸, 주요 기계·전기 설비를 함께 표시했습니다.'],
]

function ThemeSheet({page,theme:[floor,title,keys,note]}) {
  const visible = {showPlant:floor==='B2',showWalk:page===8,
    ...Object.fromEntries(keys.map(k=>[symbols[k][2],true]))}
  const source = '건축 도면 '+floors[floor].sheet + (page===7?' · 정정공고 64~65쪽':page===8?' · 동별 1층 평면도 · 분양 배치도':'')
  return <Sheet {...{page,title,source}} tag={floor} context={floors[floor].title+'　·　주제별 안내도'}>
    <div className="sheet-map"><Diagram {...{floor,visible}} appendix/></div>
    <div className="theme-legend">
      <div>{keys.map(k=>{
        const Icon=markerIcons[k]
        const n=amenities.filter(p=>p.floor===floor && p.category===k).length
        const name = k==='outlet'||k==='inlet' ? symbols[k][0]+(floor==='G'?'구':' 팬룸') : symbols[k][0]
        return <span key={k}><Icon size={22} style={{backgroundColor:symbols[k][1]}}/>{name} <b>{n}</b></span>
      })}</div>
      <section><h2>도면 읽기</h2><p>{note}</p>
        <p>숫자는 이 층에서 표시한 지점 수입니다. 기호가 겹칠 때는 연결선 끝의 점이 위치를 나타냅니다.</p>
      </section>
    </div>
  </Sheet>
}

const Appendix = memo(function Appendix() {
  return <>
    {themes.map((theme,i)=><ThemeSheet key={i} page={7+i} theme={theme}/>)}
    <Sheet page={13} tag="25" title="동별 거리와 주변 주차 구획" context="지상 보행 거리　·　지하 출입구 반경 50m"
      source="건축 도면 A5-1019 · A5-1010 · A5-1001 및 분양 배치도의 개략 보행로">
      <div className="schedule">
        <p>동간 거리와 분리수거장까지의 거리는 건물 외곽 기준입니다. 보행 거리는 가장 짧은 지상 경로로 추정했으며, 커뮤니티는 선큰 계단까지 계산했습니다.</p>
        <table className="units"><thead><tr>
          {['동','가까운 동','동간 거리','분리수거장 추정','어린이집 1','어린이집 2','커뮤니티','상가 1','B1 주차','B1 전기차 포함분','B2 주차'].map(n=><th key={n}>{n}</th>)}
        </tr></thead>
        <tbody>{buildings.map(({id,name})=>{
          const gap=gaps(id)[0], bins=nearby(id).find(p=>p.place.category==='bins')
          const b1=parkingNear(id,'B1',B1,50), b2=parkingNear(id,'B2',B2,50)
          return <tr key={id}><th>{name}</th><td>{gap.id}동</td><td>{gap.distance.toFixed(1)}m</td>
            <td>{Math.round(bins.distance)}m</td>
            {['어린이집 1','어린이집 2','커뮤니티 · 선큰 계단','근린생활시설 1'].map(stop=>
              <td key={stop}>{Math.round(walk(id,stop).distance)}m</td>)}
            <td>{b1.available}면</td><td>{b1.charging+b1.electric}면</td><td>{b2.available}면</td></tr>
        })}</tbody></table>
        <div className="schedule-end"><b>참고용 추정치</b><span>같은 동의 중복 구획은 한 번만 셉니다. 동 사이에는 중복이 있어 합산할 수 없습니다. B1은 상가 포함 도면 2,267면 기준입니다. 계획표는 2,269면입니다.</span></div>
      </div>
    </Sheet>
  </>
})

function Book() {
  const layers = useSiteLayers()
  return <><Viewer layers={layers}/><div className="paper">
    <SiteSheet floor="G" page={1} visible={layers.visible}/>
    <SiteSheet floor="B1" page={2} visible={layers.visible}/>
    <SiteSheet floor="B2" page={3} visible={layers.visible}/>
    <ClubSheet floor="B1" page={4} visible={layers.visible}/>
    <ClubSheet floor="B2" page={5} visible={layers.visible}/>
    <Schedule/>
    <Appendix/>
  </div></>
}

createRoot(document.getElementById('book')).render(<Book/>)
