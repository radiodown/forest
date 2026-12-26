import {
  Color, DepthTexture, Frustum, LessEqualCompare, Light, LightShadow, LinearFilter, Matrix4, OrthographicCamera,
  RedFormat, UnsignedShortType, Vector3, Vector4, WebGLRenderTarget,
} from 'three'

const goldenAngle = Math.PI*(3-Math.sqrt(5))
const columns = 6, rows = 4, count = columns*rows
const distance = 640
// Part of the light from the sky that buildings and plants can block.
const share = .62

// Directions spread over the sky, more of them overhead, where a flat
// surface receives most of its light.
export function skyDirection(i,count) {
  const height = Math.sqrt(1-.96*(i+.5)/count), across = Math.sqrt(1-height*height)
  return [across*Math.cos(i*goldenAngle),height,across*Math.sin(i*goldenAngle)]
}

// One shadow map for every part of the sky, side by side in a single
// texture. three.js fills all of them in its ordinary shadow pass.
class SkyShadow extends LightShadow {
  constructor(size) {
    super(new OrthographicCamera(-1,1,1,-1,80,1200))
    this.mapSize.setScalar(size)
    this.autoUpdate = false
    this._frameExtents.set(columns,rows)
    this._viewportCount = count
    this._viewports = Array.from({length:count},(_,i)=>new Vector4(i%columns,Math.floor(i/columns),1,1))
    this.cameras = Array.from({length:count},()=>new OrthographicCamera())
    this.frusta = this.cameras.map(()=>new Frustum())
    this.matrices = this.cameras.map(()=>new Matrix4())
    // Half the depth that three.js would allocate, and hardly any colour.
    const width = size*columns, height = size*rows
    const depth = new DepthTexture(width,height,UnsignedShortType)
    depth.compareFunction = LessEqualCompare
    depth.minFilter = depth.magFilter = LinearFilter
    this.map = new WebGLRenderTarget(width,height,{format:RedFormat,depthTexture:depth})
  }
  getCamera(i) { return this.cameras[i] }
  getFrustum(i) { return this.frusta[i] }
  updateMatrices(light) {
    const {left,right,bottom,top,near,far} = this.camera
    this.cameras.forEach((camera,i)=>{
      Object.assign(camera,{left,right,bottom,top,near,far})
      camera.updateProjectionMatrix()
      camera.position.fromArray(skyDirection(i,count)).multiplyScalar(distance).add(light.target)
      camera.lookAt(light.target)
      camera.updateMatrixWorld()
      this._updateMatrix(camera,this.matrices[i],this.frusta[i])
    })
  }
}

const declarations = /* glsl */ `
  uniform highp sampler2DShadow skyMap;
  uniform mat4 skyMatrix[${count}];
  uniform vec3 skyDirection[${count}];
  uniform vec3 skyColor;
  uniform float skyShare, skyOffset, skyTexel;

  vec3 openSky(vec3 position, vec3 normal) {
    const vec2 tiles = vec2(${columns}.,${rows}.);
    float light = 0.;
    for (int i=0;i<${count};i++) {
      float facing = dot(normal,skyDirection[i]);
      if (facing<=0.) continue;
      if (receiveShadow) {
        vec3 at = (skyMatrix[i]*vec4(position+normal*skyOffset,1.)).xyz;
        if (all(lessThan(abs(at-.5),vec3(.5)))) {
          // Do not let the filter reach into the map next to this one.
          at.xy = (clamp(at.xy,skyTexel,1.-skyTexel)+vec2(i%${columns},i/${columns}))/tiles;
          facing *= texture(skyMap,at);
        }
      }
      light += facing;
    }
    return skyColor*light;
  }
`
const lighting = /* glsl */ `
  #include <lights_fragment_begin>
  if (skyShare>0.) {
    vec3 position = ((vec4(geometryPosition,1.)-viewMatrix[3])*viewMatrix).xyz;
    irradiance = irradiance*(1.-skyShare)+openSky(position,normalize(geometryNormal*mat3(viewMatrix)));
  }
`

// Soft daylight that darkens courtyards and the feet of the towers. It does
// not depend on the camera, so a moving frame shows the same light as the
// picture at rest. The light itself only makes three.js draw its shadows.
export function createSkylight(hemisphere,size) {
  const light = new Light('#e2efff')
  const shadow = light.shadow = new SkyShadow(size)
  const target = light.target = new Vector3()
  light.castShadow = true
  const color = new Color()
  const uniforms = {
    skyMap:{value:shadow.map.depthTexture},
    skyMatrix:{value:shadow.matrices},
    skyDirection:{value:Array.from({length:count},(_,i)=>new Vector3(...skyDirection(i,count)))},
    skyColor:{value:color},
    skyShare:{value:0},
    skyOffset:{value:0},
    skyTexel:{value:.5/size},
  }
  const lit = new WeakSet()
  return {
    light,
    // Let a material receive this light, on top of its own shader changes.
    receive(material) {
      if (!material.isMeshLambertMaterial || lit.has(material)) return material
      lit.add(material)
      const compile = material.onBeforeCompile, key = material.customProgramCacheKey()
      material.onBeforeCompile = (shader,renderer)=>{
        compile.call(material,shader,renderer)
        Object.assign(shader.uniforms,uniforms)
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n'+declarations)
          .replace('#include <lights_fragment_begin>',lighting)
      }
      material.customProgramCacheKey = ()=>key+'sky'
      return material
    },
    // Draw the shadows within this distance of a point on the ground.
    cover(point,reach) {
      if (shadow.camera.right===reach && target.equals(point)) return
      target.copy(point)
      Object.assign(shadow.camera,{left:-reach,right:reach,bottom:-reach,top:reach})
      // A little more than one texel keeps surfaces from shading themselves.
      uniforms.skyOffset.value = 2.2*reach/size
      shadow.needsUpdate = true
    },
    refresh() { shadow.needsUpdate = true },
    set open(open) { uniforms.skyShare.value = open ? share : 0 },
    // As much light as this share of the open sky gives the ground.
    update() { color.copy(light.color).multiplyScalar(hemisphere.intensity*share*1.5/count) },
    dispose() {
      shadow.map.depthTexture.dispose()
      shadow.dispose()
    },
  }
}
