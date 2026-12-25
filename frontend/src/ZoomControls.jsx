import { Minus, Plus, RotateCcw, Scan } from 'lucide-react'
import { IconButton } from './Controls.jsx'
import { minZoom, maxZoom } from './plan/model.js'
import { zoomLimit } from './zoom.js'

export function ZoomControls({ step, onZoom, zoom, limit, resetLabel, resetText, onReset, children }) {
  const planar = zoom != null
  const boundary = planar ? zoomLimit(zoom, { minZoom, maxZoom }) : limit
  return <div className="view-zoom" role="group" aria-label="확대 및 축소">
    {children}
    {planar && <span className="zoom-value" aria-label="현재 배율">{Math.round(zoom * 100)}%</span>}
    <IconButton label="확대" icon={Plus} onClick={() => onZoom(step)} disabled={boundary === 'in'}/>
    <IconButton label="축소" icon={Minus} onClick={() => onZoom(1 / step)} disabled={boundary === 'out'}/>
    {planar
      ? <IconButton label="화면에 맞추기" text="맞춤" icon={Scan} onClick={() => onZoom(0)}/>
      : <IconButton label={resetLabel} text={resetText}
          icon={RotateCcw} onClick={onReset}/>}
  </div>
}
