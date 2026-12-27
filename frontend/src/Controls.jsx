import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Building2, House, Layers, LayoutDashboard, MapPin, Star, X } from 'lucide-react'
import { site3D } from './workspace.js'

export const IconButtons = createContext(true)

// Keep hints outside clipped tab strips, scrolling panels and transformed toolbars.
function ButtonHint({ anchor, children }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const hint = ref.current
    hint.showPopover()
    const {left, right, top, width, height, bottom} = anchor.getBoundingClientRect()
    const beside = anchor.closest('.view-zoom, nav')
    let x = left + (width - hint.offsetWidth) / 2
    if (beside) x = left > hint.offsetWidth + 12 ? left - hint.offsetWidth - 6 : right + 6
    hint.style.left = Math.max(6, Math.min(x, innerWidth - hint.offsetWidth - 6)) + 'px'
    const y = beside ? top + (height - hint.offsetHeight) / 2
      : bottom + hint.offsetHeight + 12 < innerHeight ? bottom + 6 : top - hint.offsetHeight - 6
    hint.style.top = Math.max(6, Math.min(y, innerHeight - hint.offsetHeight - 6)) + 'px'
    const hide = () => hint.hidePopover()
    const dismiss = event => { if (event.key === 'Escape') hide() }
    window.addEventListener('keydown', dismiss)
    window.addEventListener('scroll', hide, true)
    window.addEventListener('resize', hide)
    return () => {
      window.removeEventListener('keydown', dismiss)
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('resize', hide)
    }
  }, [anchor, children])
  return createPortal(<span ref={ref} role="tooltip" className="button-hint" popover="manual">
    {children}
  </span>, document.body)
}

export function IconButton({ label, text = label, caption, tooltip = label, icon: Icon, size = 18,
  count = 0, className = '', ...props }) {
  const icons = useContext(IconButtons)
  const visibleText = caption || (!icons && text)
  const hint = tooltip !== visibleText ? tooltip : undefined
  const [anchor, setAnchor] = useState(null)
  const hide = () => setAnchor(null)
  return (
    <button type="button" className={('icon-button ' + className).trim()} aria-label={label}
      data-text={!icons || undefined} data-caption={caption || undefined} aria-description={tooltip !== label ? tooltip : undefined}
      onPointerEnter={e=>{ if (e.pointerType === 'mouse') setAnchor(e.currentTarget) }}
      onFocus={e=>{ if (e.currentTarget.matches(':focus-visible')) setAnchor(e.currentTarget) }}
      onPointerLeave={hide} onPointerDown={hide} onBlur={hide} onKeyDown={hide} {...props}>
      {icons && <Icon size={size} aria-hidden="true" />}
      {visibleText}
      {count > 0 && <b className="button-count" aria-hidden="true">{count}</b>}
      {anchor && hint && !props.disabled && <ButtonHint anchor={anchor}>{hint}</ButtonHint>}
    </button>
  )
}

// Use for rows of mutually exclusive commands that can be run again (e.g. return to a floor).
export function ChoiceGroup({label, className, role = 'group', children}) {
  function navigate(event) {
    if (event.ctrlKey || event.altKey || event.metaKey) return
    const buttons = Array.from(event.currentTarget.querySelectorAll(':scope > button:enabled'))
    const index = buttons.indexOf(event.target)
    if (index < 0) return
    const n = buttons.length
    const next = { ArrowLeft: (index+n-1)%n, ArrowRight: (index+1)%n, Home: 0, End: n-1 }[event.key]
    if (!Number.isInteger(next)) return
    event.preventDefault()
    if (index === next) return
    buttons[next].focus({preventScroll:true})
    buttons[next].click()
  }
  return <div className={className} role={role} aria-label={label} onKeyDown={navigate}>{children}</div>
}

export function BalconyChoice({ expanded, onChange }) {
  const name = useId()
  return <div className="balcony-choice" role="radiogroup" aria-label="발코니 확장 여부">
    {[true, false].map(value => <label key={String(value)}>
      <input type="radio" name={name} checked={expanded === value} onChange={() => onChange(value)}/>
      {value ? '확장' : '비확장'}
    </label>)}
  </div>
}

export function FavoriteButton({ favorites, id, name, readOnly }) {
  const starred = favorites.has(id)
  if (readOnly) return starred ? <Star className="saved-star" size={16} aria-label="즐겨찾기됨" /> : null
  return (
    <IconButton icon={Star} size={16} aria-pressed={starred} text={starred ? '해제' : '추가'}
      label={name + (starred ? ' 즐겨찾기 해제' : ' 즐겨찾기 추가')}
      onClick={() => favorites.toggle(id)} />
  )
}

export function TypeIcon({ id }) {
  const color = id.endsWith('-P') ? 'purple' : id.startsWith('84') ? 'blue' : 'mint'
  return <LayoutDashboard size={16} className={color} />
}

export function Dialog({ title, onClose, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog ref={ref} aria-label={title} onCancel={onClose}
      onClick={event => { if (event.target === ref.current) onClose() }}>
      <div className="dialog-body">
        <header>
          <h2>{title}</h2>
          <IconButton label="닫기" icon={X} onClick={onClose} />
        </header>
        {children}
      </div>
    </dialog>
  )
}

// Over a 3D view while it is built, or in its place with the view's own
// backdrop ('unit' or 'site') while its code is still on the way.
export function ViewLoading({ backdrop, late, children }) {
  return <div className={late ? 'view-loading late' : 'view-loading'} role="status" style={backdrop && { background:`var(--${backdrop}-backdrop)` }}>
    <p><i aria-hidden="true" />{children}</p>
  </div>
}

export function MapCredit() {
  return <span className="map-credit">© <a href="https://www.openstreetmap.org/copyright"
    target="_blank" rel="noreferrer">OpenStreetMap</a></span>
}

export function StatusBar({ building, active, complex, home, place }) {
  return (
    <footer>
      <span className="status-complex"><Layers size={14} />{complex.name}</span>
      {active.typeId
        ? <span><LayoutDashboard size={14} />{home && home.buildingId+'동 '+home.number+'호 · '}{active.name}</span>
        : active.kind === 'home' ? <span><House size={14} />{active.name}</span>
        : active.id === site3D.id ? <span><Building2 size={14}/>{site3D.name} · {building.name}</span>
        : place ? <span><MapPin size={14}/>{place.name}</span>
        : <span><Building2 size={14} />{building.name}</span>}
    </footer>
  )
}
