import { screenLeaves, screenTrack } from '../plan/doors.js'
import { alongWall, batch, paint as p } from './geometry.js'

const aluminium=['#cec6b7','satin']
const lip=['#e5e0d6','satin']
const channel=['#786f63','metal']
const stile=24

// Catalogue pp. 26, 42, 44 and the 74, 84A and 113 tours. The recessed
// tracks run to the end of the parked leaf, including on the bedroom wall.
export function slidingDoor({base,upper},o,ceiling,cut,stone) {
  const {vertical,axis,start,end,depth,panels,style}=o
  const box=alongWall({x:0,z:0,vertical})
  const leaves=screenLeaves(o)
  const entry=style==='entry', slatted=style==='dress'
  const bottom=entry?19:8, top=ceiling-27
  const width=end-start
  if (entry) box(base,start,axis-48,2,width,96,10,stone)

  // A thin return lines the reveal. There is no timber casing or transom.
  for (const u of [start,end-9]) {
    const face=axis-depth/2-(o.side<0?o.returnDepth:0)
    for (const [part,y,h] of [[base,0,cut],[upper,cut,ceiling-cut]])
      box(part,u,face,y,9,depth+o.returnDepth,h,aluminium)
  }
  const {start:from,length:run}=screenTrack(leaves)
  const floor=entry && panels>1?12:0
  for (const {axis:n} of leaves) {
    box(upper,from,n-16,ceiling-24,run,32,24,aluminium)
    box(upper,from,n-10,ceiling-26,run,20,2,channel)
    box(base,from,n-10,floor,run,20,4,lip)
    box(base,from,n-3,floor+4,run,6,1,channel)
  }

  function state(part,glass,open) {
    const height=glass?top:cut
    for (const leaf of leaves) {
      const {axis:n,span}=leaf
      const u=open?leaf.open:leaf.closed
      const light=span-stile*2, sill=bottom+50, head=height-31
      for (const edge of [u,u+span-stile]) {
        box(part,edge,n-14,bottom,stile,28,height-bottom,aluminium,1)
        // Full-height grip channel inside the stile, on both faces.
        for (const face of [n-15,n+14]) {
          box(part,edge+6,face,bottom+3,6,1,height-bottom-6,channel)
          box(part,edge+12,face,bottom+3,3,1,height-bottom-6,lip)
        }
      }
      box(part,u+stile,n-14,bottom,light,28,sill-bottom,aluminium,1)
      box(part,u+stile,n-14,head,light,28,height-head,glass?aluminium:'#668b97',1)
      if (glass) box(glass,u+stile,n-4,sill,light,8,head-sill,p.glass)
      if (slatted) {
        // Roughly 15 vertical bars across the 84A leaf. Model their depth
        // so the gaps narrow when the panel is viewed from the side.
        const spaces=Math.round(light/54)
        for (let i=1;i<spaces;i++) {
          const x=u+stile+light*i/spaces
          box(part,x-9,n-13,sill,18,26,head-sill,aluminium,1)
        }
      }
    }
    // The overlapping stiles leave no walkable gap between adjacent tracks.
    const a=open?leaves[0].open:leaves[0].closed
    const b=open?a+leaves[0].span:leaves.at(-1).closed+leaves.at(-1).span
    const n=leaves[0].axis-15, d=leaves.at(-1).axis+15-n
    if (vertical) part.block(n,a,d,b-a)
    else part.block(a,n,b-a,d)
  }
  const open=batch(),closed=batch(),openLow=batch(),closedLow=batch()
  const openGlass=batch(),closedGlass=batch()
  state(open,openGlass,true)
  state(closed,closedGlass,false)
  state(openLow,null,true)
  state(closedLow,null,false)
  return {open,closed,openLow,closedLow,openGlass,closedGlass,screen:o}
}
