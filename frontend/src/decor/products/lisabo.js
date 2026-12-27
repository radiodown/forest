// 1400 x 780 x 740 mm. The bevel of the top and the splay of the legs are
// estimated from the product photographs.
export function lisabo(s,{top,leg}) {
  s.slab(1400,780,46,[[740,2.5],[738.6,.8],[736,0],[729,0],[727.5,.6],[712,30],[711,33]],top)
  for (const x of [-1,1]) for (const z of [-1,1])
    s.rod([x*683,0,z*373],[x*628,714,z*318],16,leg,{end:27,segments:20,round:3,wood:.112*(9+2*x+z)})
  s.solid([0,725,0],[1390,50,770])
  for (const x of [-1,1]) for (const z of [-1,1]) s.block(x*665,z*355,60,60)
  s.block(0,0,1390,770)
}
