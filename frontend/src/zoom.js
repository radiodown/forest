// Buttons and keyboard shortcuts share the same step within each view.
export const mapStep = 1.4
export const planStep = 1.25
export const siteStep = 1.3
export const unitStep = 1.2

export function zoomKey(event, step) {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (event.key === '+' || event.key === '=') return step
  if (event.key === '-') return 1 / step
  if (event.key === '0' || event.key === 'Home') return 0
}

export function zoomLimit(zoom, { minZoom, maxZoom }) {
  return zoom >= maxZoom ? 'in' : zoom <= minZoom ? 'out' : null
}

// OrbitControls can change the zoom independently via a wheel, pinch or camera preset.
export function watchZoomLimit(camera, orbit, notify) {
  let previous
  return () => {
    const limit = zoomLimit(camera.zoom, orbit)
    if (limit !== previous) notify?.(limit)
    previous = limit
  }
}
