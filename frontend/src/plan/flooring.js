// Width across the grain, length along the front window, in millimetres.
// The standard plank is an estimate. The wide module is on catalogue p. 41.
export const boardSize={oak:[95,900],wideOak:[161,1215]}
export const boardDimensions=kind=>boardSize[kind].map(n=>n.toLocaleString('ko-KR')).join(' × ')+' mm'
export const wideBoards={misty:'미스티 그레이',kencha:'켄챠 그레이'}
export const floorTiles={entryTile:[600,600],bathTile:[300,300],balconyTile:[200,200]}

export function floorTile(room) {
  if (room.startsWith('욕실')) return 'bathTile'
  if (/발코니|다용도실|실외기실/.test(room)) return 'balconyTile'
  if (room.endsWith('현관')) return 'entryTile'
}
