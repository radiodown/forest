export function insideRing(points,x,z) {
  let hit=false
  for (let i=0,j=points.length-1;i<points.length;j=i++) {
    const [a,b]=points[i], [c,d]=points[j]
    if ((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a) hit=!hit
  }
  return hit
}

export function roomAt(plan,x,z) {
  return plan.rooms.find(room=>room.rings.some(ring=>insideRing(ring,x,z)))?.room
}
