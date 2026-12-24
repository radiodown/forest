// Midpoint offset of the printed end ticks from the CAD extraction origin
// in mm. Only translate the drawing, never rescale the axes.
const buildingDatum = {
  '63':[34,0], '74':[15,1], '84A':[-31,1], '84B':[0,0], '84C':[54,1],
  '99':[0,3], '113':[0,0], '152':[32,-1], '171':[4,-1], '192':[36,0], '197':[10,0],
}
const basicDatum = {
  '63':[3,1], '74':[-4,2], '84A':[-3,1], '84C':[1,2],
  '99':[-1,0], '113':[-1,1], '152':[-5,1], '192':[-3,-7],
}

export function drawingDatum(key, expanded) {
  return expanded ? buildingDatum[key] : basicDatum[key] ?? buildingDatum[key]
}
