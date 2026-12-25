import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { mapStep, zoomKey } from '../zoom.js'
import { distance, minZoom, maxZoom, stepZoom, zoomAt } from '../plan/model.js'
import { neighborhoodBox, siteBox } from './site.js'

const zero = { x: 0, y: 0 }
const mid = (a,b) => ({ x:(a.x+b.x)/2, y:(a.y+b.y)/2 })

function relative(event, svg) {
  const rect = svg.getBoundingClientRect()
  return { x:event.clientX-rect.left-rect.width/2, y:event.clientY-rect.top-rect.height/2 }
}

export function useMapView(box, point, frame) {
  const svg = useRef(null)
  const pointers = useRef(new Map())
  const drag = useRef(false)
  const [size, setSize] = useState([1,1])
  const [x, y, w, h] = box
  const initial = { x:x+w/2, y:y+h/2, zoom:1 }
  const [view, setView] = useState(initial)
  const fitBox = bounds => Math.min(size[0]/bounds[2],size[1]/bounds[3])
  const fit = fitBox(box)
  const scale = view.zoom * fit
  const labelZoom = box===neighborhoodBox ? scale/fitBox(siteBox) : view.zoom
  const width = size[0]/scale
  const height = size[1]/scale

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const {width, height} = entry.contentRect
      if (width && height) setSize([width,height])
    })
    observer.observe(svg.current)
    return () => observer.disconnect()
  }, [])

  // Keep camera coordinates between the three full-site sheets. Entering
  // or leaving the enlarged community plan fits its own drawing bounds.
  const ready = size[0] > 1
  const narrow = size[0] < 560 && w > 500
  const lastBox = useRef(box)
  useLayoutEffect(() => {
    if (!ready) return
    const last = lastBox.current
    lastBox.current = box
    if (last!==box && last[2]>500 && w>500 && view.zoom!==1 && !frame) {
      setView({x:view.x,y:view.y,zoom:Math.min(maxZoom,Math.max(minZoom,view.zoom*fitBox(last)/fit))})
      return
    }
    if (!narrow) return setView(initial)
    // Phones start close to the selected tower. Reset still fits the wider map.
    const [left,top,span,depth] = siteBox
    const zoom = Math.min(1.25, size[1]/depth)/fit
    const half = size[0]/(fit*zoom*2)
    const cx = Math.min(left+span-half, Math.max(left+half, point?.[0] ?? initial.x))
    setView({x:cx, y:top+depth/2, zoom})
  }, [box, ready, narrow])

  useLayoutEffect(() => {
    if (!point) return
    const [px,py] = point
    if (Math.abs(px-view.x) > width*.43 || Math.abs(py-view.y) > height*.43) {
      setView(current => current.zoom > 1 ? { ...current, x:px, y:py } : current)
    }
  }, [point])

  // Fit only when the requested geometry changes, leaving manual pan/zoom intact.
  const frameKey = frame?.join(',')
  const previousView = useRef(null)
  useLayoutEffect(()=>{
    if (!ready) return
    if (!frame) {
      const before = previousView.current
      if (before && before.box===box) {
        const v = before.view
        const outside = point && (Math.abs(point[0]-v.x) > size[0]/(fit*v.zoom)*.44 ||
          Math.abs(point[1]-v.y) > size[1]/(fit*v.zoom)*.44)
        setView(v.zoom>1 && outside ? {...v, x:point[0], y:point[1]} : v)
      }
      previousView.current=null
      return
    }
    previousView.current ??= {view,box}
    const [left,top,right,bottom] = frame
    const z = Math.min(size[0]/(right-left), size[1]/(bottom-top))/fit
    setView({x:(left+right)/2,y:(top+bottom)/2,zoom:Math.max(1,Math.min(z,narrow?9:4))})
  },[frameKey,ready,narrow,box])

  function zoomBy(factor) {
    setView(current => factor ? stepZoom(current, factor) : initial)
  }
  function adjust(factor, start, end = start) {
    setView(current => {
      const next = zoomAt(current, fit*current.zoom, start, factor, end)
      // Let the neighbouring school and research parcels be centred at high zoom.
      const margin = box===neighborhoodBox ? 180 : 0
      next.x = Math.min(x+w+margin, Math.max(x-margin, next.x))
      next.y = Math.min(y+h+margin, Math.max(y-margin, next.y))
      return next
    })
  }
  useEffect(() => {
    const target = svg.current
    function wheel(event) {
      event.preventDefault()
      adjust(Math.exp(-Math.sign(event.deltaY)*Math.min(.4,Math.abs(event.deltaY)*.0025)), relative(event,target))
    }
    target.addEventListener('wheel', wheel, {passive:false})
    return () => target.removeEventListener('wheel',wheel)
  }, [fit, box])

  function down(event) {
    if (event.button !== 0 && event.button !== 1) return
    const target = event.target.closest('.site-target') ?? svg.current
    target.setPointerCapture(event.pointerId)
    const p = relative(event,svg.current)
    const tracked = pointers.current
    drag.current = tracked.size > 0
    tracked.set(event.pointerId, { start:p, p })
  }

  function move(event) {
    const tracked = pointers.current
    const item = tracked.get(event.pointerId)
    if (!item) return
    const p = relative(event,svg.current)
    if (distance(item.start,p) > 4) drag.current = true
    if (!drag.current) return
    const prev = [...tracked.values()].map(item=>item.p)
    item.p = p
    if (tracked.size === 1) adjust(1, prev[0], p)
    if (tracked.size === 2) {
      const next = [...tracked.values()].map(item=>item.p)
      adjust(distance(...next)/Math.max(1,distance(...prev)), mid(...prev), mid(...next))
    }
  }
  function release(event) { pointers.current.delete(event.pointerId) }
  function key(event) {
    const moves = {ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]}
    if (Object.hasOwn(moves,event.key)) {
      const [x,y] = moves[event.key]
      adjust(1,zero,{x,y})
    } else {
      const factor = zoomKey(event, mapStep)
      if (factor === undefined) return
      zoomBy(factor)
    }
    event.preventDefault()
  }
  return {
    zoom:view.zoom,
    labelZoom:narrow ? Math.max(1,labelZoom/2.5) : labelZoom,
    zoomBy,
    locate:() => { if (point) setView({x:point[0], y:point[1], zoom:Math.max(2.6,view.zoom)}) },
    svgProps:{
      ref:svg, tabIndex:0, viewBox:[view.x-width/2,view.y-height/2,width,height].join(' '),
      onPointerDown:down, onPointerMove:move, onPointerUp:release, onPointerCancel:release,
      onLostPointerCapture:release, onKeyDown:key,
      onClickCapture:event=>{ if (drag.current && event.detail) event.stopPropagation() },
    },
  }
}
