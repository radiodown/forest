import {
  AddEquation, CustomBlending, FloatType, FramebufferTexture, HalfFloatType, Mesh, NoBlending, OneFactor,
  OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector4, WebGLRenderTarget,
} from 'three'
import { requestShaders } from './shaders.js'

// Both viewers only draw on demand. While the picture rests, spend a few
// more frames on it: shift the camera by less than a pixel each time and
// show the running average. Edges, grain and reflections end up with many
// samples per pixel, and nothing is drawn once the average is complete.
const settleDelay = 140

export function halton(i,base) {
  let n=0, scale=1
  while (i>0) {
    scale/=base
    n+=scale*(i%base)
    i=Math.floor(i/base)
  }
  return n
}

// Offsets within one pixel. The last sample is the undisturbed view, so
// that shadow maps and cameras end up as an ordinary frame leaves them.
export function sampleOffsets(count) {
  return Array.from({length:count},(_,i)=>i===count-1 ? [0,0] : [halton(i+1,2)-.5,halton(i+1,3)-.5])
}

// Shift the finished picture, whichever projection made it.
// updateProjectionMatrix() on the camera removes the shift again.
export function shiftProjection(camera,x,y,width,height) {
  const m = camera.projectionMatrix.elements
  for (let c=0;c<16;c+=4) {
    m[c] += 2*x/width*m[c+3]
    m[c+1] += 2*y/height*m[c+3]
  }
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}

// Trade resolution for a steady walk on slow graphics hardware. A browser
// may also limit its frame rate to save power. If fewer pixels do not help,
// keep the sharp picture for good.
const slow = 28, coarse = .65, steady = 5
export function pacing() {
  let scale=1, before=0, locked=false, typical=0
  const recent = []
  return {
    get scale() { return scale },
    // Samples that a resting picture can afford out of the full number.
    samples(count) { return typical>100 ? 1 : typical>slow ? Math.min(4,count) : count },
    // Milliseconds from an ordinary frame to the next one the browser offers.
    note(interval) {
      recent.push(interval)
      if (recent.length<steady) return
      // A median ignores the single long pause of a rebuilt model.
      typical = [...recent].sort((a,b)=>a-b)[steady>>1]
      recent.shift()
      if (locked) return
      if (scale===1 && typical>slow) {
        before = typical
        scale = coarse
        recent.length = 0
      } else if (before) {
        if (typical>before*.85) {
          locked = true
          scale = 1
        }
        before = 0
      }
    },
    rest() { recent.length = 0 },
  }
}

const vertexShader = /* glsl */ `
  varying vec2 at;
  void main() { at = uv; gl_Position = vec4(position.xy,0.,1.); }
`
const pass = blending => new ShaderMaterial({
  vertexShader, fragmentShader:/* glsl */ `
    uniform sampler2D image, still, marked;
    uniform float weight, keep, mark;
    varying vec2 at;
    void main() {
      gl_FragColor = texture2D(image,at)*weight;
      if (keep>0.) gl_FragColor += texture2D(still,at)*keep;
      if (mark>0.) gl_FragColor += texture2D(marked,at)-texture2D(still,at);
    }
  `,
  uniforms:{image:{value:null},weight:{value:1},still:{value:null},keep:{value:0},marked:{value:null},mark:{value:0}},
  depthTest:false, depthWrite:false, ...blending,
})

// Average finished frames, after tone mapping, so that the resting picture
// keeps exactly the colours of the moving one.
function accumulator(renderer) {
  if (!renderer.extensions.has('EXT_color_buffer_float')) return null
  // Half floats round every addition, which darkens the sum by a visible step.
  const type = renderer.extensions.has('EXT_float_blend') ? FloatType : HalfFloatType
  const scene = new Scene(), camera = new OrthographicCamera(-1,1,1,-1,0,1), full = new Vector4()
  const add = pass({blending:CustomBlending,blendEquation:AddEquation,blendSrc:OneFactor,blendDst:OneFactor})
  const show = pass({blending:NoBlending})
  const quad = new Mesh(new PlaneGeometry(2,2),add)
  quad.frustumCulled = false
  scene.add(quad)
  for (const material of [show,add]) {
    quad.material = material
    requestShaders(renderer,scene,camera,material===add)
  }
  // final: the finished picture that the canvas shows, either `rest` or one
  // of those that were finished under a name.
  let frame, sum, still, marked, rest, final
  const finished = new Map()
  function release() {
    for (const picture of [frame,sum,still,marked,rest]) picture?.dispose()
    frame = sum = still = marked = rest = final = null
    show.uniforms.mark.value = 0
    show.uniforms.marked.value = null
  }
  function snapshot() {
    const {width,height} = renderer.domElement
    const picture = new FramebufferTexture(width,height)
    renderer.copyFramebufferToTexture(picture)
    return picture
  }
  function draw(material,image,weight,target) {
    material.uniforms.image.value = image
    material.uniforms.weight.value = weight
    quad.material = material
    renderer.setRenderTarget(target)
    // three.js rounds the viewport but truncates the canvas. Copies one pixel
    // larger than the canvas would stretch the picture when it comes to rest.
    const {width,height} = renderer.domElement
    if (!target) renderer.state.viewport(full.set(0,0,width,height))
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
  }
  function present(image,weight,keep=0) {
    show.uniforms.still.value = still
    show.uniforms.keep.value = keep
    draw(show,image,weight,null)
  }
  function forget() {
    for (const picture of finished.values()) picture.dispose()
    finished.clear()
    if (final!==rest) final = null
  }
  return {
    // Put a finished picture back on the canvas, by default the last one.
    recall(name) {
      const picture = name ? finished.get(name) : final, {width,height} = renderer.domElement
      if (picture?.image.width!==width || picture.image.height!==height) return false
      if (name) release()
      final = picture
      present(picture,1)
      return true
    },
    forget,
    // Remember the first picture. add() then fades from it to the average,
    // because a few samples of a changed light look worse than none.
    hold() {
      release()
      still = snapshot()
      present(still,1)
    },
    // The canvas shows the first picture once more, now with a highlight.
    // Lay only the difference over whatever the average has become.
    mark(visible) {
      marked?.dispose()
      marked = visible ? snapshot() : null
      show.uniforms.marked.value = marked
      show.uniforms.mark.value = visible ? 1 : 0
    },
    again() { draw(show,show.uniforms.image.value,show.uniforms.weight.value,null) },
    // Keep the picture without the buffers that it came from, for later
    // highlights and for recall().
    finish(name) {
      const {mark} = show.uniforms, visible = mark.value
      mark.value = 0
      if (sum) present(sum.texture,show.uniforms.weight.value)
      final = snapshot()
      if (name) {
        finished.get(name)?.dispose()
        finished.set(name,final)
      } else rest = final
      frame?.dispose()
      sum?.dispose()
      frame = sum = null
      mark.value = visible
      present(final,1)
    },
    add(index,count) {
      const {width,height} = renderer.domElement
      if (frame && (frame.image.width!==width || frame.image.height!==height)) release()
      if (!frame) {
        frame = new FramebufferTexture(width,height)
        sum = new WebGLRenderTarget(width,height,{type,depthBuffer:false})
      }
      renderer.copyFramebufferToTexture(frame)
      const clear = renderer.autoClear
      renderer.autoClear = index===0
      draw(add,frame,1,sum)
      renderer.autoClear = clear
      const done = (index+1)/count, share = still ? done*done*(3-2*done) : 1
      present(sum.texture,share/(index+1),1-share)
    },
    release,
    dispose() {
      release()
      forget()
      add.dispose()
      show.dispose()
      quad.geometry.dispose()
    },
  }
}

// sample(x,y,index,count) draws the view shifted by that part of a pixel.
// highlight() draws an ordinary frame with the highlighted parts, or returns
// false if there are none. sample() then leaves them out, and an undisturbed
// frame with the index -1 comes first, from which the picture fades.
// resolution(scale) resizes the drawing buffer, which clears it, and
// returns whether it had to. restore() runs when a new
// frame interrupts the refinement halfway. look() may name the finished
// picture. It is then kept for recall(name) until forget(). complete() is
// false while something is still missing from the view.
export function createRefiner(renderer,{sample,resolution,restore,look,highlight,complete=()=>true,count=12}) {
  const canvas = renderer.domElement
  const pace = pacing()
  const average = accumulator(renderer)
  let timer=0, frame=0, probe=0, last=0, index=0, offsets=[], lastDraw=-Infinity
  // The first frame uploads the whole model. It says nothing about the pace.
  let loading=true, counted=false
  // held: the average has begun. resting: it is complete. stale: but it
  // still shows the previous highlight.
  let held=false, resting=false, stale=false
  // cover: the last picture of an earlier canvas, on top of this one.
  // touched: it is outdated, but this canvas is still empty.
  let cover=null, inputs=null, drawn=false, touched=false
  // Around the canvas and its labels, which keep their places in the picture
  // until the first frame places them anew.
  const view = canvas.parentElement.parentElement
  function takeCover() {
    const picture = cover
    inputs?.abort()
    cover = inputs = null
    return picture
  }
  function uncover() {
    const picture = takeCover()
    if (!picture) return
    picture.remove()
    // Free the pixels, whoever still knows the element.
    picture.width = picture.height = 0
  }
  // Tells the visual checks when the picture is final.
  function mark(settled) {
    if (settled && complete()) uncover()
    const value = String(settled)
    if (canvas.dataset.settled!==value) canvas.dataset.settled = value
  }
  function redrawHighlight() {
    stale = false
    // The sun may be off its centre for the last sample.
    if (index>0) restore?.()
    average.mark(highlight())
    average.again()
  }
  function step() {
    frame = 0
    if (index<0) {
      sample(0,0,index++,offsets.length)
      average.hold()
      held = stale = true
    }
    if (stale) {
      redrawHighlight()
      if (resting) mark(true)
      else frame = requestAnimationFrame(step)
      return
    }
    const [x,y] = offsets[index]
    sample(x,y,index,offsets.length)
    if (offsets.length>1) average.add(index,offsets.length)
    else highlight?.()
    if (++index<offsets.length) frame = requestAnimationFrame(step)
    else {
      index = 0
      resting = held
      const name = look?.()
      if (offsets.length>1 || name) average?.finish(name)
      mark(true)
    }
  }
  function settle() {
    timer = 0
    pace.rest()
    const cleared = resolution(1)
    // Without float targets, or in no time, a single sharp frame has to do.
    const budget = typeof count==='function' ? count() : count
    offsets = sampleOffsets(average ? pace.samples(budget) : 1)
    index = offsets.length>1 && highlight ? -1 : 0
    if (offsets.length>1 || cleared) step()
    else mark(true)
  }
  function interrupt() {
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    timer = frame = 0
    held = resting = stale = false
    mark(false)
    average?.release()
    if (!index) return
    index = 0
    restore?.()
  }
  function note(now) {
    probe = 0
    if (counted) pace.note(now-last)
  }
  // No other frame was asked for meanwhile, so the picture may be at rest.
  function paused(now) {
    note(now)
    timer = setTimeout(settle,settleDelay)
  }
  function suspend() {
    interrupt()
    cancelAnimationFrame(probe)
    probe = 0
    lastDraw = -Infinity
    pace.rest()
  }
  return {
    // Call around every ordinary frame, with the time of that frame.
    begin(now,motionScale=1) {
      interrupt()
      if (!drawn) view.style.removeProperty('--picture-width')
      drawn = true
      if (touched) uncover()
      // While walking, the next frame comes before its own probe.
      if (probe) {
        cancelAnimationFrame(probe)
        note(now)
      }
      // A single click stays sharp. Consecutive draws include pointer drags
      // and walks while a new window panorama is still in progress.
      resolution(Math.min(pace.scale,now-lastDraw<70 ? motionScale : 1))
      lastDraw=now
    },
    end(now) {
      last = now
      counted = !loading
      loading = false
      probe = requestAnimationFrame(paused)
    },
    // Only the highlight has changed. The light on the picture stays as it is.
    retint() {
      if (held) {
        stale = true
        if (resting) mark(false)
        if (!frame) frame = requestAnimationFrame(step)
      } else if (!highlight()) sample(0,0,-1)
    },
    // The next frame uploads something new. Leave it out of the pace.
    load() { loading = true },
    // The picture is out of date. Stop until the next ordinary frame.
    interrupt, suspend,
    // Nobody is looking. A finished picture stays available for recall().
    pause() { if (canvas.dataset.settled!=='true') suspend() },
    // Show a finished picture again without drawing the scene, either the one
    // with this name, or the last one after the canvas has been cleared.
    // Returns false if there is none. Forget those with a name when anything
    // but the look changes.
    recall(name) {
      if (name) suspend()
      if (!average?.recall(name)) return false
      mark(true)
      return true
    },
    forget() { average?.forget() },
    // A viewer that closes can leave its finished picture in place of its
    // canvas. show() draws that picture once more, and the size is that of the
    // view. Returns null if there is no such picture, because the visitor left
    // too early.
    take(show,width,height) {
      if (cover || canvas.dataset.settled!=='true' || !complete() || renderer.getContext().isContextLost()) return takeCover()
      show()
      const picture = document.createElement('canvas')
      picture.className = 'last-picture'
      picture.width = canvas.width
      picture.height = canvas.height
      // The pixels are rounded. Half of one more would blur the picture.
      picture.style.aspectRatio = width/height
      view.style.setProperty('--picture-width',width+'px')
      picture.getContext('2d').drawImage(canvas,0,0)
      canvas.after(picture)
      return picture
    },
    // The next viewer lays it over its own canvas until the same view is
    // finished there, or until the visitor does anything.
    cover(picture) {
      cover = picture
      picture.before(canvas)
      inputs = new AbortController()
      const {signal} = inputs
      for (const type of ['pointerdown','keydown','wheel'])
        window.addEventListener(type,()=>{
          touched = true
          if (drawn) uncover()
        },{capture:true,passive:true,signal})
      canvas.addEventListener('webglcontextlost',uncover,{signal})
    },
    dispose() {
      uncover()
      suspend()
      average?.dispose()
    },
  }
}
