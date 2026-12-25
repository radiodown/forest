import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { planStep, zoomKey } from '../zoom.js'
import { constrain, distance, stepZoom, toPlan, translateMeasurement, zoomAt } from './model.js'

const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

// Snap to the dimension ticks themselves so the calibration can be checked at any zoom.
function snapPoints({ width, height, xAxes, yAxes }, compactOffset) {
  const outer = compactOffset || 1220
  return [
    ...(compactOffset ? [] : xAxes.map(x => ({ x, y: height + 650 }))),
    ...(compactOffset ? [] : yAxes.map(y => ({ x: width + 650, y }))),
    ...[0, width].map(x => ({ x, y: height + outer })),
    ...[0, height].map(y => ({ x: width + outer, y })),
  ]
}

export function useDrawing({ active, mobile, dimensions, plan, address, toggleDoor }) {
  const { width, height, expanded } = plan
  const initialView = { x:width/2+380, y:height/2+520, zoom:1 }
  const key = address + '/' + expanded
  const canvas = useRef(null)
  const pointers = useRef(new Map())
  const gesture = useRef(null)
  const [size, setSize] = useState({ w: 1, h: 1 })
  const [view, setView] = useState(initialView)
  const [ruler, setRuler] = useState(false)
  const [draft, setDraft] = useState(null)
  const [lines, setLines] = useState({})
  const [selected, setSelected] = useState(null)
  const [preview, setPreview] = useState(null)
  const measurements = lines[key] ?? []
  // On very wide plans the drawing's millimetre margins can be narrower than
  // the phone's fixed-size dimension labels. Allow 22px per side.
  const fitWidth = mobile ? Math.max(1, size.w - 44) / width : Infinity
  const fit = Math.min(fitWidth, size.w / (width + 3075), size.h / (height + 2300))
  const scale = fit * view.zoom
  // The two dimension lines are 570 mm apart. When they no longer fit, draw
  // and snap to one total at least 10 screen pixels outside the walls.
  const compactOffset = mobile && 570 * scale < 12 ? Math.max(900, 10 / scale) : 0
  const ticks = snapPoints(plan, compactOffset)

  useLayoutEffect(() => {
    if (!active) return
    const observer = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect
      if (w && h) setSize({ w, h })
    })
    observer.observe(canvas.current)
    return () => observer.disconnect()
  }, [active])

  useEffect(() => {
    pointers.current.clear()
    gesture.current = null
    setDraft(null)
    setSelected(null)
    setPreview(null)
  }, [key, ruler, active])

  useEffect(() => {
    if (!active) return
    const target = canvas.current
    function wheel(event) {
      event.preventDefault()
      if (gesture.current?.edit) return
      const point = relativePoint(event, target)
      const factor = Math.exp(-Math.sign(event.deltaY) * Math.min(0.4, Math.abs(event.deltaY) * 0.0025))
      setView(current => zoomAt(current, fit * current.zoom, point, factor))
    }
    function escape(event) {
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return
      gesture.current = null
      if (selected !== null) {
        setPreview(null)
        setSelected(null)
      } else if (draft) setDraft(null)
      else setRuler(false)
    }
    target.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('keydown', escape)
    return () => {
      target.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', escape)
    }
  }, [active, fit, !!draft, selected])

  function relativePoint(event, target = canvas.current) {
    const rect = target.getBoundingClientRect()
    return { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2 }
  }

  function pointAt(event, start) {
    const point = toPlan(relativePoint(event), view, scale)
    let result = point
    let nearest = 7 / scale
    if (dimensions && !event.altKey) for (const tick of ticks) {
      const gap = distance(point, tick)
      if (gap < nearest) {
        result = tick
        nearest = gap
      }
    }
    return event.shiftKey && start ? constrain(start, result) : result
  }

  function editedLine(action, event) {
    const { line, part, point } = action
    const current = relativePoint(event)
    if (distance(point, current) < 3) return line
    if (!part) {
      return translateMeasurement(line, toPlan(point, view, scale), toPlan(current, view, scale), event.shiftKey)
    }
    const fixed = part === 'start' ? line.end : line.start
    const next = pointAt(event, fixed)
    return distance(next, fixed) < 1 ? line : { ...line, [part]: next }
  }

  function down(event) {
    if (event.button !== 0 && event.button !== 1) return
    const point = relativePoint(event)
    canvas.current.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, point)
    if (pointers.current.size > 1) {
      gesture.current = { pan: true }
      setPreview(null)
      setSelected(null)
      setDraft(null)
      return
    }
    const hit = event.target.closest('[data-measurement]')
    if (hit && !draft && event.button === 0 && !event.altKey) {
      const index = Number(hit.dataset.measurement)
      const part = event.target.closest('[data-endpoint]')?.dataset.endpoint
      canvas.current.focus({ preventScroll: true })
      setSelected(index)
      gesture.current = { edit: true, point, part, index, line: measurements[index] }
      return
    }
    setSelected(null)
    const pan = !ruler || event.button === 1
    const door = !ruler && event.button === 0 && event.target.closest('[data-door]')?.dataset.door
    gesture.current = { pan, point, door, start: draft?.start ?? pointAt(event), finish: Boolean(draft) }
    if (!pan && !draft) setDraft({ start: gesture.current.start })
  }

  function move(event) {
    const tracked = pointers.current
    if (!tracked.has(event.pointerId)) {
      if (draft && !tracked.size && event.pointerType === 'mouse') {
        setDraft({ start: draft.start, end: pointAt(event, draft.start) })
      }
      return
    }
    const old = [...tracked.values()]
    const point = relativePoint(event)
    tracked.set(event.pointerId, point)
    if (!gesture.current) return
    if (tracked.size === 2) {
      const next = [...tracked.values()]
      const factor = distance(...next) / Math.max(1, distance(...old))
      setView(current => zoomAt(current, fit * current.zoom, midpoint(...old), factor, midpoint(...next)))
    } else if (tracked.size === 1 && gesture.current.edit) {
      setPreview(editedLine(gesture.current, event))
    } else if (tracked.size === 1 && gesture.current.pan) {
      if (gesture.current.door) {
        if (distance(gesture.current.point, point) < 5) return
        gesture.current.door = null
      }
      setView(current => zoomAt(current, fit * current.zoom, old[0], 1, point))
    } else if (tracked.size === 1) {
      const { start } = gesture.current
      setDraft({ start, end: pointAt(event, start) })
    }
  }

  function release(event) {
    if (!pointers.current.delete(event.pointerId) || pointers.current.size) return
    const action = gesture.current
    gesture.current = null
    if (!action) return
    if (action.pan) {
      if (action.door && event.type === 'pointerup' && distance(action.point, relativePoint(event)) < 5)
        toggleDoor(action.door)
      return
    }
    if (action.edit) {
      setPreview(null)
      if (event.type === 'pointerup') {
        const next = editedLine(action, event)
        setLines(current => ({ ...current, [key]: current[key].with(action.index, next) }))
      }
      return
    }
    if (event.type !== 'pointerup') return setDraft(null)
    const { start, point, finish } = action
    const end = pointAt(event, start)
    if ((!finish && distance(point, relativePoint(event)) < 5) || distance(start, end) < 1) {
      setDraft({ start })
      return
    }
    setLines(current => ({ ...current, [key]: [...(current[key] ?? []), { start, end }] }))
    setDraft(null)
  }

  function remove(all) {
    setSelected(null)
    if (!draft || all) setLines(current => ({ ...current, [key]: all ? [] : (current[key] ?? []).slice(0, -1) }))
    setDraft(null)
  }

  function deleteSelected() {
    if (selected === null) return
    gesture.current = null
    setPreview(null)
    setLines(current => ({ ...current, [key]: current[key].filter((_, i) => i !== selected) }))
    setSelected(null)
  }

  function changeZoom(factor) {
    setView(current => factor ? stepZoom(current, factor) : initialView)
  }

  function keyDown(event) {
    const factor = zoomKey(event, planStep)
    if (factor !== undefined) {
      event.preventDefault()
      changeZoom(factor)
      return
    }
    const door = !ruler && event.target.closest('[data-door]')?.dataset.door
    if (door && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
      if (!event.repeat) toggleDoor(door)
      return
    }
    if (selected === null || !['Delete', 'Backspace'].includes(event.key)) return
    event.preventDefault()
    deleteSelected()
  }

  return {
    canvasProps: { ref: canvas, tabIndex: 0, onKeyDown: keyDown,
      onPointerDown: down, onPointerMove: move, onPointerUp: release,
      onPointerCancel: release, onLostPointerCapture: release,
      viewBox: [view.x - size.w / (2 * scale), view.y - size.h / (2 * scale), size.w / scale, size.h / scale].join(' ') },
    ruler, setRuler, measurements, draft, remove, selected, preview, deleteSelected, scale, compactOffset, zoom: view.zoom,
    changeZoom,
  }
}
