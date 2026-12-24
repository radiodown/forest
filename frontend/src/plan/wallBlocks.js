// Reconstruct solid wall runs from parallel faces. A single CAD stroke, axis
// line, hatch or short return can never appear as a wall in the schematic.
export function wallBlocks(paths) {
  const axes = [[], []]
  for (const path of paths) {
    const [x, y, r, b] = path.match(/-?\d+/g).map(Number)
    if (y === b && Math.abs(r-x) >= 300) axes[0].push([y, Math.min(x,r), Math.max(x,r)])
    if (x === r && Math.abs(b-y) >= 300) axes[1].push([x, Math.min(y,b), Math.max(y,b)])
  }
  const blocks = []
  axes.forEach((runs, vertical) => {
    runs.sort(([a],[b]) => a-b)
    runs.forEach(([face, from, to], i) => {
      for (let j = i+1; j < runs.length; j++) {
        const [opposite, start, end] = runs[j]
        const depth = opposite-face
        if (depth > 265) break
        if (depth < 145) continue
        const low = Math.max(from,start)
        const length = Math.min(to,end)-low
        if (length < 300) continue
        blocks.push(vertical ? [face,low,depth,length] : [low,face,length,depth])
      }
    })
  })
  return blocks
}
