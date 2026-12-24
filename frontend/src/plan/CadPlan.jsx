import { memo } from 'react'
import { useResource } from '../useResource.js'

const drawings = import.meta.glob('./cad/*.json', {import:'default', eager:true, query:'?url&no-inline'})

// Only mounted while the user is explicitly viewing the source drawing.
export const CadPlan = memo(function CadPlan({ plan, wall }) {
  const { key, spec, expanded } = plan
  const { data, error, retry } = useResource(drawings['./cad/'+key+'.json'])
  const outline = spec?.outline ?? 'M3550 -125H8355V5270H10675V10885H8760V15500H-290V6490H1620V6365H565V5255H1620V1495H3550Z'
  const cad = expanded ? data?.expanded : data?.basic
  return <g data-plan-layer="original">
    <clipPath id="home-outline"><path d={outline} /></clipPath>
    <path d={outline} fill="#fff" stroke="#899aa5" strokeWidth="36" />
    {error && <text x="500" y="900" fontSize="320" onClick={retry}>도면 로드 실패 · 다시 시도</text>}
    {cad && <g clipPath="url(#home-outline)" fill="none" strokeLinejoin="round">
      <path d={cad.detail} stroke="#848b91" strokeWidth="16" />
      <path d={cad.line} stroke="#18242b" strokeWidth="16" />
      <path d={cad.fill} fill="#445763" />
      <path d={expanded ? wall?.path ?? cad.wall : cad.wall} stroke="#263540" strokeWidth="105" />
    </g>}
  </g>
})
