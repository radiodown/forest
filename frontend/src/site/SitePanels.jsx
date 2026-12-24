import { useEffect, useState } from 'react'
import { Box, Layers } from 'lucide-react'
import { overview, site3D } from '../workspace.js'
import './sitePanels.css'

export function SitePanels({ active, onShowPlan, children }) {
  const showingPlan = active.id === overview.id
  const [visited, setVisited] = useState(showingPlan)
  useEffect(() => {
    if (showingPlan) setVisited(true)
  }, [showingPlan])

  // Keep the map's camera and layer choices after its first visit.
  return <>
    {(showingPlan || visited) &&
      <div className="site-plan-panel" hidden={!showingPlan}>{children}</div>}
    {active.id === site3D.id && <div className="site-preview">
      <Box size={44} strokeWidth={1.3} aria-hidden="true"/>
      <h2>단지 3D 뷰는 준비 중입니다</h2>
      <button type="button" onClick={onShowPlan}><Layers size={16}/>단지 2D로 이동</button>
    </div>}
  </>
}
