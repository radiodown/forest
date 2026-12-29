import { DataTexture, LinearFilter } from 'three'

// Ceiling fixtures have nearly the same height. Store their combined
// horizontal direction, strength and the glow around each diffuser in one
// plan texture. The shader supplies the height of the receiving surface.
export function lampMap(plan,lamps) {
  const step=Math.max(90,Math.sqrt(plan.width*plan.height/30000))
  const nx=Math.ceil(plan.width/step), nz=Math.ceil(plan.height/step)
  const sx=plan.width/nx, sz=plan.height/nz
  const data=new Uint8Array(nx*nz*4)
  const texture=new DataTexture(data,nx,nz)
  texture.minFilter=texture.magFilter=LinearFilter
  const sources=lamps.map(({x,y,z,w,d})=>{
    const size=Math.min(1,w*d/320000)
    return {at:[x,y,z],power:.56+.66*size,halfW:w*.0005,halfD:d*.0005,peak:.68+.24*size}
  })
  function bake(blocked,wallBlocked) {
    const from=[0,1550,0]
    const top=[0,0,0]
    // Resolve every texel. A three-cell interpolation can bridge an
    // entire partition and blend light from the room on the other side.
    for (let iz=0;iz<nz;iz++) for (let ix=0;ix<nx;ix++) {
      top[0]=from[0]=(ix+.5)*sx
      top[2]=from[2]=(iz+.5)*sz
      let dx=0, dz=0, energy=0, glow=0
      for (const {at,power,halfW,halfD,peak} of sources) {
        const x=(at[0]-from[0])*.001, z=(at[2]-from[2])*.001
        const r2=x*x+z*z
        if (r2>=16) continue
        // Furniture can shade the pool without hiding the glow on the
        // ceiling. A wall or the lintel over an open door clips the glow.
        const u=Math.max(0,Math.abs(x)-halfW), v=Math.max(0,Math.abs(z)-halfD)
        if (u<1.1 && v<1.1) {
          top[1]=at[1]
          const edge=u*u+v*v
          const wash=peak/((1+13*edge)*(1+3*edge))
          if (wash>glow && !wallBlocked?.(top,at)) glow=wash
        }
        if (wallBlocked?.(from,at) || blocked(from,at,160)) continue
        const fade=1.-r2/16
        const weight=power*fade*fade/(1+.68*r2)
        dx+=x*weight
        dz+=z*weight
        energy+=weight
      }
      const i=4*(iz*nx+ix)
      const scale=32/Math.max(.025,energy)
      data[i]=128+Math.round(dx*scale)
      data[i+1]=128+Math.round(dz*scale)
      data[i+2]=Math.round(255*energy/(.72+energy))
      data[i+3]=Math.round(255*glow)
    }
    texture.needsUpdate=true
  }
  return {texture,bake}
}
