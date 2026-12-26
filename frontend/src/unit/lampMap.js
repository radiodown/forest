import { DataTexture, LinearFilter } from 'three'

// Ceiling fixtures have nearly the same height. Store their combined
// horizontal direction, strength and the glow around each diffuser in one
// plan texture. The shader supplies the height of the receiving surface.
export function lampMap(plan,lamps) {
  const step=Math.max(90,Math.sqrt(plan.width*plan.height/30000))
  const nx=3*Math.ceil(plan.width/(step*3)), nz=3*Math.ceil(plan.height/(step*3))
  const sx=plan.width/nx, sz=plan.height/nz
  const data=new Uint8Array(nx*nz*4)
  const texture=new DataTexture(data,nx,nz)
  texture.minFilter=texture.magFilter=LinearFilter
  const sources=lamps.map(({x,y,z,w,d})=>({at:[x,y,z],power:.56+.66*Math.min(1,w*d/320000)}))
  // The soft glow on the ceiling needs finer spacing than the pool below.
  // It stays fixed even if a cabinet or door moves.
  for (const {x,z,w,d} of lamps) {
    const peak=.68+.24*Math.min(1,w*d/320000)
    const rx=(w/2+1100)/sx, rz=(d/2+1100)/sz
    for (let iz=Math.max(0,Math.floor(z/sz-rz));iz<Math.min(nz,z/sz+rz);iz++)
      for (let ix=Math.max(0,Math.floor(x/sx-rx));ix<Math.min(nx,x/sx+rx);ix++) {
        const u=Math.max(0,Math.abs((ix+.5)*sx-x)-w/2)*.001
        const v=Math.max(0,Math.abs((iz+.5)*sz-z)-d/2)*.001
        const edge=u*u+v*v
        const i=4*(iz*nx+ix)+3
        data[i]=Math.max(data[i],Math.round(255*peak/((1+13*edge)*(1+3*edge))))
      }
  }

  function bake(blocked) {
    const from=[0,1550,0]
    for (let iz=1;iz<nz;iz+=3) for (let ix=1;ix<nx;ix+=3) {
      from[0]=(ix+.5)*sx
      from[2]=(iz+.5)*sz
      let dx=0, dz=0, energy=0
      for (const {at,power} of sources) {
        const x=(at[0]-from[0])*.001, z=(at[2]-from[2])*.001
        const r2=x*x+z*z
        if (r2>=16) continue
        // Use the existing wall and furniture grid. Leave the last part of
        // the ray clear of the lamp housing and any recessed ceiling lip.
        if (blocked(from,at,160)) continue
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
    }
    // Interpolate between visibility samples, including across the edge of
    // a cabinet shadow. Fill the border from the nearest complete cell.
    function interpolate(i,stride,first,last) {
      for (let c=i;c<i+3;c++) {
        data[c-stride]=first?data[c]:Math.round((data[c-3*stride]+2*data[c])/3)
        data[c+stride]=last?data[c]:Math.round((data[c+3*stride]+2*data[c])/3)
      }
    }
    for (let iz=1;iz<nz;iz+=3) for (let ix=1;ix<nx;ix+=3)
      interpolate(4*(iz*nx+ix),4,ix===1,ix===nx-2)
    for (let iz=1;iz<nz;iz+=3) for (let ix=0;ix<nx;ix++)
      interpolate(4*(iz*nx+ix),4*nx,iz===1,iz===nz-2)
    texture.needsUpdate=true
  }
  return {texture,bake}
}
