from pathlib import Path
u=Path('frontend/src/unit')
def edit(name,*pairs):
 p=u/name;s=p.read_text(encoding='utf8')
 for a,b in pairs:
  assert a in s,a
  s=s.replace(a,b)
 p.write_text(s,encoding='utf8',newline='\n')
edit('types.js',('// Keep routing separate from the lazy WebGL bundle. New unit types show\n// architecture and fixed plumbing unless a furniture editor is requested.','// Keep routing separate from the lazy WebGL bundle.'))
edit('materials.js',('function occupancy(dims) {','function occupancy(dims,spacing) {'),('(p+offset[i])/cell','(p+offset[i])/spacing[i]'),('  const dims=shell?[Math.ceil((plan.width+900)/cell),64,Math.ceil((plan.height+900)/cell)]:tower?[232,64,328]:[304,64,224]','''  // Cap the longest texture axis for wide penthouses on mobile GPUs.
  const spacing=shell ? [Math.max(cell,Math.ceil((plan.width+900)/512)),cell,cell] : [cell,cell,cell]
  const dims=shell ? [Math.ceil((plan.width+900)/spacing[0]),64,Math.ceil((plan.height+900)/cell)]
    : tower?[232,64,328]:[304,64,224]'''),('occupancy(dims), grain','occupancy(dims,spacing), grain'),('new Vector3(...dims).multiplyScalar(cell/1000)','new Vector3(...dims.map((n,i)=>n*spacing[i]/1000))'))

