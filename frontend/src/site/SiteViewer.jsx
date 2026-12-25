import { useEffect, useMemo, useState } from 'react'
import { Crosshair, Expand } from 'lucide-react'
import { ChoiceGroup, IconButton } from '../Controls.jsx'
import { ZoomControls } from '../ZoomControls.jsx'
import { mapStep } from '../zoom.js'
import { buildingLabel, floors, locate, neighborhoodBox, siteBox } from './site.js'
import { mapBackground, PlanMap, storageColor } from './PlanMap.jsx'
import { stallColors } from './Basement.jsx'
import { SiteLayers } from './SiteLayers.jsx'
import { SiteInfo } from './SiteInfo.jsx'
import { useSiteAnalysis } from './SiteAnalysis.jsx'
import { useMapView } from './useMapView.js'

export default function SiteViewer({ complex, building, site, siteStatus, mobilePanel, onSite, onSelect, onLine, cad, error, retry, layers, active }) {
  const {floor, detail, place} = site
  const {visible, setVisible} = layers
  const [open, setOpen] = useState(false)
  const level = floors[floor]
  const analysis = useSiteAnalysis(building,site,cad,onSite)
  const point = useMemo(()=>place
    ? [place.x, place.y] : detail ? null : buildingLabel(floor,building.id), [place,building,detail,floor])
  const frame = place?.layer ? [place.x-48,place.y-48,place.x+48,place.y+48] : analysis.result?.frame
  const ground = floor === 'G'
  const box = detail ? level.detail : ground ? neighborhoodBox : siteBox
  const {zoom, labelZoom, zoomBy, locate:focus, svgProps} = useMapView(box,point,frame)
  // Only explicit navigation to a building or place reveals its hidden label.
  useEffect(()=>{
    const key = place?.layer ?? (place?.category==='plant'?'showPlant':'showPlaces')
    if (place) setVisible(prev => prev[key] ? prev : {...prev,[key]:true})
  },[place,setVisible])
  useEffect(()=>{
    setVisible(prev => prev.showBuildings ? prev : {...prev,showBuildings:true})
  },[building.id,setVisible])
  const pick = id => {
    if (!visible.showBuildings) setVisible(prev=>({...prev,showBuildings:true}))
    onSelect(complex.buildings.find(b=>b.id===id))
  }
  const view = (next, closeUp = false) => {
    onSite({ floor:next, detail:closeUp, place:null })
  }
  return <div className="site-viewer" style={{'--map':mapBackground[floor]}} onPointerDown={e=>{
    if (open && !e.target.closest('.plan-layers')) setOpen(false)
  }}>
    <div className="site-tools">
      <ChoiceGroup className="site-levels" label="도면 층 선택">
        {Object.entries(floors).map(([key,level])=>
          <button key={key} tabIndex={floor===key ? 0 : -1} aria-pressed={floor===key} title={level.title} onClick={()=>view(key)}>
            {key==='G'?'지상층':key}
          </button>)}
      </ChoiceGroup>
      {!ground && <button className="site-detail" aria-pressed={detail} onClick={()=>view(floor,!detail)}>
        <Expand size={14}/>{detail?'전체 배치':'커뮤니티 상세'}
      </button>}
    </div>
    <div className="site-stage">
      <SiteLayers layers={layers} open={open} onOpenChange={setOpen} {...{floor,detail}} onFloor={view}
        onHide={key=>{
          if (place && (key===place.layer || (key===null && place.layer) ||
            (key==='showPlant' && place.category==='plant') ||
            (key==='showPlaces' && !place.layer && place.category!=='plant'))) view(floor,detail)
        }}/>
      <svg className="site-map" aria-label={level.title+(detail?' 커뮤니티 상세도':' 단지 배치도')} {...svgProps}>
        {cad && <PlanMap {...{floor,detail,place,building,cad}} {...visible}
          zoom={labelZoom} onSelect={pick} onPlace={item=>onSite(locate(item))} analysis={analysis.result}/>}
      </svg>
      <ZoomControls zoom={zoom} step={mapStep} onZoom={zoomBy}>
        <IconButton label="선택 위치 확대" text="위치" icon={Crosshair} onClick={focus} disabled={!point}/>
      </ZoomControls>
      {!cad && <div role="status" className="site-loading">{error
        ? <>도면을 불러오지 못했습니다. <button onClick={retry}>다시 시도</button></>
        : '단지 도면을 불러오는 중…'}</div>}
    </div>
    <SiteInfo {...{complex,building,site,siteStatus,mobilePanel,analysis,active,onLine,visible}}
      colors={{...stallColors,storage:storageColor}} onClose={()=>view(floor)}/>
  </div>
}
