import { DataTexture, RGFormat } from 'three'

// At each point on the plan, record how far solid material extends from
// below and above. 25 mm resolves even the thin leaves of paired doors.
// This mask is independent of furniture and the height of the cutaway.
const step=25, unit=12, top=255*unit

export function wallMask(plan,blockers) {
  const width=Math.ceil(plan.width/step), depth=Math.ceil(plan.height/step)
  const data=new Uint8Array(width*depth*2)
  const texture=new DataTexture(data,width,depth,RGFormat)
  let previous

  function fill([x,z,w,d,low=0,high=top]) {
    const left=Math.max(0,Math.round(x/step)), right=Math.min(width,Math.round((x+w)/step))
    const back=Math.max(0,Math.round(z/step)), front=Math.min(depth,Math.round((z+d)/step))
    const channel=low>0?1:0
    const height=Math.round((low>0?top-low:high)/unit)
    for (let j=back;j<front;j++) for (let i=left;i<right;i++) {
      const k=2*(j*width+i)+channel
      data[k]=Math.max(data[k],height)
    }
  }
  function update(doors) {
    const opaque=doors.filter(d=>!d.closedGlass)
    const state=opaque.map(d=>+d.isOpen).join('')
    if (previous===state) return false
    previous=state
    data.fill(0)
    for (const box of blockers) fill(box)
    for (const door of opaque) {
      const leaves=door.isOpen?door.open.userData.obstacles:[door.closedSpan]
      for (const rect of leaves) fill([...rect,0,door.head])
    }
    texture.needsUpdate=true
    return true
  }

  // Do not apply the furniture margin to the wall beside a lamp or
  // window. Only the two endpoints themselves are exempt.
  function blocked(from,to) {
    const dx=to[0]-from[0], dz=to[2]-from[2], dy=to[1]-from[1]
    const n=Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/step)
    for (let j=1;j<n;j++) {
      const t=j/n
      const x=Math.floor((from[0]+dx*t)/step), z=Math.floor((from[2]+dz*t)/step)
      if (x<0 || x>=width || z<0 || z>=depth) continue
      const k=2*(z*width+x), y=from[1]+dy*t
      if (y<data[k]*unit || y>top-data[k+1]*unit) return true
    }
    return false
  }
  return {texture,update,blocked}
}

// Short rays for local strips use the same height limits as the baked
// fields. Start on the finished side so a wall can receive its own light.
export const wallShader=/* glsl */ `
  uniform sampler2D wallMask;
  bool shadowed(vec3 p, vec3 source) {
    vec3 ray=source-p;
    float steps=ceil(max(abs(ray.x),abs(ray.z))*${1000/step}.);
    for (float i=1.;i<steps;i++) {
      vec3 q=p+ray*(i/steps);
      vec2 wall=texelFetch(wallMask,ivec2(q.xz*${1000/step}.),0).rg;
      if (q.y<wall.r*${top/1000} || q.y>(1.-wall.g)*${top/1000}) return true;
    }
    return false;
  }
`
