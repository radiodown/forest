import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import {
  Box, Building2, ChevronRight, DraftingCompass, House, Keyboard, Layers, Maximize, Minimize,
  MapPin, PanelLeft, Settings,
} from 'lucide-react'
import { Dialog, IconButton, StatusBar, TypeIcon } from './Controls.jsx'
import { Explorer, modes } from './Explorer.jsx'
import { migrateFavorites } from './favorites.js'
import { contractFor, homesIn, restoreContract, sameHome, viewerSettings } from './home/contract.js'
import { MyHome } from './home/MyHome.jsx'
import { Search } from './Search.jsx'
import { SettingsPanel } from './SettingsPanel.jsx'
import { Tabs } from './Tabs.jsx'
import { PlanViewer } from './plan/PlanViewer.jsx'
import { resolveHome } from './plan/placement.js'
import { floors, locate } from './site/site.js'
import { SitePanels } from './site/SitePanels.jsx'
import { complexUrl, useResource } from './useResource.js'
import { hasModel, modelTypes, windowSeat } from './unit/types.js'
import { initialWorkspace, myHomeTab, overview, planTab, settingsTab, site3D, siteTabs, unitTab, workspaceReducer, workspaceSnapshot } from './workspace.js'

const UnitViewer = lazy(() => import('./unit/UnitViewer.jsx'))
const SiteViewer = lazy(() => import('./site/SiteWorkspace.jsx'))

function readPreference(key) {
  try { return JSON.parse(localStorage.getItem(key)) }
  catch { return null }
}

function writePreference(key, value) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch { return false }
}

function usePreference(key, fallback) {
  const [value, setValue] = useState(() =>
    readPreference(key) ?? (typeof fallback === 'function' ? fallback() : fallback))
  useEffect(() => { writePreference(key, value) }, [key, value])
  return [value, setValue]
}

function useFavorites(buildings) {
  const [ids, setIds] = usePreference('forest.treeFavorites', () =>
    migrateFavorites(buildings, readPreference('forest.favorites'), readPreference('forest.favoriteTypes')))
  const saved = new Set(ids)
  return {
    has: id => saved.has(id),
    toggle: id => setIds(list => list.includes(id) ? list.filter(value => value !== id) : [...list, id]),
  }
}

function useHomeOptions(complex, building, inMyHome, viewedHome) {
  const [saved, setSaved] = useState(() => restoreContract(complex, readPreference('forest.myHome')))
  const [edits, setDraft] = useState(null)
  const [preview, setPreview] = useState(null)
  const [byType, setByType] = useState({})
  const [toggledDoors, setToggledDoors] = useState({})
  const viewed = viewedHome ? contractFor(viewedHome, viewerSettings(viewedHome, saved, preview, byType)) : null
  const draft = edits ?? saved ?? viewed ?? { buildingId: building.id, number: '' }
  const currentBuilding = inMyHome ? complex.buildings.find(b => b.id === draft.buildingId) : building
  const units = useMemo(() => inMyHome ? homesIn(currentBuilding) : [], [inMyHome, currentBuilding])
  const home = units.find(item => item.number === draft.number)

  function onSave(record) {
    if (!writePreference('forest.myHome', record)) return false
    setSaved(record)
    setPreview(null)
    setDraft(record ? null : { buildingId: draft.buildingId, number: '' })
    return true
  }

  function previewDraft() {
    setDraft(draft)
    setPreview(contractFor(home, draft))
  }

  function viewerProps(address) {
    const { typeId, buildingId, number } = address
    const { expanded = true, selection } = viewerSettings(address, saved, preview, byType)
    const doorKey = [buildingId, number, expanded].join('/')
    function toggleDoor(id) {
      setToggledDoors(prev => {
        const toggled = new Set(prev[doorKey])
        if (!toggled.delete(id)) toggled.add(id)
        return { ...prev, [doorKey]: toggled }
      })
    }
    function change(values) {
      if (sameHome(address, saved) || sameHome(address, preview)) {
        setPreview({ buildingId, number, expanded, selection, ...values })
      } else {
        setByType(prev => ({ ...prev, [typeId]: { ...prev[typeId], ...values } }))
      }
    }
    return {
      home: address,
      toggledDoors: toggledDoors[doorKey], toggleDoor,
      expansion: hasModel(typeId) ? [expanded, expanded => change({ expanded })] : undefined,
      options: [selection, selection => change({ selection })],
    }
  }

  const editor = { complex, home, units, draft, setDraft, saved, viewed, onSave }
  return { editor, currentBuilding, previewDraft, viewerProps }
}

function Sidebar({ visible, onClose, children }) {
  const [widths, setWidths] = usePreference('forest.sidebarWidths', {})
  const [viewport, setViewport] = useState(window.innerWidth)
  const [drag, setDrag] = useState(null)

  useEffect(() => {
    function resize() {
      setViewport(window.innerWidth)
      setDrag(null)
    }
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])

  const mobile = viewport <= 680
  const layout = mobile ? 'mobile' : 'desktop'
  // Leave room for the activity bar and either a dismiss area or the editor and its gaps.
  const reserved = mobile ? 16 : 320 + 8
  const max = Math.max(0, viewport - 48 - reserved)
  const min = Math.min(200, max)
  const clamp = value => Math.max(min, Math.min(max, Math.round(value)))
  const initial = mobile ? 275 : Math.max(258, Math.min(300, viewport * 0.21))
  const saved = Number.isFinite(widths[layout]) ? widths[layout] : initial
  const width = clamp(drag?.width ?? saved)
  const save = value => setWidths({ ...widths, [layout]: value })

  function start(event) {
    if (event.button !== 0 || !event.isPrimary) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag({ id: event.pointerId, offset: event.clientX - width, width })
  }

  function resizeByKey(event) {
    const next = { ArrowLeft: width - 10, ArrowRight: width + 10, Home: min, End: max }
    if (!Object.hasOwn(next, event.key)) return
    event.preventDefault()
    save(clamp(next[event.key]))
  }

  return (
    <div className="sidebar" hidden={!visible} style={{ '--sidebar-width': width + 'px' }}>
      {children}
      <div className="sidebar-resizer" role="separator" tabIndex={0}
        aria-label="사이드바 너비" aria-controls="explorer" aria-orientation="vertical"
        aria-valuemin={min} aria-valuemax={max} aria-valuenow={width} aria-valuetext={width + '픽셀'}
        title="드래그하거나 방향키로 너비 조절 · 두 번 클릭하여 기본 너비로 복원"
        data-dragging={Boolean(drag)} onKeyDown={resizeByKey} onDoubleClick={() => save(null)}
        onPointerDown={start}
        onPointerMove={event => {
          if (drag?.id === event.pointerId) setDrag({ ...drag, width: event.clientX - drag.offset })
        }}
        onPointerUp={event => {
          if (drag?.id !== event.pointerId) return
          const finalWidth = clamp(event.clientX - drag.offset)
          if (finalWidth !== clamp(saved)) save(finalWidth)
          setDrag(null)
        }}
        onLostPointerCapture={() => setDrag(null)} />
      <button className="backdrop" aria-label="탐색 닫기" onClick={onClose} />
    </div>
  )
}

function TitleBar({ theme, visible, toggleSidebar, children }) {
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement))
  useEffect(() => {
    function sync() { setFullscreen(Boolean(document.fullscreenElement)) }
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  return (
    <header className="titlebar">
      <div className="brand">
        <img src={theme === 'light' ? '/hdc.png' : '/hdc-white.png'} alt="HDC" />
      </div>
      {children ?? <Search />}
      <div className="actions">
        <IconButton label={visible ? '사이드바 숨기기' : '사이드바 표시'} icon={PanelLeft}
          aria-expanded={visible} disabled={!toggleSidebar} onClick={toggleSidebar} />
        {document.fullscreenEnabled && <IconButton label={fullscreen ? '전체 화면 종료' : '전체 화면'}
          icon={fullscreen ? Minimize : Maximize}
          onClick={() => fullscreen ? document.exitFullscreen() : document.documentElement.requestFullscreen()} />}
      </div>
    </header>
  )
}

function linkedTab() {
  return [...siteTabs, myHomeTab].find(tab => tab.hash === location.hash)
}

function Workbench({ complex, theme, setTheme }) {
  const [workspace, dispatch] = useReducer(workspaceReducer, complex, data => {
    const state = initialWorkspace(data, readPreference('forest.workspace'))
    const tab = linkedTab()
    return tab ? workspaceReducer(state, { type:'open', tab }) : state
  })
  useEffect(() => { writePreference('forest.workspace', workspaceSnapshot(workspace)) }, [workspace])
  const { building, active, tabs, returnTab } = workspace
  const [site, setSite] = useState({ floor:'G', detail:false, place:null })
  // The workspace always has a default building, even before the first pick.
  const [showLifts, setShowLifts] = useState(false)
  // Camera, home and time of day of the 3D site. Homes use the same light.
  const siteView = useRef({})
  useEffect(() => {
    function openLinkedTab() {
      const tab = linkedTab()
      if (tab) dispatch({ type:'open', tab })
    }
    window.addEventListener('hashchange', openLinkedTab)
    return () => window.removeEventListener('hashchange', openLinkedTab)
  }, [])
  useEffect(() => {
    if (linkedTab() && location.hash !== active.hash) {
      history.replaceState(history.state, '', location.pathname + location.search + (active.hash ?? ''))
    }
  }, [active])
  const inSettings = active.kind === 'settings'
  const inMyHome = active.kind === 'home'
  const showingPlan = active.kind === 'plan'
  const showingModel = active.kind === 'unit' && hasModel(active.typeId)
  const [layouts,setLayouts] = useState({})
  const furnishingFor = id=>[layouts[id],value=>setLayouts(prev=>({...prev,[id]:value}))]
  const [homes, setHomes] = usePreference('forest.planHomes', () => Object.fromEntries(
    tabs.filter(t => t.kind === 'plan').map(t => [t.typeId, {buildingId:building.id}])))
  function selectedHome(id) {
    return resolveHome(complex, id, homes[id], homes[id] ? undefined : building.id)
  }
  const home = (showingPlan || showingModel) && selectedHome(active.typeId)
  function chooseHome(id, selection) {
    const { buildingId, line, floor } = resolveHome(complex, id, selection)
    setHomes(prev => ({ ...prev, [id]: { buildingId, line, floor } }))
  }
  const view = returnTab ?? active
  const viewedHome = inMyHome && view.typeId && selectedHome(view.typeId)
  const { editor, currentBuilding, previewDraft, viewerProps } = useHomeOptions(complex, building, inMyHome, viewedHome)
  const selection = inMyHome ? { ...active, typeId: editor.home?.typeId } : view
  const place = selection.id === overview.id ? site.place : null
  const unit = useResource(selection.typeId ? complexUrl + '/unit-types/' + selection.typeId : null)
  const [visible, setVisible] = useState(() => !matchMedia('(max-width: 680px)').matches)
  const [buildingMode, setBuildingMode] = useState('complex')
  const mode = view.kind === 'unit' ? 'types' : view.kind === 'plan' ? 'plans' : buildingMode
  const searchInput = useRef(null)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const favorites = useFavorites(complex.buildings)
  const [showInfo, setShowInfo] = usePreference('forest.showInfo', true)
  const [compact, setCompact] = usePreference('forest.compact', false)
  const toggleSidebar = () => setVisible(value => !value)
  const onSelect = item => {
    setSite(current => ({ floor:current.floor, detail:false, place:null }))
    setShowLifts(true)
    dispatch({ type: 'building', building: item, keep3D:active.id===site3D.id })
  }
  const openTab = tab => {
    dispatch({ type: 'open', tab })
    if (matchMedia('(max-width: 680px)').matches) setVisible(false)
  }
  const findType = id => complex.unitTypes.find(type => type.id === id)
  const openHome = (id, buildingId, tab) => {
    if (editor.home?.typeId === id && (!buildingId || buildingId === editor.home.buildingId)) {
      return previewHome(tab)
    }
    const preferred = buildingId ?? (active.typeId && homes[id] ? undefined : (home?.buildingId ?? building.id))
    chooseHome(id, resolveHome(complex, id, homes[id], preferred))
    openTab(tab(findType(id)))
  }
  const onOpen = (id, buildingId) => hasModel(id)
    ? openHome(id, buildingId, unitTab) : openTab(unitTab(findType(id)))
  const onPlan = (id, buildingId) => openHome(id, buildingId, planTab)
  const onLine = ({buildingId, line, typeId, firstFloor, floor=firstFloor}, tab=planTab) => {
    chooseHome(typeId, {buildingId,line,floor})
    openTab(tab(findType(typeId)))
  }
  // Only for the visit that starts here. Coming back later opens the plan.
  const [arrival, setArrival] = useState(null)
  useEffect(() => { if (active.id !== arrival?.tabId) setArrival(null) }, [active, arrival])
  const onOutlook = row => {
    setArrival({ tabId:unitTab(findType(row.typeId)).id, room:windowSeat })
    onLine(row, unitTab)
  }
  function previewHome(tab) {
    previewDraft()
    onLine(editor.home, tab)
  }
  const onPlace = place => {
    setSite(locate(place))
    openTab(overview)
  }

  function switchMode(next) {
    if (next === mode && !returnTab) return toggleSidebar()
    setVisible(next !== 'types' || !matchMedia('(max-width: 680px)').matches)
    if (next === 'types' || next === 'plans') {
      if (editor.home) return previewHome(next === 'types' ? unitTab : planTab)
      const type = (next === 'types' ? findType(hasModel(view.typeId)?view.typeId:modelTypes[0])
        : findType(view.typeId) ?? findType('84B')) ?? complex.unitTypes[0]
      if (type) dispatch({ type: 'open', tab: next === 'types' ? unitTab(type) : planTab(type) })
    } else {
      setBuildingMode(next)
      dispatch({ type: 'open', tab: overview })
    }
  }

  useEffect(() => {
    function shortcut(event) {
      if (showShortcuts) return
      const key = event.key.toLowerCase()
      if (key === 'escape' && matchMedia('(max-width: 680px)').matches) setVisible(false)
      if (!(event.ctrlKey || event.metaKey) || !['k', 'b'].includes(key)) return
      event.preventDefault()
      if (key === 'k') {
        searchInput.current.focus()
        searchInput.current.select()
      } else setVisible(value => !value)
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [showShortcuts])

  return (
    <>
      <TitleBar theme={theme} visible={visible} toggleSidebar={toggleSidebar}>
        <Search inputRef={searchInput} {...{ complex, onOpen, onPlan, onPlace }} onSelect={item=>{
          onSelect(item)
          if (matchMedia('(max-width: 680px)').matches) setVisible(false)
        }}/>
      </TitleBar>
      <div className={compact ? 'body compact' : 'body'}>
        <nav aria-label="탐색 도구">
          {Object.entries(modes).map(([id, { label, icon }]) =>
            <IconButton key={id} label={label} icon={icon} size={23} aria-pressed={visible && !inMyHome && id === mode}
              onClick={() => switchMode(id)} />)}
          <IconButton label={myHomeTab.name} icon={House} size={23} aria-pressed={inMyHome}
            onClick={() => openTab(myHomeTab)} />
          <div className="spacer" />
          <IconButton label="키보드 단축키" icon={Keyboard} size={22} onClick={() => setShowShortcuts(true)} />
          <IconButton label={settingsTab.name} icon={Settings} size={22} aria-pressed={inSettings}
            onClick={() => openTab(settingsTab)} />
        </nav>
        <Sidebar visible={visible} onClose={toggleSidebar}>
          <Explorer key={mode === 'favorites' ? 'favorites' : 'explorer'}
            {...{ mode, complex, onSelect, onOpen, onPlan, favorites, showInfo }}
            building={currentBuilding}
            place={place}
            active={selection}
            unit={unit.data} />
        </Sidebar>
        <main>
          <Tabs {...{ tabs, active, dispatch }} />
          {!inSettings && !inMyHome && <div className="path">
            <span className="complex-path"><Layers size={15} />{complex.name}<ChevronRight size={13} /></span>
            {active.typeId ? <>
              {home ? <div className="home-choice">
                {showingPlan ? <DraftingCompass size={15} /> : <Box size={15} />}
                <select aria-label="동" value={home.buildingId}
                  onChange={e => chooseHome(active.typeId, { ...home, buildingId:e.target.value })}>
                  {complex.buildings.filter(b => b.typeIds.includes(active.typeId)).map(b =>
                    <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <select aria-label="호 라인" value={home.line}
                  onChange={e => chooseHome(active.typeId, { ...home, line:Number(e.target.value) })}>
                  {complex.buildings.find(b => b.id === home.buildingId).placements
                    .filter(p => p.typeId === active.typeId).map(p =>
                      <option key={p.line} value={p.line}>{p.line}호 라인</option>)}
                </select>
                <select aria-label="층" value={home.floor}
                  onChange={e => chooseHome(active.typeId, { ...home, floor:Number(e.target.value) })}>
                  {Array.from({length:home.lastFloor-home.firstFloor+1}, (_,i) => i+home.firstFloor)
                    .map(n => <option key={n} value={n}>{n}층</option>)}
                </select>
              </div> : modes[mode].label}
              <ChevronRight size={13} /><TypeIcon id={active.typeId} />{active.name}
              {hasModel(active.typeId) && <button className="switch-unit-view"
                onClick={() => showingPlan ? onOpen(active.typeId) : onPlan(active.typeId)}>
                {showingPlan ? <><Box size={14} />3D</> : <><DraftingCompass size={14} />도면</>}
              </button>}
            </> : active.id === site3D.id ? <><Box size={15}/>{site3D.name}</> :
              <>
                {floors[site.floor].title}<ChevronRight size={13}/>
                {site.place ? <><MapPin size={14}/>{site.place.name}</> : site.detail ? '커뮤니티' :
                  <button onClick={() => onSelect(building)}><Building2 size={15} />{building.name}</button>}
              </>
            }
          </div>}
          <section id="workspace" role="tabpanel" aria-labelledby={'tab-' + active.id}>
            <SitePanels saved={siteView} {...{active,complex,building,onSelect,onLine,onOutlook,showLifts,setShowLifts}}
              onUnit={row=>onLine(row,unitTab)} onShowPlan={() => openTab(overview)}>
              <Suspense fallback={<p role="status">단지 도면을 불러오는 중…</p>}>
                <SiteViewer {...{complex,building,site,onLine,onOutlook,onSelect}} onSite={setSite} active={active.id===overview.id}/>
              </Suspense>
            </SitePanels>
            {tabs.filter(tab => tab.kind === 'plan').map(tab =>
              <PlanViewer key={tab.id} active={active.id === tab.id} {...viewerProps(selectedHome(tab.typeId))}
                unit={unit.data?.id === tab.typeId ? unit.data : null} />)}
            {showingModel && <Suspense fallback={<p role="status">{active.typeId} 3D 뷰어를 불러오는 중…</p>}>
              <UnitViewer key={active.typeId} {...viewerProps(home)} furnishing={furnishingFor(active.typeId)} siteView={siteView}
                startRoom={arrival?.tabId === active.id ? arrival.room : undefined}
                onPlan={() => onPlan(active.typeId)} />
            </Suspense>}
            {active.kind === 'unit' && !showingModel && <div className="unit-alternatives">
              <p>현재 3D는 {modelTypes.join(' · ')}에서 볼 수 있습니다.</p>
              {modelTypes.map(id=><button key={id} onClick={() => onOpen(id)}>{id} 3D 열기</button>)}
              <button onClick={() => onPlan(active.typeId)}>{active.name} 도면 열기</button>
            </div>}
            {inMyHome && <MyHome {...editor} area={unit.data?.area}
              onPlan={() => previewHome(planTab)} onUnit={() => previewHome(unitTab)} />}
            {inSettings && <SettingsPanel {...{ theme, setTheme, showInfo, setShowInfo, compact, setCompact }} />}
          </section>
        </main>
      </div>
      <StatusBar resource={unit} active={inMyHome ? active : view} {...{ building, complex, home, place }}/>
      {showShortcuts &&
        <Dialog title="키보드 단축키" onClose={() => setShowShortcuts(false)}>
          <div className="option">빠른 검색<kbd>Ctrl K</kbd></div>
          <div className="option">사이드바 표시 / 숨기기<kbd>Ctrl B</kbd></div>
          <div className="option">사이드바 경계에서 너비 조절<kbd>← →</kbd></div>
          <div className="option">단지·세대 3D 시점 이동<kbd>W A S D</kbd></div>
          <div className="option">단지·세대 3D 시점 낮추기 / 높이기<kbd>Q E</kbd></div>
          <div className="option">세대 3D 실내에서 가까운 문·내창 여닫기<kbd>F</kbd></div>
          <div className="option">탭에서 이전 / 다음 탭 선택<kbd>← →</kbd></div>
          <div className="option">탭 메뉴 열기<kbd>Shift F10</kbd></div>
          <div className="option">선택한 탭 닫기<kbd>Delete</kbd></div>
        </Dialog>}
    </>
  )
}

export function App() {
  const [theme, setTheme] = usePreference('forest.theme', 'dark')
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    const panel = getComputedStyle(document.documentElement).getPropertyValue('--panel').trim()
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', panel)
  }, [theme])
  const resource = useResource(complexUrl)
  if (resource.data) return <Workbench complex={resource.data} theme={theme} setTheme={setTheme} />
  return <>
    <TitleBar theme={theme} />
    <div className="body">
      <aside>
        <header><h2>단지 탐색</h2></header>
        <p>{resource.error ? '단지 정보를 불러오지 못했습니다.' : '단지 정보를 불러오는 중…'}</p>
        {resource.error && <button className="retry" onClick={resource.retry}>다시 시도</button>}
      </aside>
      <main />
    </div>
    <StatusBar resource={resource} />
  </>
}
