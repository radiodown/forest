import { alongWall, paint as p } from './geometry.js'

const {darkBronze:bronze,graphite,led}=p
const porcelain='#f4eee1', sage='#819283', espresso='#3d322a'

// Along the display from left to right on the plan, then into the recess.
// The outline is the same clipped polygon used by the map and walking bounds.
export function kitchenDisplay({base,upper,glass},decor,{rings,display},f) {
  const {vertical,start,length,style,left,right,bodyDepth=display.depth,frontInset=0}=display
  const front=display.front-frontInset, depth=bodyDepth-frontInset
  const width=length-left-right, end=length-right
  const open=style==='open', flap=style==='flap'
  const finish=f.tall, stone=f.displayStone
  const frame=flap?graphite:bronze
  const top=flap?2050:2310
  const back=display.depth-frontInset-20, setback=open?72:26
  const box=alongWall({x:vertical?front:start,z:vertical?start:front,vertical,flip:true})
  const at=(u,v)=>vertical?[front-v,start+u]:[start+u,front-v]
  base.footprint(rings[0],860)
  // Only recess the carcass. The door faces and stone lip fill the rest
  // of the footprint used for collisions and the plan.
  const points=frontInset ? rings[0].map(([x,z])=>vertical?[Math.min(x,front),z]:[x,Math.min(z,front)]) : rings[0]
  base.polygon(points,5,74,bronze)
  base.polygon(points,79,751,'#978878')
  base.polygon(points,830,30,stone)
  // Two rows of handleless drawers with a shadow gap and a recessed rail.
  const count=Math.max(2,Math.round(width/610)), pitch=width/count
  for (const y of [84,462]) {
    box(base,left,-4,y,width,6,366,bronze)
    for (let i=0;i<count;i++)
      box(base,left+pitch*i+2,-21,y,pitch-4,16,356,finish,3)
  }
  box(base,left,-25,832,width,26,28,stone,2)
  box(base,left,back,860,width,16,190,stone)
  box(upper,left,back,1050,width,16,top-1050,stone)
  for (const [u,w] of [[0,left],[end,right]]) {
    // Closed pull-out modules flank the open niche. Keep the horizontal
    // seam of the cutaway at the same height as the rest of the kitchen.
    for (const [part,y,h] of [[base,78,972],[upper,1050,1310]]) {
      // Keep the ends clear of the drawer case and of the panels.
      box(part,u?u:-1,0,y,w+1,depth,h,'#a49686')
      box(part,u+2,-22,y,w-4,23,h,finish)
      // The exposed end panel stands 1 mm proud of the carcass.
      box(part,u?u-1:u+w-15,1,y,16,depth-2,h,finish)
    }
    if (w>100) {
      box(base,u+(u?12:w-20),-25,800,8,6,250,bronze)
      box(upper,u+(u?12:w-20),-25,1050,8,6,120,bronze)
    }
  }
  box(upper,0,0,2360,length,depth,36,finish)
  box(upper,left,0,top,width,depth,2360-top,finish)
  const levels=open?[1510,1880]:flap?[1510,1780]:[1510,1775,2040]
  for (const y of levels) {
    box(upper,left,setback,y,width,back-setback,open?26:17,open?f.upper:finish,3)
    box(upper,left,setback-3,y,width,6,open?26:16,frame)
  }
  for (const y of [...levels,top])
    box(upper,left+14,back-62,y-6,width-28,22,7,led,2)
  // Glass is a separate transparent batch. The narrow bronze rails do
  // not occlude the illuminated shelves and their contents.
  if (!open) {
    const doors=flap?1:3
    const w=width/doors
    for (let i=0;i<doors;i++) {
      const u=left+i*w, h=top-1510
      for (const a of [u+2,u+w-19]) box(upper,a,0,1510,17,23,h,frame)
      for (const y of [1510,top-20]) box(upper,u+19,0,y,w-38,23,20,frame)
      box(glass,u+19,8,1530,w-38,5,h-40,p.glass)
      box(upper,u+19,-1,1514,w-38,5,3,p.steel)
    }
  }
  // Freestanding objects live on a separate switch and never block travel.
  const shelfTop=levels[0]+(open?26:17)
  const v=back*.56
  function pot(u,y,color,h,r) {
    const [x,z]=at(u,v)
    decor.round(x,z,y,r*.73,h,color,r)
    decor.round(x,z,y+h-13,r,9,bronze)
    decor.round(x,z,y+h-1,r-5,2,espresso)
    for (let i=0;i<10;i++) {
      const a=i*2.4, reach=r*(.65+(i%3)*.59)
      const dx=Math.sin(a)*reach, dz=Math.cos(a)*reach
      const high=y+h+58+(i%4)*46
      decor.rod(x,z,y+h,x+dx,z+dz,high,2.6,'#536542')
      decor.oval(x+dx,z+dz,high,54,102,19,i%2?'#738657':'#41593e',[.42,a,.34])
    }
  }
  function dishes(u,y,n,r,color) {
    const [x,z]=at(u,v)
    for (let i=0;i<n;i++) {
      decor.round(x,z,y+13*i,r*.7,10,color,r)
      decor.round(x,z,y+13*i+10,r,3,bronze)
    }
  }
  // A stone tray with a small coffee service.
  const tray=left+width*.28
  box(decor,tray-210,v-96,860,420,192,15,p.dark,6)
  const [x,z]=at(tray-96,v)
  decor.round(x,z,875,64,128,graphite,56)
  decor.round(x,z,1003,56,12,bronze)
  decor.round(x,z,1015,12,14,p.dark)
  const [a,b]=at(tray-186,v)
  decor.rod(x,z,920,a,b,1000,15,graphite,7)
  decor.tube([[48,982],[96,985],[99,928],[57,913]].map(([u,y])=>
    [...at(tray-96+u,v),y]),6,p.wood)
  for (const d of [34,125]) {
    const pos=at(tray+d,v)
    decor.round(...pos,875,29,61,porcelain,37)
    decor.round(...pos,936,33,1,espresso)
    decor.tube([[31,927],[54,923],[51,901],[28,897]].map(([u,y])=>
      [...at(tray+d+u,v),y]),4,porcelain)
  }
  pot(left+width*.77,860,espresso,128,76)
  // Frame and a pair of books on the open shelf in the 84A exhibit.
  if (open) {
    const edge=left+width*.44
    box(decor,edge,back-36,shelfTop,235,22,259,graphite,3)
    box(decor,edge+10,back-38,shelfTop+10,215,3,239,porcelain)
    box(decor,edge+36,back-40,shelfTop+40,164,3,95,sage)
    box(decor,edge+55,back-41,shelfTop+118,66,3,78,'#bc875a')
    for (let i=0;i<2;i++) {
      box(decor,edge-50+i*10,105,shelfTop+i*28,245,155,27,i?sage:espresso,3)
      box(decor,edge-42+i*10,104,shelfTop+i*28+4,229,3,19,porcelain)
    }
  } else {
    const mid=left+width*.51
    // Compact coffee machine, with a cup under the spout.
    box(decor,mid-92,v-105,860,184,210,23,graphite,6)
    box(decor,mid-92,v,880,184,105,278,espresso,12)
    box(decor,mid-92,v-101,1058,184,114,106,graphite,12)
    box(decor,mid-85,v-105,1080,170,5,51,bronze,2)
    for (const shift of [-44,0,44]) box(decor,mid+shift-4,v-108,1100,8,4,6,led)
    decor.round(...at(mid,v-53),1020,15,40,p.steel)
    decor.round(...at(mid,v-53),883,32,78,porcelain,40)
    decor.round(...at(mid,v-53),961,35,1,espresso)
  }
  dishes(left+width*.72,shelfTop,4,87,porcelain)
  dishes(left+width*.29,shelfTop,3,82,sage)
  for (let i=0;i<3;i++) {
    const pos=at(left+width*.68+i*98,v)
    const y=levels[1]+(open?26:17), h=106+35*(i%2)
    decor.round(...pos,y,41,h,i===0?espresso:porcelain)
    decor.round(...pos,y+h,43,13,p.wood)
  }
  const pos=at(left+width*.28,v)
  const y=levels[1]+(open?26:17)
  decor.round(...pos,y,55,104,sage,83)
  decor.round(...pos,y+104,83,63,sage,28)
  decor.round(...pos,y+167,28,44,sage)
  if (levels.length===3) {
    dishes(left+width*.35,2057,5,90,porcelain)
    dishes(left+width*.66,2057,3,85,sage)
  }
}

// The low return below the window shares the first three shelf elevations.
export const pantryBoards=[135,515,905,1330,1760,2200]

// Arrange the pantry contents in the middle of each clear shelf bay.
export function pantryContents(decor,points,low) {
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
  const x=Math.min(...xs),z=Math.min(...zs)
  const w=Math.max(...xs)-x,d=Math.max(...zs)-z
  const vertical=d>w, length=Math.max(w,d),depth=Math.min(w,d)
  if (depth<200 || length<350) return
  const n=Math.max(1,Math.round(length/605)), span=(length-32)/n
  const [bottom,second,third,fourth,fifth]=pantryBoards.map(y=>y+26)
  for (let i=0;i<n;i++) {
    const mid=16+(i+.5)*span
    const [a,b]=vertical?[x+w/2,z+mid]:[x+mid,z+d/2]
    const width=Math.min(335,span-95), size=Math.min(224,depth-42)
    const [u,v]=vertical?[size,width]:[width,size]
    const basket=(y,color)=>{
      decor.box(a-u/2,b-v/2,y,u,v,140,color,12)
      decor.box(a-u/2-3,b-v/2-3,y+120,u+6,v+6,18,color,7)
      decor.box(a-u/2+9,b-v/2+9,y+140,u-18,v-18,2,'#786755',1)
      for (const sign of [-1,1]) {
        if (vertical) decor.box(a+sign*u/2-1,b-48,y+74,2,96,23,espresso)
        else decor.box(a-48,b+sign*v/2-1,y+74,96,2,23,espresso)
      }
    }
    basket(bottom,i%2?porcelain:'#b38c60')
    if (!low && i%3!==1) basket(fifth,i%2?sage:p.ivory)
    if (!low && i%2) basket(fourth,p.ivory)
    if (!low && !(i%2)) {
      for (const s of [-1,1]) {
        const pos=vertical?[a,b+s*58]:[a+s*58,b]
        decor.round(...pos,fourth,46,156,espresso)
        decor.round(...pos,fourth+156,46,44,espresso,17)
        decor.round(...pos,fourth+200,17,43,espresso)
        decor.round(...pos,fourth+243,18,26,bronze)
        decor.round(...pos,fourth+42,47,69,porcelain)
      }
    }
    const y=low || i%2?second:third
    for (const s of [-1,0,1]) {
      const pos=vertical?[a,b+s*101]:[a+s*101,b]
      const h=146+32*(1+s)
      decor.round(...pos,y,42,h,[porcelain,'#b89564',sage][s+1])
      decor.round(...pos,y+h,44,16,p.wood)
      decor.round(...pos,y+h-12,42.5,7,bronze)
    }
  }
}
