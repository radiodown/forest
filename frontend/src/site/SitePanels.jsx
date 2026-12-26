import { useEffect, useState } from 'react'
import { ViewLoading } from '../Controls.jsx'
import { lazyView } from '../lazyView.jsx'
import { overview, site3D } from '../workspace.js'
import './sitePanels.css'

const Site3D = lazyView(()=>import('./Site3D.jsx'))

// loaded3D: also while another tab is open.
export function SitePanels({ active, loaded3D, saved, children, ...props }) {
  const showingPlan = active.id === overview.id
  const [visited, setVisited] = useState(showingPlan)
  useEffect(() => {
    if (showingPlan) setVisited(true)
  }, [showingPlan])

  // Keep the map's camera and layer choices after its first visit.
  return <>
    {(showingPlan || visited) &&
      <div className="site-plan-panel" hidden={!showingPlan}>{children}</div>}
    {loaded3D && <Site3D {...props} hidden={active.id !== site3D.id} saved={saved.current}
      loading={<ViewLoading backdrop="site">단지 3D를 불러오는 중…</ViewLoading>}/>}
  </>
}
