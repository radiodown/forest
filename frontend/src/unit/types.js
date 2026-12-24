// Keep routing separate from the lazy WebGL bundle.
export const modelTypes=['84A','84B','63','74','84C','99','113','152-P','171-P','192-P','197-P']
// 84A and 84B have bespoke camera positions and window heights.
export const usesPlanProfile=key=>key!=='84A' && key!=='84B'
export const hasModel=type=>modelTypes.includes(type)
export const hasFurniture=hasModel
export const hasShowroom=key=>key==='84A'
