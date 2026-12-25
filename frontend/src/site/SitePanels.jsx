import { lazy, Suspense, useEffect, useState } from 'react'
import { overview, site3D } from '../workspace.js'
import './sitePanels.css'

const Site3D = lazy(()=>import('./Site3D.jsx'))

export function SitePanels({ active, saved, children, ...props }) {
  const showingPlan = active.id === overview.id
  const [visited, setVisited] = useState(showingPlan)
  useEffect(() => {
    if (showingPlan) setVisited(true)
  }, [showingPlan])

  // Keep the map's camera and layer choices after its first visit.
  return <>
    {(showingPlan || visited) &&
      <div className="site-plan-panel" hidden={!showingPlan}>{children}</div>}
    {active.id === site3D.id && <Suspense fallback={<p role="status">단지 3D를 불러오는 중…</p>}>
      <Site3D {...props} saved={saved.current}/>
    </Suspense>}
  </>
}
