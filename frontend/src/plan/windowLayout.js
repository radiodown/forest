import { ceilingHeightFor } from './ceilingLayout.js'

// Reference elevations from the structural sections relative to the
// common indoor finished floor (SL+120). A/B/C and PH E share a head.
// Section D is the short 84C side pair or the 152-P bathroom.
export function windowProfile(o,plan) {
  if (!o.exterior) return [0,Math.min(o.height,ceilingHeightFor(plan))]
  const ph=plan?.spec?.terraces
  const floor=120
  if (o.height===600) return [1320-floor,1320-floor+o.height]
  if (ph && o.height===1250) return [1210-floor,1210-floor+o.height]
  const head=(ph?2780:2480)-floor
  return [head-o.height,head]
}

// Offsets from the unreflected start jamb in mm. Centre lines between
// the paired sash strokes in the architectural plans, rounded to 100 mm.
// KPS88 is a separate two-leaf illustration (option catalogue p. 64).
export function sashDividers(o,upgraded=false) {
  const width=o.end-o.start
  if (o.kind==='grille') return []
  if (o.kind==='glass' && !upgraded) {
    switch (width) {
      case 500: case 700: return []                 // PW 5x12.5 / PW 7x24
      case 2200: return [1300]                     // 63 living room
      case 3000: case 3200: case 3300: case 3600:
        return [900,width-900]
    }
  }
  return [width/2]
}
