// The shadow grid of a room has cells of 50 mm, too coarse for the gap
// between two cushions or under a table top. Measure once per product how
// much of the surroundings each vertex sees, on a finer grid of its own.
const cell=14, reach=260, rays=28

// Even directions over a hemisphere, denser around the normal.
const directions=new Float64Array(Array.from({length:rays},(_,i)=>{
  const s=(i+.5)/rays, r=Math.sqrt(s), angle=i*2.39996
  return [r*Math.cos(angle),r*Math.sin(angle),Math.sqrt(1-s)]
}).flat())

export function contactShade(geometry) {
  const {position,normal,uv1}=geometry.attributes, index=geometry.index.array
  geometry.computeBoundingBox()
  const {min,max}=geometry.boundingBox
  const size=['x','y','z'].map(a=>Math.ceil((max[a]-min[a])/cell)+3)
  const filled=new Uint8Array(size[0]*size[1]*size[2])
  const [nx,ny,nz]=size, at=position.array, facing=normal.array
  // From here on in cells of the grid.
  const x0=1-min.x/cell, y0=1-min.y/cell, z0=1-min.z/cell
  for (let t=0;t<index.length;t+=3) {
    const a=index[t]*3, b=index[t+1]*3, c=index[t+2]*3
    const ax=at[a]/cell+x0, ay=at[a+1]/cell+y0, az=at[a+2]/cell+z0
    const bx=at[b]/cell+x0-ax, by=at[b+1]/cell+y0-ay, bz=at[b+2]/cell+z0-az
    const cx=at[c]/cell+x0-ax, cy=at[c+1]/cell+y0-ay, cz=at[c+2]/cell+z0-az
    const long=Math.sqrt(Math.max(bx*bx+by*by+bz*bz,cx*cx+cy*cy+cz*cz,(cx-bx)**2+(cy-by)**2+(cz-bz)**2))
    const n=Math.max(1,Math.ceil(long/.7))
    for (let i=0;i<=n;i++) for (let j=0;j<=n-i;j++) {
      const u=i/n, v=j/n
      filled[((az+bz*u+cz*v|0)*ny+(ay+by*u+cy*v|0))*nx+(ax+bx*u+cx*v|0)]=1
    }
  }
  const far=reach/cell, count=position.count
  for (let i=0;i<count;i++) {
    const a=facing[3*i], b=facing[3*i+1], c=facing[3*i+2]
    // Any two directions across the normal.
    let sx=0, sy=0, sz=0
    if (Math.abs(b)<.9) { sx=c; sz=-a } else { sy=-c; sz=b }
    const l=Math.sqrt(sx*sx+sy*sy+sz*sz)
    sx/=l; sy/=l; sz/=l
    const tx=b*sz-c*sy, ty=c*sx-a*sz, tz=a*sy-b*sx
    const x=at[3*i]/cell+x0+a*.7, y=at[3*i+1]/cell+y0+b*.7, z=at[3*i+2]/cell+z0+c*.7
    let open=0
    for (let r=0;r<directions.length;r+=3) {
      const u=directions[r], v=directions[r+1], w=directions[r+2]
      const dx=sx*u+tx*v+a*w, dy=sy*u+ty*v+b*w, dz=sz*u+tz*v+c*w
      let free=1
      // The first steps are still inside the cells of the surface itself.
      for (let d=2.3;d<far;d+=.9) {
        const p=x+dx*d, q=y+dy*d, s=z+dz*d
        // The floor.
        if (q<y0) { free=.62; break }
        if (p<0 || s<0 || p>=nx || q>=ny || s>=nz) break
        if (filled[((s|0)*ny+(q|0))*nx+(p|0)]) { free=d/far*.7; break }
      }
      open+=free
    }
    uv1.setX(i,open/rays)
  }
}
