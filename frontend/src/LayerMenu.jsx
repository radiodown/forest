import { useId, useLayoutEffect, useRef, useState } from 'react'
import { ChevronUp, Eye, EyeOff, Layers, RotateCcw } from 'lucide-react'
import './layerMenu.css'

// Both drawings reserve space for the panel on wide screens. On narrower
// screens the same menu opens over the drawing until the user returns to it.
export function LayerMenu({ open, onOpenChange, onReset, children }) {
  const id = useId()
  const panel = useRef(null)
  const [wide, setWide] = useState(false)
  useLayoutEffect(() => {
    const host = panel.current.parentElement
    function update() {
      const { clientWidth: w, clientHeight: h } = host
      if (!w || !h) return // Hidden tabs retain the last visible layout.
      setWide(w > 910 && h > 440 && w >= h * 1.35)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(host)
    return () => observer.disconnect()
  }, [])
  const expanded = open ?? wide
  return <div ref={panel} className="plan-layers" data-open={expanded} data-docked={wide && expanded}
    onKeyDown={e => {
      if (e.key !== 'Escape' || !expanded) return
      e.stopPropagation()
      onOpenChange(false)
      panel.current.querySelector('.layer-heading').focus({preventScroll:true})
    }}>
    <button className="layer-heading" type="button" aria-expanded={expanded} aria-controls={id}
      onClick={() => onOpenChange(!expanded)}>
      <Layers size={16}/>레이어<ChevronUp size={15}/>
    </button>
    <div className="layer-list" id={id} hidden={!expanded}>
      {children}
    </div>
    {expanded && <button type="button" className="layer-reset" onClick={onReset}>
      <RotateCcw size={14}/>기본값 복원
    </button>}
  </div>
}

export function LayerToggle({ name, enabled, title, children, ...props }) {
  const Visibility = enabled ? Eye : EyeOff
  return <button type="button" aria-label={name} aria-pressed={enabled}
    title={title ?? name + (enabled ? ' 숨기기' : ' 표시')} {...props}>
    {children}<Visibility size={15}/>
  </button>
}
