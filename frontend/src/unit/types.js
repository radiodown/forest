// Keep routing separate from the lazy WebGL bundle.
export const modelTypes=['84A','84B','63','74','84C','99','113','152-P','171-P','192-P','197-P']
// 84A and 84B have bespoke camera positions.
export const usesPlanProfile=key=>key!=='84A' && key!=='84B'
export const hasModel=type=>modelTypes.includes(type)
// The place by the living-room window. The site view leads straight there.
export const windowSeat='창밖 보기'
export const hasFurniture=hasModel
