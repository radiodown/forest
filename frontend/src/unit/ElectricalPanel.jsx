import { useEffect, useRef } from 'react'
import { EthernetPort, Fan, Flame, Plug, Refrigerator, Toilet, WashingMachine, X, Zap } from 'lucide-react'
import { IconButton } from '../Controls.jsx'
import { format, socketSpecs } from '../plan/model.js'
import { powerSource } from './powerPoints.js'

const icons={B:Toilet,BO:Flame,F:WashingMachine,G:Refrigerator,D:Fan,panel:Zap}

function symbol(point) {
  const {kind}=point
  const Icon=icons[kind] ?? (socketSpecs[kind].data?EthernetPort:Plug)
  return <span className="unit-socket-icon" data-kind={kind==='revision' || kind==='panel'?kind:socketSpecs[kind].data?'data':'power'}>
    <Icon size={13} aria-hidden="true"/>
  </span>
}

function summary({kind}) {
  const spec=socketSpecs[kind]
  if (!spec.power) return kind==='revision'?spec.name+' · 규격 미표기':spec.name
  return [spec.data?'전원':spec.name.replace(' 전원','').replace('벽부 매입형 ',''),spec.power+'구',
    spec.data && '· 랜',spec.tv && '· TV',spec.phone && '· 전화'].filter(Boolean).join(' ')
}

export function SocketPins({sockets,locate}) {
  return sockets.map((point,i)=>
    <button key={i} className="unit-socket-pin" data-x={point.x} data-z={point.z} data-y={point.elevation}
      title={point.room+' · '+summary(point)} onClick={()=>locate(point)}>
      {symbol(point)}
    </button>)
}

export default function ElectricalPanel({plan,sockets,selected,locate,only,setOnly,close}) {
  const current=useRef(null)
  useEffect(()=>{current.current?.scrollIntoView({block:'nearest'})},[selected])
  return <section className="unit-panel unit-power" id="unit-power" aria-label="전기·통신 위치">
    <header>
      <h2>전기·통신 <small>{sockets.length}곳</small></h2>
      <IconButton label="전기·통신 닫기" text="닫기" icon={X} size={17} onClick={close}/>
    </header>
    <div className="unit-power-source">{powerSource(plan)}</div>
    <label><input type="checkbox" checked={only} onChange={e=>setOnly(e.target.checked)}/>가구와 가전 잠시 숨기기</label>
    <div className="unit-material-list">
      <p>기호나 목록을 누르면 해당 벽면을 가까이 봅니다. 위치와 높이는 실제 시공과 다를 수 있습니다.
        {!!Object.keys(plan.paid).length && ' 옵션으로 벽이 바뀐 곳은 가까운 벽에 옮겨 표시했습니다.'}</p>
      {plan.rooms.map(({room})=>{
        const rows=sockets.filter(p=>p.room===room)
        if (!rows.length) return null
        return <section key={room} aria-label={room}>
          <h3>{room}<small>{rows.length}곳</small></h3>
          {rows.map((point,i)=>{
            const {height}=socketSpecs[point.kind]
            return <button key={i} ref={selected===point?current:null} aria-pressed={selected===point}
              onClick={()=>locate(point)} aria-label={room+' '+(i+1)+' · '+summary(point)+(height?' · 약 '+height+' mm':'')}>
              {symbol(point)}{summary(point)}
              {height && <small>약 {format(height)} mm</small>}
            </button>
          })}
        </section>
      })}
    </div>
  </section>
}
