import {
  AddEquation, CustomBlending, FloatType, FramebufferTexture, HalfFloatType, Mesh, NoBlending, OneFactor,
  OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderTarget,
} from 'three'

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
  vertexShader, fragmentShader:'uniform sampler2D image; uniform float weight; varying vec2 at;\n'+
    'void main() { gl_FragColor = texture2D(image,at)*weight; }',
  uniforms:{image:{value:null},weight:{value:1}},
  depthTest:false, depthWrite:false, ...blending,
})

// Average finished frames, after tone mapping, so that the resting picture
// keeps exactly the colours of the moving one.
function accumulator(renderer) {
  if (!renderer.extensions.has('EXT_color_buffer_float')) return null
  // Half floats round every addition, which darkens the sum by a visible step.
  const type = renderer.extensions.has('EXT_float_blend') ? FloatType : HalfFloatType
  const scene = new Scene(), camera = new OrthographicCamera(-1,1,1,-1,0,1)
  const add = pass({blending:CustomBlending,blendEquation:AddEquation,blendSrc:OneFactor,blendDst:OneFactor})
  const show = pass({blending:NoBlending})
  const quad = new Mesh(new PlaneGeometry(2,2),add)
  quad.frustumCulled = false
  scene.add(quad)
  let frame, sum
  function release() {
    frame?.dispose()
    sum?.dispose()
    frame = sum = null
  }
  function draw(material,image,weight,target) {
    material.uniforms.image.value = image
    material.uniforms.weight.value = weight
    quad.material = material
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
  }
  return {
    add(index) {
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
      draw(show,sum.texture,1/(index+1),null)
    },
    release,
    dispose() {
      release()
      add.dispose()
      show.dispose()
      quad.geometry.dispose()
    },
  }
}

// sample(x,y,index,count) draws the view shifted by that part of a pixel.
// resolution(scale) resizes the drawing buffer, which clears it, and
// returns whether it had to. restore() runs when a new
// frame interrupts the refinement halfway.
export function createRefiner(renderer,{sample,resolution,restore,count=12}) {
  const canvas = renderer.domElement
  const pace = pacing()
  const average = accumulator(renderer)
  let timer=0, frame=0, probe=0, last=0, index=0, offsets=[]
  // The first frame compiles the shaders. It says nothing about the pace.
  let loading=true, counted=false
  // Tells the visual checks when the picture is final.
  function mark(settled) {
    const value = String(settled)
    if (canvas.dataset.settled!==value) canvas.dataset.settled = value
  }
  function step() {
    frame = 0
    const [x,y] = offsets[index]
    sample(x,y,index,offsets.length)
    if (offsets.length>1) average.add(index)
    if (++index<offsets.length) frame = requestAnimationFrame(step)
    else {
      index = 0
      // The canvas keeps the finished picture without these buffers.
      average?.release()
      mark(true)
    }
  }
  function settle() {
    timer = 0
    pace.rest()
    const cleared = resolution(1)
    // Without float targets, or in no time, a single sharp frame has to do.
    offsets = sampleOffsets(average ? pace.samples(count) : 1)
    index = 0
    if (offsets.length>1 || cleared) step()
    else mark(true)
  }
  function interrupt() {
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    timer = frame = 0
    mark(false)
    if (!index) return
    index = 0
    average?.release()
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
  return {
    // Call around every ordinary frame, with the time of that frame.
    begin(now) {
      interrupt()
      // While walking, the next frame comes before its own probe.
      if (probe) {
        cancelAnimationFrame(probe)
        note(now)
      }
      resolution(pace.scale)
    },
    end(now) {
      last = now
      counted = !loading
      loading = false
      probe = requestAnimationFrame(paused)
    },
    // The next frame uploads something new. Leave it out of the pace.
    load() { loading = true },
    // The picture is out of date. Stop until the next ordinary frame.
    interrupt,
    dispose() {
      interrupt()
      cancelAnimationFrame(probe)
      average?.dispose()
    },
  }
}
