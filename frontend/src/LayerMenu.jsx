import { useId, useRef } from 'react'
import { ChevronDown, Eye, EyeOff, Layers, RotateCcw } from 'lucide-react'
import { IconButton } from './Controls.jsx'
import './layerMenu.css'

export function LayerMenu({ open, onOpenChange, onReset, buttonRef, compact, children }) {
  const id = useId()
  const localRef = useRef(null)
  const heading = buttonRef ?? localRef
  const trigger = { ref:heading, className:'layer-heading', 'aria-expanded':open, 'aria-controls':id,
    onClick:()=>onOpenChange(!open) }
  return <div className="plan-layers"
    onKeyDown={e => {
      if (e.key !== 'Escape' || !open) return
      e.stopPropagation()
      onOpenChange(false)
      heading.current.focus({preventScroll:true})
    }}>
    {compact ? <IconButton {...trigger} icon={Layers} label="레이어" caption="레이어"/>
      : <button type="button" {...trigger}><Layers size={16}/>레이어<ChevronDown size={15}/></button>}
    <div className="layer-dropdown" id={id} hidden={!open}>
      <div className="layer-list">{children}</div>
      {onReset && <button type="button" className="layer-reset" onClick={onReset}>
        <RotateCcw size={14}/>기본값 복원
      </button>}
    </div>
  </div>
}

export function LayerToggle({ name, enabled, title, children, ...props }) {
  const Visibility = enabled ? Eye : EyeOff
  return <button type="button" aria-label={name} aria-pressed={enabled}
    title={title ?? name + (enabled ? ' 숨기기' : ' 표시')} {...props}>
    {children}<Visibility size={15}/>
  </button>
}
