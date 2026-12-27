import { useEffect, useState } from 'react'
import { ViewLoading } from '../Controls.jsx'
import { lazyView } from '../lazyView.jsx'
import { overview, site3D } from '../workspace.js'
import './sitePanels.css'

const Site3D = lazyView(()=>import('./Site3D.jsx'))

// opened3D: the 3D tab has been shown before. asleep: too long ago to stay loaded.
export function SitePanels({ active, opened3D, asleep, children, ...props }) {
  const showingPlan = active.id === overview.id
  const [visited, setVisited] = useState(showingPlan)
  useEffect(() => {
    if (showingPlan) setVisited(true)
  }, [showingPlan])

  // Keep the map's camera and layer choices after its first visit.
  return <>
    {(showingPlan || visited) &&
      <div className="site-plan-panel" hidden={!showingPlan}>{children}</div>}
    {opened3D && <Site3D {...props} hidden={active.id !== site3D.id} asleep={asleep}
      loading={<ViewLoading backdrop="site">단지 3D를 불러오는 중…</ViewLoading>}/>}
  </>
}
