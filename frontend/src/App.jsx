import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react'
import {
  Box, Building2, ChevronRight, DraftingCompass, House, Keyboard, Layers, Maximize, Minimize,
  MapPin, PanelLeft, Settings, Sofa,
} from 'lucide-react'
import { BalconyChoice, Dialog, IconButton, IconButtons, StatusBar, TypeIcon, ViewLoading } from './Controls.jsx'
import { Explorer, modes } from './Explorer.jsx'
import { complex } from './complex/complex.js'
import { migrateFavorites } from './favorites.js'
import { useDecor } from './decor/useDecor.js'
import { contractFor, homesIn, restoreContract, sameHome, viewerSettings } from './home/contract.js'
import { MyHome } from './home/MyHome.jsx'
import { Search } from './Search.jsx'
import { SettingsPanel } from './SettingsPanel.jsx'
import { Tabs } from './Tabs.jsx'
import { lazyView } from './lazyView.jsx'
import { PlanViewer } from './plan/PlanViewer.jsx'
import { readPreference, usePreference, writePreference } from './preferences.js'
import { resolveHome } from './plan/placement.js'
import { floors, locate } from './site/site.js'
import { SitePanels } from './site/SitePanels.jsx'
import { hasModel, modelTypes, windowSeat } from './unit/types.js'
import {
  decorTab, initialWorkspace, myHomeTab, overview, planTab, recent3D, settingsTab, site3D, siteTabs, unitTab, workspaceReducer, workspaceSnapshot,
} from './workspace.js'

const UnitViewer = lazyView(() => import('./unit/UnitViewer.jsx'))
const DecorView = lazyView(() => import('./decor/DecorView.jsx'))
const DecorList = lazyView(() => import('./decor/DecorList.jsx'))
const SiteViewer = lazyView(() => import('./site/SiteWorkspace.jsx'))

// Building a 3D view again takes up to a second, so the last ones stay loaded
// behind the other tabs. A living room fills 750 MB of graphics memory while
// it is shown, and 450 MB while it is not. The older ones only keep their last
// picture, some 10 MB, to show while they are built again.
const max3D = matchMedia('(pointer: coarse)').matches ? 1 : 2

// A phone can be wider than 680px when held sideways.
const mobileLayout = matchMedia('(max-width: 680px), (pointer: coarse) and (max-height: 540px)')
function subscribeLayout(notify) {
  mobileLayout.addEventListener('change', notify)
  return () => mobileLayout.removeEventListener('change', notify)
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

// kind: the furniture list has a width of its own.
function Sidebar({ kind, mobile, visible, onClose, children }) {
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

  const layout = kind + (mobile ? 'mobile' : 'desktop')
  // Leave room for the activity bar and either a dismiss area or the editor and its gaps.
  const reserved = mobile ? 16 : 320 + 8
  const max = Math.max(0, viewport - 48 - reserved)
  const min = Math.min(200, max)
  const clamp = value => Math.max(min, Math.min(max, Math.round(value)))
  const initial = kind ? 300 : mobile ? 244 : Math.max(232, Math.min(260, viewport * 0.18))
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

function TitleBar({ theme, mobile, visible, toggleSidebar, children }) {
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement))
  useEffect(() => {
    function sync() { setFullscreen(Boolean(document.fullscreenElement)) }
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  return (
    <header className="titlebar" data-sidebar-open={visible}>
      <div className="brand">
        <img src={import.meta.env.BASE_URL + (theme === 'light' ? 'hdc.png' : 'hdc-white.png')} alt="HDC" />
      </div>
      {children}
      {!mobile && <div className="actions">
        <IconButton label={visible ? '사이드바 숨기기' : '사이드바 표시'} icon={PanelLeft} text="사이드바"
          aria-expanded={visible} onClick={toggleSidebar} />
        {document.fullscreenEnabled && <IconButton label={fullscreen ? '전체 화면 종료' : '전체 화면'}
          text={fullscreen ? '화면 종료' : '전체 화면'} icon={fullscreen ? Minimize : Maximize}
          onClick={() => fullscreen ? document.exitFullscreen() : document.documentElement.requestFullscreen()} />}
      </div>}
    </header>
  )
}

function HomeChoice({ home, mobile, icon: Icon, types, onChange }) {
  const { typeId, buildingId, line, floor, firstFloor, lastFloor } = home
  const change = values => onChange({ typeId, buildingId, line, floor, ...values })
  return <div className="home-choice">
    <Icon size={15} />
    {types && <select aria-label="타입" value={typeId} onChange={e => change({ typeId: e.target.value })}>
      {types.map(id => <option key={id}>{id}</option>)}
    </select>}
    <select aria-label="동" value={buildingId} onChange={e => change({ buildingId: e.target.value })}>
      {complex.buildings.filter(b => b.typeIds.includes(typeId)).map(b =>
        <option key={b.id} value={b.id}>{b.name}</option>)}
    </select>
    <select aria-label="호 라인" value={line} onChange={e => change({ line: Number(e.target.value) })}>
      {complex.buildings.find(b => b.id === buildingId).placements.filter(p => p.typeId === typeId).map(p =>
        <option key={p.line} value={p.line}>{p.line}호{!mobile && ' 라인'}</option>)}
    </select>
    <select aria-label="층" value={floor} onChange={e => change({ floor: Number(e.target.value) })}>
      {Array.from({ length: lastFloor - firstFloor + 1 }, (_, i) => i + firstFloor)
        .map(n => <option key={n} value={n}>{n}층</option>)}
    </select>
  </div>
}

function linkedTab() {
  return [...siteTabs, myHomeTab, decorTab].find(tab => tab.hash === location.hash)
}

function Workbench({ theme, setTheme }) {
  const mobile = useSyncExternalStore(subscribeLayout, () => mobileLayout.matches)
  const [workspace, dispatch] = useReducer(workspaceReducer, complex, data => {
    const state = initialWorkspace(data, readPreference('forest.workspace'))
    const tab = linkedTab()
    return tab ? workspaceReducer(state, { type:'open', tab }) : state
  })
  useEffect(() => { writePreference('forest.workspace', workspaceSnapshot(workspace)) }, [workspace])
  const { building, active, tabs, returnTab } = workspace
  const [site, setSite] = useState({ floor:'G', detail:false, place:null })
  const [siteStatus, setSiteStatus] = useState(null)
  const [sitePanelOpen, setSitePanelOpen] = useState(false)
  const mobilePanel = mobile && { open:sitePanelOpen, setOpen:setSitePanelOpen }
  // The workspace always has a default building, even before the first pick.
  const [showLifts, setShowLifts] = useState(false)
  // Set in the 3D site. Homes use the same light.
  const siteLight = useRef({ date: '2026-05-15', minutes: 660 })
  const indoorFov = useRef(null)
  const [highQuality, setHighQuality] = usePreference('forest.highQuality', false)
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
  const view = returnTab ?? active
  const [previous3D, setPrevious3D] = useState({ opened: [], loaded: [] })
  const opened3D = recent3D(previous3D.opened, workspace)
  const loaded3D = recent3D(previous3D.loaded, workspace, max3D)
  if (String([opened3D, loaded3D]) !== String([previous3D.opened, previous3D.loaded])) {
    setPrevious3D({ opened: opened3D, loaded: loaded3D })
  }
  const showingModel = !inMyHome && view.kind === 'unit' && hasModel(view.typeId)
  const [layouts,setLayouts] = useState({})
  const furnishingFor = id=>[layouts[id],value=>setLayouts(prev=>({...prev,[id]:value}))]
  const [homes, setHomes] = usePreference('forest.planHomes', () => Object.fromEntries(
    tabs.filter(t => t.kind === 'plan').map(t => [t.typeId, {buildingId:building.id}])))
  function selectedHome(id) {
    return resolveHome(complex, id, homes[id], homes[id] ? undefined : building.id)
  }
  const unitHome = (showingPlan || showingModel) && selectedHome(view.typeId)
  function chooseHome(id, selection) {
    const { buildingId, line, floor } = resolveHome(complex, id, selection)
    setHomes(prev => ({ ...prev, [id]: { buildingId, line, floor } }))
  }
  const findBuilding = id => complex.buildings.find(item => item.id === id)
  const viewedHome = inMyHome && view.typeId && selectedHome(view.typeId)
  const { editor, currentBuilding, previewDraft, viewerProps } = useHomeOptions(complex, building, inMyHome, viewedHome)
  const decorating = active.kind === 'decor'
  // The visitor's own home, until they choose another one.
  const decor = useDecor(chosen => {
    const own = editor.saved && homesIn(findBuilding(editor.saved.buildingId)).find(item => item.number === editor.saved.number)
    const next = chosen && hasModel(chosen.typeId) ? resolveHome(complex, chosen.typeId, chosen)
      : own && hasModel(own.typeId) ? own : selectedHome('84A')
    return viewerProps(next)
  })
  const home = view.kind === 'decor' ? decor.view.home : unitHome
  const selection = inMyHome ? { ...active, typeId: editor.home?.typeId } : view
  const place = selection.id === overview.id ? site.place : null
  const [visible, setVisible] = useState(!mobile)
  const [buildingMode, setBuildingMode] = useState('complex')
  const mode = decorating ? 'decor' : view.kind === 'unit' ? 'types' : view.kind === 'plan' ? 'plans' : buildingMode
  const searchInput = useRef(null)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const favorites = useFavorites(complex.buildings)
  const [showInfo, setShowInfo] = usePreference('forest.showInfo', true)
  const [iconButtons, setIconButtons] = usePreference('forest.iconButtons', true)
  const [compact, setCompact] = usePreference('forest.compact', false)
  const toggleSidebar = () => setVisible(value => !value)
  const onSelect = item => {
    setSite(current => ({ floor:current.floor, detail:false, place:null }))
    if (mobile) setSitePanelOpen(true)
    setShowLifts(true)
    dispatch({ type: 'building', building: item, keep3D:active.id===site3D.id })
  }
  const openTab = tab => {
    dispatch({ type: 'open', tab })
    if (mobile) setVisible(false)
  }
  const findType = id => complex.unitTypes.find(type => type.id === id)
  const unit = findType(selection.typeId)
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
  // Only for the visit that starts here. A later one goes on where this one
  // ended.
  const [arrival, setArrival] = useState(null)
  useEffect(() => { if (active.id !== arrival?.tabId) setArrival(null) }, [active, arrival])
  const onOutlook = row => {
    // The viewer reads this whenever it is shown.
    writePreference('forest.showScenery', true)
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
    setVisible(!mobile || (next === 'decor' ? !decor.layout.items.length : next !== 'types'))
    if (next === 'decor') return dispatch({ type: 'open', tab: decorTab })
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
      if (key === 'escape' && mobile) setVisible(false)
      if (!(event.ctrlKey || event.metaKey) || !['k', 'b'].includes(key)) return
      if (key === 'k' && mobile) return
      event.preventDefault()
      if (key === 'k') {
        searchInput.current.focus()
        searchInput.current.select()
      } else setVisible(value => !value)
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [showShortcuts, mobile])

  const currentViewer = home && viewerProps(home)
  const viewerFor = tab => active.id === tab.id ? currentViewer : viewerProps(selectedHome(tab.typeId))
  const path = !inSettings && !inMyHome && (!mobile || active.typeId || decorating) && <div className="path">
    {!mobile && <span className="complex-path"><Layers size={15} />{complex.name}<ChevronRight size={13} /></span>}
    {decorating ? <>
      <HomeChoice {...{home,mobile}} icon={Sofa} types={modelTypes}
        onChange={next => decor.setHome(resolveHome(complex, next.typeId, next))}/>
      {mobile ? <BalconyChoice expanded={decor.view.expansion[0]} onChange={decor.view.expansion[1]}/>
        : <><ChevronRight size={13} />{active.name}</>}
    </> : active.typeId ? <>
      {home ? <HomeChoice {...{home,mobile}} icon={showingPlan ? DraftingCompass : Box}
        onChange={next => chooseHome(active.typeId, next)}/> : modes[mode].label}
      {mobile && currentViewer?.expansion
        ? <BalconyChoice expanded={currentViewer.expansion[0]} onChange={currentViewer.expansion[1]}/>
        : <><ChevronRight size={13} /><TypeIcon id={active.typeId} />{active.name}</>}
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
  </div>
  const tabList = <Tabs {...{ tabs, active, dispatch }} />
  const modeButton = id => {
    const { label, icon, text } = modes[id]
    return <IconButton key={id} label={label} text={text} icon={icon} size={23} aria-pressed={visible && !inMyHome && id === mode}
      onClick={() => switchMode(id)} />
  }
  return (
    <IconButtons value={iconButtons}>
      <TitleBar theme={theme} mobile={mobile} visible={visible} toggleSidebar={toggleSidebar}>
        {mobile ? <>{tabList}{path}</> : <Search inputRef={searchInput} {...{ complex, onOpen, onPlan, onPlace, onSelect }}/>}
      </TitleBar>
      <div className={compact ? 'body compact' : 'body'}>
        <nav aria-label="탐색 도구">
          {Object.keys(modes).filter(id => id !== 'decor').map(modeButton)}
          <IconButton label={myHomeTab.name} icon={House} size={23} aria-pressed={inMyHome}
            onClick={() => openTab(myHomeTab)} />
          {modeButton('decor')}
          <div className="spacer" />
          <IconButton label="키보드 단축키" text="단축키" icon={Keyboard} size={22} onClick={() => setShowShortcuts(true)} />
          <IconButton label={settingsTab.name} text="설정" icon={Settings} size={22} aria-pressed={inSettings}
            onClick={() => openTab(settingsTab)} />
        </nav>
        <Sidebar kind={decorating ? 'decor-' : ''} mobile={mobile} visible={visible} onClose={toggleSidebar}>
          {decorating ? <DecorList decor={decor} onAdd={mobile ? toggleSidebar : undefined}
            loading={<aside id="explorer" aria-label={modes.decor.label}><header><h2>{modes.decor.label}</h2></header></aside>}/> : <Explorer key={mode === 'favorites' ? 'favorites' : 'explorer'}
            {...{ mode, complex, onSelect, onOpen, onPlan, favorites }}
            showInfo={showInfo && !(mobile && place)}
            building={currentBuilding}
            place={place}
            active={selection}
            unit={unit} />}
        </Sidebar>
        <main>
          {!mobile && tabList}
          {!mobile && path}
          <section id="workspace" role="tabpanel" aria-labelledby={'tab-' + active.id}>
            <SitePanels siteLight={siteLight} opened3D={opened3D.includes(site3D.id)} asleep={!loaded3D.includes(site3D.id)}
              {...{active,complex,building,siteStatus,mobilePanel,onSelect,onLine,onOutlook,showLifts,setShowLifts,highQuality}}
              onUnit={row=>onLine(row,unitTab)} onShowPlan={() => openTab(overview)}>
              <SiteViewer loading={<p role="status">단지 도면을 불러오는 중…</p>}
                {...{complex,building,site,siteStatus,mobilePanel,onLine,onSelect}} onSite={setSite} active={active.id===overview.id}/>
            </SitePanels>
            {tabs.filter(tab => tab.kind === 'plan').map(tab =>
              <PlanViewer key={tab.id} mobile={mobile} active={active.id === tab.id}
                {...viewerFor(tab)} unit={findType(tab.typeId)} />)}
            {tabs.filter(tab => tab.kind === 'unit' && opened3D.includes(tab.id)).map(tab =>
              <UnitViewer key={tab.id} mobile={mobile} hidden={active.id !== tab.id} asleep={!loaded3D.includes(tab.id)}
                loading={<ViewLoading backdrop="unit">{tab.typeId} 3D를 불러오는 중…</ViewLoading>}
                {...viewerFor(tab)} furnishing={furnishingFor(tab.typeId)} {...{siteLight, indoorFov, highQuality}}
                arrival={arrival?.tabId === tab.id ? arrival : null} onPlan={() => onPlan(tab.typeId)} />)}
            {opened3D.includes(decorTab.id) && <DecorView mobile={mobile} hidden={!decorating} asleep={!loaded3D.includes(decorTab.id)}
              loading={<ViewLoading backdrop="unit">집꾸미기를 불러오는 중…</ViewLoading>}
              furnishing={furnishingFor(decor.view.home.typeId)} {...{decor, siteLight, indoorFov, highQuality}}
              onPlan={() => onPlan(decor.view.home.typeId)} />}
            {active.kind === 'unit' && !showingModel && <div className="unit-alternatives">
              <p>현재 3D는 {modelTypes.join(' · ')}에서 볼 수 있습니다.</p>
              {modelTypes.map(id=><button key={id} onClick={() => onOpen(id)}>{id} 3D 열기</button>)}
              <button onClick={() => onPlan(active.typeId)}>{active.typeId} 도면 열기</button>
            </div>}
            {inMyHome && <MyHome {...editor} area={unit?.area}
              onPlan={() => previewHome(planTab)} onUnit={() => previewHome(unitTab)} />}
            {inSettings && <SettingsPanel {...{ theme, setTheme, showInfo, setShowInfo, compact, setCompact, iconButtons, setIconButtons,
              highQuality, setHighQuality }} />}
          </section>
        </main>
      </div>
      {active.id === overview.id || active.id === site3D.id
        ? !mobile && <div ref={setSiteStatus} className="site-status" role="group" aria-label="단지 도면 상태바"/>
        : <StatusBar active={inMyHome ? active : view.kind === 'decor' ? { ...view, typeId: home.typeId } : view} {...{ building, complex, home, place }}/>}
      {showShortcuts &&
        <Dialog title="키보드 단축키" onClose={() => setShowShortcuts(false)}>
          {!mobile && <div className="option">빠른 검색<kbd>Ctrl K</kbd></div>}
          <div className="option">사이드바 표시 / 숨기기<kbd>Ctrl B</kbd></div>
          <div className="option">사이드바 경계에서 너비 조절<kbd>← →</kbd></div>
          <div className="option">확대 / 축소<kbd>＋ / −</kbd></div>
          <div className="option">단지·세대 3D 시점 회전<kbd>드래그</kbd></div>
          <div className="option">단지·세대 3D 시점 이동<kbd>W A S D</kbd></div>
          <div className="option">단지·세대 3D 시점 낮추기 / 높이기<kbd>Q E</kbd></div>
          <div className="option">세대 3D 실내에서 가까운 문·내창 여닫기<kbd>F</kbd></div>
          <div className="option">집꾸미기에서 선택한 가구 90° 돌리기<kbd>R</kbd></div>
          <div className="option">집꾸미기에서 1 cm / 10 cm 옮기기<kbd>← → / Shift ← →</kbd></div>
          <div className="option">집꾸미기에서 벽에 붙지 않게 끌기<kbd>Alt 드래그</kbd></div>
          <div className="option">집꾸미기 복제 / 삭제 / 실행 취소<kbd>Ctrl D / Delete / Ctrl Z</kbd></div>
          <div className="option">탭에서 이전 / 다음 탭 선택<kbd>← →</kbd></div>
          <div className="option">탭 메뉴 열기<kbd>Shift F10</kbd></div>
          <div className="option">선택한 탭 닫기<kbd>Delete</kbd></div>
        </Dialog>}
    </IconButtons>
  )
}

export function App() {
  const [theme, setTheme] = usePreference('forest.theme', 'dark')
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    const panel = getComputedStyle(document.documentElement).getPropertyValue('--panel').trim()
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', panel)
  }, [theme])
  return <Workbench theme={theme} setTheme={setTheme} />
}
