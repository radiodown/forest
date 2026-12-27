const cm=mm=>Number((mm/10).toFixed(1)).toLocaleString('ko-KR')
export const won=price=>price==null ? '가격 미확인' : price.toLocaleString('ko-KR')+'원'
export const lookOf=({looks},look)=>looks[look] ?? Object.values(looks)[0]

export const lampText=({reach,foot})=>`받침 지름 ${cm(foot)} cm`+(reach ? ` · 다 펼치면 ${cm(reach)} cm` : '')
// The list is mostly IKEA. The others are named.
export const makerOf=({maker,name})=>maker==='IKEA' ? name : maker+' '+name

// Width x depth x height, as the makers write it.
export function sizeText({size:[w,d,h],round,lamp,flat}) {
  if (lamp) return `높이 ${cm(h)} · 폭 ${cm(w)} cm`
  if (flat) return round ? `⌀${cm(w)} · 두께 ${cm(h)} cm` : `${cm(w)}×${cm(d)} · 두께 ${cm(h)} cm`
  return round ? `⌀${cm(w)} × 높이 ${cm(h)} cm` : `${cm(w)}×${cm(d)}×${cm(h)} cm`
}
