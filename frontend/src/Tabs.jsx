import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowRight, Box, CopyX, DraftingCompass, FoldHorizontal, House, Layers, Pin, Settings, Sofa, X } from 'lucide-react'
import { IconButton, TypeIcon } from './Controls.jsx'
import { remainingTabs, site3D } from './workspace.js'

const commands = [
  ['single', '탭 닫기', X],
  ['others', '다른 탭 닫기', FoldHorizontal],
  ['left', '왼쪽 탭 닫기', ArrowLeft],
  ['right', '오른쪽 탭 닫기', ArrowRight],
  ['all', '모든 탭 닫기', CopyX],
]

function TabMenu({ menu, tabs, setMenu, close }) {
  const ref = useRef(null)

  useLayoutEffect(() => {
    const popup = ref.current
    const { width, height } = popup.getBoundingClientRect()
    popup.style.left = Math.max(4, Math.min(menu.x, window.innerWidth - width - 4)) + 'px'
    popup.style.top = Math.max(4, Math.min(menu.y, window.innerHeight - height - 4)) + 'px'
    const first = popup.querySelector('button:enabled') ?? popup
    first.focus({ preventScroll: true })

    function dismiss() { setMenu(null) }
    function outside(event) {
      if (!popup.contains(event.target)) dismiss()
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside)
    window.addEventListener('resize', dismiss)
    window.addEventListener('blur', dismiss)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('focusin', outside)
      window.removeEventListener('resize', dismiss)
      window.removeEventListener('blur', dismiss)
    }
  }, [menu, setMenu])

  function navigate(event) {
    if (event.key === 'Escape' || event.key === 'Tab') {
      event.stopPropagation()
      setMenu(null)
      document.getElementById('tab-' + menu.tab.id)?.focus()
      return
    }
    const items = Array.from(ref.current.querySelectorAll('button:enabled'))
    const index = items.indexOf(event.target)
    const next = {
      ArrowDown: (index + 1) % items.length,
      ArrowUp: (index + items.length - 1) % items.length,
      Home: 0,
      End: items.length - 1,
    }[event.key]
    if (!items[next]) return
    event.preventDefault()
    items[next].focus()
  }

  return createPortal(
    <div className="tab-menu" role="menu" aria-label={menu.tab.name + ' 탭 메뉴'} ref={ref}
      tabIndex={-1} onKeyDown={navigate} onContextMenu={event => event.preventDefault()}>
      {commands.map(([scope, label, Icon]) =>
        <button key={scope} role="menuitem" tabIndex={-1}
          disabled={remainingTabs(tabs, menu.tab.id, scope).length === tabs.length}
          onClick={() => close(menu.tab.id, scope)}>
          <Icon size={15} />{label}
        </button>)}
    </div>,
    document.body,
  )
}

export function Tabs({ tabs, active, dispatch }) {
  const list = useRef(null)
  const restoreFocus = useRef(false)
  const [menu, setMenu] = useState(null)
  const hasDocuments = tabs.some(tab => !tab.pinned)
  useEffect(() => {
    const current = list.current.querySelector('[aria-selected="true"]')
    // Keep the close button visible when the sidebar or viewport changes width.
    const tab = current.closest('.tab')
    const observer = new ResizeObserver(() => {
      tab.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    })
    observer.observe(list.current)
    if (restoreFocus.current) current.focus()
    restoreFocus.current = false
    return () => observer.disconnect()
  }, [active, tabs])

  function close(id, scope) {
    setMenu(null)
    restoreFocus.current = true
    dispatch({ type: 'close', id, scope })
  }

  function navigate(event, index) {
    if (hasDocuments && (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) {
      event.preventDefault()
      const { left, bottom } = event.currentTarget.getBoundingClientRect()
      setMenu({ tab: tabs[index], x: left, y: bottom })
      return
    }
    if (event.key === 'Delete' && !tabs[index].pinned) return close(tabs[index].id)
    const next = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    restoreFocus.current = true
    dispatch({ type: 'open', tab: tabs[next] })
  }

  return (
    <div className="tabs" role="tablist" aria-label="작업 탭" ref={list} onScroll={() => setMenu(null)}>
      {tabs.map((tab, index) => {
        const selected = active.id === tab.id
        return (
          <div className="tab" key={tab.id} data-active={selected} role="presentation"
            onContextMenu={event => {
              if (!hasDocuments) return
              event.preventDefault()
              setMenu({ tab, x: event.clientX, y: event.clientY })
            }}>
            <button id={'tab-' + tab.id} role="tab" aria-selected={selected} aria-controls="workspace"
              aria-haspopup={hasDocuments ? 'menu' : undefined} aria-expanded={hasDocuments ? menu?.tab.id === tab.id : undefined}
              tabIndex={selected ? 0 : -1} onKeyDown={event => navigate(event, index)}
              onClick={() => dispatch({ type: 'open', tab })}>
              {tab.kind === 'settings' ? <Settings size={16} />
                : tab.kind === 'home' ? <House className="blue" size={16} />
                : tab.kind === 'decor' ? <Sofa className="blue" size={17} />
                : tab.id === site3D.id ? <Box className="mint" size={17} />
                : tab.kind === 'plan' ? <DraftingCompass className="blue" size={17} />
                : tab.typeId ? <TypeIcon id={tab.typeId} /> : <Layers className="blue" size={17} />}
              {tab.name}
            </button>
            {!tab.pinned
              ? <IconButton text="닫기" label={tab.name + ' 탭 닫기'} size={15}
                  tabIndex={-1} icon={X} onClick={() => close(tab.id)} />
              : <Pin size={14} className="pin" aria-label="고정됨" />}
          </div>
        )
      })}
      {menu && <TabMenu {...{ menu, tabs, setMenu, close }} />}
    </div>
  )
}
