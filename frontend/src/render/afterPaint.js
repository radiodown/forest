// Building a 3D view blocks the page. Effects of a click, and the animation
// frame after them, still run before the browser draws the new screen. Wait
// for that frame to be shown, so that the loading sign is up during the work.
// Returns a function that cancels the task.
export function afterPaint(task) {
  let timer
  const frame = requestAnimationFrame(()=>{ timer = setTimeout(task) })
  return ()=>{
    cancelAnimationFrame(frame)
    clearTimeout(timer)
  }
}
