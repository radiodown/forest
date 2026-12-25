import { useState } from 'react'
import {
  Accessibility, ArrowUpDown, Bike, Building2, BusFront, Car, ChartNoAxesColumn,
  Columns3, DoorOpen, Factory, Footprints, Mail, Motorbike, Package, Recycle,
  Tags, Trash2, Truck, UtilityPole, Waves, Wind, Zap,
} from 'lucide-react'
import { LayerMenu, LayerToggle } from '../LayerMenu.jsx'
import { symbols } from './amenities.js'

export const markerIcons = {
  door:DoorOpen, lift:ArrowUpDown, stair:ChartNoAxesColumn, pilotis:Columns3,
  bins:Recycle, racks:Bike, mail:Mail, moto:Motorbike, pickup:BusFront, loading:Truck,
  vehicle:Car, inlet:Wind, outlet:Wind, waste:Trash2, tank:Waves, electricRoom:UtilityPole,
}

const groups = [
  ['기본 정보', [
    ['showBuildings','동 번호',Building2],
    ['showPlaces','시설명',Tags],
    ['showDoors','동 출입구',DoorOpen],
    ['showPilotis','필로티',Columns3,'G'],
    ['showWalk','보행 통로',Footprints,'G'],
  ]],
  ['생활 편의', [
    ['showBins','분리수거장',Recycle,'G',true],
    ['showRacks','자전거 보관소',Bike,'G',true],
    ['showMail','우편함·택배함',Mail,'B1',true],
    ['showLifts','외부 엘리베이터',ArrowUpDown],
    ['showStairs','외부 계단',ChartNoAxesColumn,'G B1'],
  ]],
  ['주차·교통', [
    ['showAccessible','장애인전용 주차구역',Accessibility],
    ['showEV','전기차 주차구역',Zap,'B1'],
    ['showMoto','이륜차 주차구역',Motorbike,'B1'],
    ['showPickup','승하차 구역',BusFront,'G'],
    ['showLoading','하역장·조업 주차',Truck,'B1'],
    ['showVehicle','차량 출입구',Car,'B1'],
  ]],
  ['설비·주변 환경', [
    ['showStorage','세대창고',Package,'B2'],
    ['showAir','급기·배기구',Wind],
    ['showWaste','쓰레기 처리장',Trash2,'B1'],
    ['showTanks','우수저류조',Waves,'B2'],
    ['showElectricRooms','동 전기실',UtilityPole,'B1'],
    ['showPlant','기계·전기 설비',Factory,'B2'],
  ]],
]
const enabled = new Set(['showBuildings','showPlaces','showAccessible','showEV','showStorage','showPlant'])
export const defaults = Object.fromEntries(groups.flatMap(([,items])=>items.map(([key])=>[key,enabled.has(key)])))

export function useSiteLayers() {
  const [visible, setVisible] = useState(defaults)
  return { visible, setVisible }
}

export function SiteLayers({ layers, open, onOpenChange, floor, detail, onFloor, onHide }) {
  const { visible, setVisible } = layers
  function toggle(key, levels) {
    const next = !visible[key]
    setVisible(prev => ({...prev, [key]:next}))
    if (!next) onHide(key)
    else if (levels && !levels.split(' ').includes(floor)) onFloor(levels.split(' ')[0])
    else if (detail && key!=='showPlaces' && key!=='showAccessible') onFloor(floor)
  }

  return <LayerMenu open={open} onOpenChange={onOpenChange} onReset={()=>{
    setVisible(defaults)
    onHide(null)
  }}>
    {groups.map(([title,items])=><div key={title}>
      <div className="layer-section">{title}</div>
      {items.map(([key, name, Icon, levels, estimate])=>{
        const color = Object.values(symbols).find(s=>s[2]===key)?.[1]
        const otherFloor = levels && !levels.split(' ').includes(floor)
        const target = levels?.split(' ')[0]
        const jump = !visible[key] && otherFloor
        return <LayerToggle key={key} name={name} enabled={visible[key]}
          title={name+(visible[key]?' 숨기기':jump?' 표시 · '+levels.split(' ')[0]+'로 이동':' 표시')}
          onClick={()=>toggle(key,levels)}>
          <Icon size={16} className={color && visible[key]?'site-color-icon':undefined}
            style={{'--mark':color}}/>{name}
          {estimate && <small className="site-approx">추정</small>}
          {levels && <small>{jump ? '→ '+target : otherFloor ? target+' 켜짐' : levels.replace(' ','·')}</small>}
        </LayerToggle>
      })}
    </div>)}
    <details className="layer-note"><summary>표시 기준</summary>G는 지상층입니다. 화살표는 항목을 켤 때 이동할 층입니다. 점선 테두리는 추정 위치입니다.</details>
  </LayerMenu>
}
