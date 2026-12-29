import { Data3DTexture, LinearFilter, Vector3 } from 'three'
import { windowProfile } from '../plan/windowLayout.js'
import { ceilingHeightFor } from '../plan/ceilingLayout.js'

// Precompute the incoming light in plan space. Each texel stores the
// direction weighted by the light from all windows, and its diffuse energy.
// The same volume serves ceilings, walls, floors and reflected cameras.
// Pools of sunshine on the floor act as further sources that face up.
export function daylightVolume(plan,pools=[],ny=6) {
  const height=ceilingHeightFor(plan)
  const extent=new Vector3(plan.width,height,plan.height).multiplyScalar(.001)
  // Keep roughly 20 cm spacing in typical homes and bound the work in
  // wide penthouses. The lighting is much smoother than the shadow field.
  const spacing=Math.max(200,Math.sqrt(plan.width*plan.height/4800))
  const nx=Math.ceil(plan.width/spacing), nz=Math.ceil(plan.height/spacing)
  const data=new Uint8Array(nx*ny*nz*4)
  const texture=new Data3DTexture(data,nx,ny,nz)
  texture.magFilter=texture.minFilter=LinearFilter
  const lights=[]
  for (const o of plan.geometry.openings) {
    if (o.kind!=='glass' || !o.exterior) continue
    const [bottom,top]=windowProfile(o,plan)
    const width=o.end-o.start, mid=(o.start+o.end)/2, y=(bottom+top)/2
    const x=o.vertical?o.axis:mid, z=o.vertical?mid:o.axis
    const span=width*.26
    lights.push({x,y,z,area:width*(top-bottom)*.0000005,vertical:o.vertical,
      left:[x-(o.vertical?0:span),y,z-(o.vertical?span:0)],
      right:[x+(o.vertical?0:span),y,z+(o.vertical?span:0)]})
  }
  for (const {x,z,strength} of pools) {
    const left=[x-300,120,z], right=[x+300,120,z]
    lights.push({x,y:0,z,area:strength*.34,pool:true,left,right})
  }
  const sum=new Float32Array(4*ny)
  function bake(blocked,wallBlocked) {
    const from=[0,Math.min(1550,height*.65),0]
    for (let iz=0;iz<nz;iz++) for (let ix=0;ix<nx;ix++) {
      from[0]=(ix+.5)*plan.width/nx
      from[2]=(iz+.5)*plan.height/nz
      sum.fill(0)
      for (const light of lights) {
        const dx=(light.x-from[0])*.001, dz=(light.z-from[2])*.001
        const r2=dx*dx+dz*dz
        if (r2>49) continue
        // Two samples across the glazing soften shadows at a doorway.
        // Only the furniture grid needs clearance around the window frame.
        const left=wallBlocked?.(from,light.left) || blocked(from,light.left,350)
        const right=wallBlocked?.(from,light.right) || blocked(from,light.right,350)
        if (left && right) continue
        const visibility=left || right ? .5 : 1
        const face=light.pool ? 1 : Math.abs(light.vertical?dx:dz)/Math.sqrt(.25+r2)
        const energy=light.area*visibility*(.24+.76*face)*Math.min(1,(49-r2)/20)
        for (let iy=0;iy<ny;iy++) {
          const dy=(light.y-(iy+.5)*height/ny)*.001
          const d2=r2+dy*dy
          const weight=energy/(.7*light.area+.45+.72*d2)
          const factor=weight/Math.sqrt(d2+.2)
          sum[4*iy]+=dx*factor
          sum[4*iy+1]+=dy*factor
          sum[4*iy+2]+=dz*factor
          sum[4*iy+3]+=weight
        }
      }
      for (let iy=0;iy<ny;iy++) {
        const p=((iz*ny+iy)*nx+ix)*4, w=sum[4*iy+3]
        const scale=127/Math.max(1,w)
        for (let c=0;c<3;c++) data[p+c]=128+Math.round(scale*sum[4*iy+c])
        data[p+3]=Math.min(255,Math.round(200*w))
      }
    }
    texture.needsUpdate=true
  }
  return {texture,extent,bake}
}
