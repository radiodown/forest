import { darker, drum, seam } from './appliances.js'
import { ahead, move, rect, rounded, spun } from './parts.js'
import { feet, sheet, steelDrum } from './trom.js'

// Samsung's Bespoke AI machines with a wide display, from 2025 on. The outer
// sizes are the maker's, and how far the door and the back stand out is in its
// drawing; the rest is measured on photographs. No names or logos.
const black=['#07080a','glass'], soot=['#0f1010','matte'], shell=['#212224','matte'], rim=['#17181a','satin'], print=['#aeb3b7','matte']
const out=24, bulge=22

// A black case behind the coloured sheet. Three frames, one in the other, are
// pressed into each side. low: where the case begins, frame: the outer one as
// [y, height].
function shellOf(s,[w,d,h],low,[y,tall]) {
  const back=-d/2+bulge, z=d/2-out, front=z-14
  feet(s,w,back,z)
  s.box([0,(low+h-5)/2,(back+front)/2],[w-3,h-5-low,front-back],shell,{bevel:3,cuts:[3,6,4],skip:[2,1]})
  // The lid, which ends in a thin dark line above the sheet.
  s.box([0,h-18,(back+z-1)/2],[w,36,z-1-back],shell,{bevel:3,cuts:[4,2,4]})
  for (const u of [-1,1]) {
    const side=move(u*(w/2-1.5),0,0).multiply(spun(u*Math.PI/2)), mid=u*(front-90-(front-90-back-34)/2)
    for (const [wide,high] of [[0,0],[150,116],[262,266]]) {
      const ring=(inset,up)=>rounded(front-back-124-wide-2*inset,tall-high-2*inset,Math.max(6,54-inset),-mid,y).map(([a,b])=>[a,b,up])
      s.loft([ring(0,0),ring(4,1.5),ring(18,1.5),ring(22,0)],shell,{caps:false,matrix:side,crease:20})
    }
    s.plate(rounded(34,84,9,-mid+u*96,y-tall*.24),1.4,soot,{matrix:side})
  }
  // The cover of the drum and its pipes.
  const cover=(inset,at)=>rounded(w-120-2*inset,h*.74-2*inset,70-inset,0,h*.47).map(([a,b])=>[a,b,at])
  s.loft([cover(26,-d/2),cover(8,-d/2+7),cover(0,back+2)],['#8f9295','satin'],{crease:15})
}

// A flat ring of dark glass with a black edge around the window.
function glassDoor(s,y,z,{window:open,dryer}) {
  const at=ahead(0,y,z), r=300
  s.lathe([[r,-4],[r,9],[r-1,12],[r-4,13.6]],rim,{matrix:at,segments:72})
  s.lathe([[r-4,13.4],[r-14,15.4],[r-50,19.4],[open+30,out-1],[open+4,out],[open-7,out-2],[open-9,out-6]],black,{matrix:at,segments:72})
  const inside=at.clone().multiply(move(0,out-43.5,0))
  if (dryer) drum(s,inside,open,true)
  // One of the three ribs points down.
  else steelDrum(s,inside.multiply(spun(Math.PI)),open-7)
}

// The display of 7 inches in its panel of 197 x 102.
function display(s,y,z,tint) {
  s.plate(rounded(197,102,5,0,y),1.6,black,{z:z+.4})
  s.plate(rounded(154,94,2,2,y),.8,['#0d141b','glass'],{z:z+1.4})
  s.plate(rounded(66,72,5,36,y-1),.8,['#1d252c','glass'],{z:z+1.9})
  s.plate(rounded(17,17,3,36,y+2),.8,tint,{z:z+2.3})
  for (const [wide,high,x,up] of [[58,7,-40,14],[20,5,-42,-7],[24,6,-22,-30],[34,3,30,27]]) s.plate(rect(wide,high,x,y+up),.8,print,{z:z+1.9})
  s.lathe([[5,-1],[5,2.3],[0,2.3]],tint,{matrix:ahead(-62,y-7,z),segments:14})
}
const wash=['#4d8fc4','matte'], dry=['#c9765f','matte']

// 686 x 984 x 875 or 872. flap: [x, y, width, height] below the door.
const machine=(d,flap,dryer)=>(s,{body})=>{
  const w=686, h=984, z=d/2-out, low=40, line=darker(body,.5)
  shellOf(s,[w,d,h],low+6,[500,800])
  sheet(s,w,[low,h-4.6],[z,15],body,[0,538,dryer ? 180 : 198])
  glassDoor(s,538,z,{window:dryer ? 172 : 194,dryer})
  display(s,913,z,dryer ? dry : wash)
  seam(s,[-213,912,199,100],z+.1,line)
  seam(s,flap,z+.1,line)
  s.solid([0,h/2,-10],[w,h,d-60]); s.block(0,0,w,d)
}
export const aiWasher=machine(875,[-159,109,156,124]), aiDryer=machine(872,[148,133,327,176],true)

// One drum that washes and dries, 686 x 1110 x 875, on a plinth of its own.
export function aiCombo(s,{body}) {
  const [w,d,h]=[686,875,1110], z=d/2-out, low=28, line=darker(body,.5)
  shellOf(s,[w,d,h],low+6,[500,830])
  // The joint of the strip below the lid.
  for (const u of [-1,1]) s.box([u*(w/2-1.4),h-128,-6],[1.2,2,d-150],soot,{bevel:.3})
  sheet(s,w,[low,172],[z,15],body)
  sheet(s,w,[175,h-4.6],[z,15],body,[0,540,200])
  s.box([0,173.5,z-9],[w-4,6,14],soot,{bevel:1})
  s.plate(rect(24,1.6,0,163),.8,line,{z:z+.2})
  glassDoor(s,540,z,{window:196})
  s.plate(rounded(9,22,4.4,0,266),.8,['#3a3d41','satin'],{z:z+15.4})
  display(s,1029,z,wash)
  seam(s,[231,984,163,190],z+.1,line)
  s.plate(rect(1.6,13,302,985),.8,line,{z:z+.2})
  s.solid([0,h/2,-10],[w,h,d-60]); s.block(0,0,w,d)
}
