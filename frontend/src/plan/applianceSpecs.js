// Product codes follow the apartment schedules. The cooking surfaces use
// the corresponding LG BI family dimensions (2025 Built-in, pp. 18–19).
export const cooktops={
  hybrid:{model:'BEY3GSBIE',label:'인덕션 2구·하이라이트 1구',width:575,depth:515,
    detail:'왼쪽 뒤 원형 하이라이트 · 앞쪽 개별 화력 조절'},
  black:{model:'BEI3ASB4BIE',label:'블랙 인덕션 3구',width:575,depth:515,
    detail:'검은 세라믹 글라스 · 4면 베벨 · 중앙 터치 조작부'},
  white:{model:'BEI3ANHLBIE',label:'화이트 인덕션 3구',width:580,depth:520,
    detail:'흰색 세라믹 글라스 · 미스트 에센스 화이트 조작부'},
}
export const dishwashers={
  die5:{model:'DIE5PT',dry:'응축건조 · 자동 문열림 건조'},
  die6:{model:'DIE6PT',dry:'응축건조 · 열풍건조 · 자동 문열림 건조'},
}
export const ovenModel='NQ36A6555CK'
export const bathFan={model:'FHD3-C150P',width:477,depth:314}

// The opener is mounted inside the entry, towards the hinge.
export function entryDrive(o) {
  const start=o.hingeEnd?o.end-714:o.start+140
  const edge={...o,side:-o.side,start,end:start+574}
  const u=o.hingeEnd?edge.end-380:start
  return {edge,motor:{...edge,start:u,end:u+380}}
}

// Relative to a cook standing in front, +u is right and +v is near.
// Mirroring the apartment must not interchange the burners or controls.
export function kitchenEquipment(plan,run,x,z) {
  const {vertical,side}=run
  const right=side*(vertical?-1:1)*(plan.mirrored?-1:1)
  const {cooktop,kitchen,hood}=plan.selection
  const independent=hood || (kitchen && !plan.spec?.terraces)
  return {x,z,vertical,side,right,face:run.face,
    hob:cooktops[cooktop],
    hood:independent?{width:hood?740:600,depth:hood?490:420}:null}
}
