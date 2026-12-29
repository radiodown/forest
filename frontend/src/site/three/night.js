import { BufferAttribute, MathUtils } from 'three'

// Use the same twilight in the overview and from a window. The share of
// occupied homes is illustrative and doesn't dim the outdoor lamps.
export function nightAt(altitude,minutes) {
  return {
    strength:1-MathUtils.smoothstep(altitude,-5,3),
    darkness:MathUtils.smoothstep(-altitude,0,7),
    share:minutes>720 ? .55 : .16,
  }
}

// Preserve the facade reflections and the leaf cutouts when adding light.
export function extendMaterial(material,name,extend) {
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey()
  material.onBeforeCompile = (shader,renderer)=>{
    compile.call(material,shader,renderer)
    extend(shader)
  }
  material.customProgramCacheKey = ()=>key+'/'+name
  return material
}

// Each bay keeps its light as the camera moves. At a distance, where a
// window is smaller than a pixel, fade the pattern into its average.
const glow = /* glsl */ `
  vec3 glow(vec3 seed) {
    float a = fract(sin(dot(seed,vec3(12.9898,78.233,37.719)))*43758.5453);
    return mix(vec3(1.,.63,.32),vec3(.93,.92,.82),fract(a*17.))*(.18+.55*fract(a*31.))*step(a,lit);
  }
`
const lamps = {
  // Living rooms, bedrooms, services, lobbies and shops of facadeTexture().
  estate:`float tile = floor(vMapUv.x*8.), high = fract(vMapUv.y);
    vec2 span = tile<2.5 ? vec2(.2,.91) : tile<3.5 ? vec2(.44,.85) : vec2(.1,.85);
    float glass = step(.5,tile)*(1.-step(4.5,tile)*step(tile,6.5))*step(span.x,high)*step(high,span.y);
    vec3 lamp = tile>3.5 ? vec3(.48,.29,.13) : glow(vec3(panel,floor(vMapUv.y),tile));
    float blur = smoothstep(.25,.8,fwidth(vMapUv.y));
    // Keep the uprights and rail of the pane visible at close range.
    vec3 pane = sampledDiffuseColor.rgb;
    lamp *= mix(.23+.77*smoothstep(.08,.29,pane.b),1.,blur);
    // The left of tile zero holds the vertical lobby numbers. The strip
    // on the right is reserved for the canopy and pilotis downlights.
    if (vMapUv.x<.055) outgoingLight += night*pane*vec3(1.,.87,.65);
    if (tile==0. && vMapUv.x>.08) outgoingLight += night*vec3(1.45,.95,.51);`,
  town:`vec2 at = fract(vMapUv);
    float glass = step(.18,at.x)*step(at.x,.82)*step(.26,at.y)*step(at.y,.73)*step(.01,abs(vMapUv.x)+abs(vMapUv.y));
    vec3 lamp = glow(vec3(panel,floor(vMapUv)));
    float blur = smoothstep(.25,.8,max(fwidth(vMapUv.x),fwidth(vMapUv.y)));`,
}

export function lightWindows({geometry,material},kind,uniforms) {
  const {array} = geometry.index, panel = new Float32Array(geometry.attributes.position.count)
  for (let i=0;i<array.length;i+=3) for (let k=0;k<3;k++) panel[array[i+k]] = array[i]%4093
  geometry.setAttribute('panel',new BufferAttribute(panel,1))
  extendMaterial(material,'windows/'+kind,shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader = 'attribute float panel; varying float vPanel;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPanel = panel;')
    shader.fragmentShader = 'uniform float night, lit; varying float vPanel;\n'+glow+
      shader.fragmentShader.replace('#include <opaque_fragment>',`if (night>0.) {
        float panel = floor(vPanel+.5);
        ${lamps[kind]}
        outgoingLight += night*glass*mix(lamp,vec3(.38,.29,.19)*lit,blur);
      }
      #include <opaque_fragment>`)
  })
}
