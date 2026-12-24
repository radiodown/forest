import { useMemo } from 'react'
import { useResource } from '../useResource.js'
import { getPlan } from './catalog.js'
import { wallBlocks } from './wallBlocks.js'

const walls = import.meta.glob('./walls/*.json', {import:'default', eager:true, query:'?url&no-inline'})

// Both views use the same floor band and unreflected drawing coordinates.
export function usePlan(home, expanded, active = true, selection) {
  const address = home.buildingId+'동 '+home.number+'호'
  const wallData = useResource(active ? walls['./walls/'+home.typeId.split('-')[0]+'.json'] : null)
  const wall = useMemo(() => {
    const data = wallData.data
    const band = data?.stacks[home.buildingId+'-'+home.line]?.findLast(([first])=>first<=home.floor)
    const note = home.buildingId === '203' && home.floor >= 23 && home.floor <= 28
      ? '23~28층 건축도가 없어 22층 벽선을 사용했습니다. 세대 배치는 구조도 27쪽과 대조했습니다.'
      : home.buildingId === '221' && home.floor === 24
        ? '24층은 구조도 78쪽의 3~24층 배치를 확인하고 건축도 3~23층 벽선을 사용했습니다.' : ''
    if (!band) return null
    const paths = band[2].map(i=>data.paths[i])
    return {note, page:band[1], path:paths.join(''), blocks:wallBlocks(paths)}
  }, [wallData.data, home.buildingId, home.line, home.floor])
  const plan = useMemo(() => getPlan(home.typeId, expanded, home.mirrored, wall?.blocks, selection),
    [home.typeId, expanded, home.mirrored, wall, selection])
  return {address, wallData, wall, plan}
}
