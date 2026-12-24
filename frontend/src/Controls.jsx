import { useEffect, useRef } from 'react'
import { Building2, CircleAlert, CircleCheck, House, Layers, LayoutDashboard, LoaderCircle, MapPin, Star, X } from 'lucide-react'
import { site3D } from './workspace.js'

export function IconButton({ label, icon: Icon, size = 18, ...props }) {
  return (
    <button type="button" className="icon-button" aria-label={label} title={label} {...props}>
      <Icon size={size} />
    </button>
  )
}

export function FavoriteButton({ favorites, id, name, readOnly }) {
  const starred = favorites.has(id)
  if (readOnly) return starred ? <Star className="saved-star" size={16} aria-label="즐겨찾기됨" /> : null
  return (
    <IconButton icon={Star} size={16} aria-pressed={starred}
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

export function StatusBar({ resource, building, active, complex, home, place }) {
  const { loading, error, retry } = resource
  return (
    <footer>
      {complex && <>
        <span className="status-complex"><Layers size={14} />{complex.name}</span>
        {active.typeId
          ? <span><LayoutDashboard size={14} />{home && home.buildingId+'동 '+home.number+'호 · '}{active.name}</span>
          : active.kind === 'home' ? <span><House size={14} />{active.name}</span>
          : active.id === site3D.id ? <span><Building2 size={14}/>{site3D.name} · {building.name}</span>
          : place ? <span><MapPin size={14}/>{place.name}</span>
          : <span><Building2 size={14} />{building.name}</span>}
      </>}
      <span role="status">
        {loading ? <><LoaderCircle className="spin" size={14} />불러오는 중…</>
          : error ? <><CircleAlert size={14} />불러오기 실패</>
          : <><CircleCheck size={14} />데이터 로드 완료</>}
      </span>
      {error && <button onClick={retry}>다시 시도</button>}
    </footer>
  )
}
