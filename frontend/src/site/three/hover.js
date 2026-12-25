import { raycastRuns } from '../../unit/picking.js'

// Ignore contact shadows and foliage. Include the actual ground slab
// so rays cannot reach a tunnel through its roof.
export function hoverTargets(floor) {
  const meshes = []
  floor.traverse(mesh=>{
    if (!mesh.isMesh || !mesh.material.depthWrite) return
    if (mesh.isInstancedMesh && !mesh.userData.storageAt) return
    if (mesh.userData.runs) mesh.raycast = raycastRuns
    meshes.push(mesh)
  })
  return meshes
}

export function facilityAt({object,face,point,instanceId}) {
  const {runs,areaAt,storageAt} = object.userData
  if (runs) return runs.findLast(run=>run.start<=face.a)?.facility
  if (storageAt) return storageAt(instanceId)
  return areaAt?.(point)
}

// Only the hovered vertex ranges change. Restore the exact original
// colours (including per-instance colours) when the pointer moves off.
export function tintFacility(facility) {
  const restore = facility.parts.map(({color,start,end})=>{
    const offset = start*3, original = color.array.slice(offset,end*3)
    function update() {
      color.addUpdateRange(offset,original.length)
      color.needsUpdate = true
    }
    for (let i=offset;i<end*3;i+=3) {
      color.array[i] = color.array[i]*.64+.65
      color.array[i+1] = color.array[i+1]*.64+.32
      color.array[i+2] = color.array[i+2]*.55+.04
    }
    update()
    return ()=>{
      color.array.set(original,offset)
      update()
    }
  })
  return ()=>restore.forEach(reset=>reset())
}
