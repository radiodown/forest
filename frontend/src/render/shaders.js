import { WebGLRenderTarget } from 'three'

// three.js compiles a shader when it first draws with it, and the page stands
// still until the result is there. A view needs a dozen of them. Ask for all
// at once before its first picture, so that the graphics driver compiles them
// side by side and the page keeps responding.

// Pictures in a texture are not tone mapped, so the same material needs one
// shader for the canvas and another one for textures.
export function requestShaders(renderer,scene,camera,toTexture=false) {
  const target = toTexture ? new WebGLRenderTarget(1,1) : null
  const previous = renderer.getRenderTarget()
  renderer.setRenderTarget(target)
  renderer.compile(scene,camera)
  renderer.setRenderTarget(previous)
  target?.dispose()
}

// Resolves to true once everything that was asked for has been compiled, or to
// false if the viewer has been closed meanwhile. A browser that has seen the
// shaders before is done within milliseconds. Wait for that in place, because
// the page would show an empty canvas in between.
const instant = 40
export async function shadersReady(renderer) {
  const gl = renderer.getContext(), began = performance.now()
  while (!gl.isContextLost() && !renderer.info.programs.every(program=>program.isReady()))
    if (performance.now()-began>instant) await new Promise(resolve=>setTimeout(resolve,10))
  return !gl.isContextLost()
}
