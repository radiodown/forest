import express from 'express'
import { placements } from './placements.js'
import complex from './complex.json' with { type: 'json' }

export const app = express()
const base = '/api/complexes/:complexId'
const { id, name, unitTypes } = complex
const buildings = complex.buildings.map(({ householdsByType, ...building }) => ({
  ...building,
  placements: placements.filter(row => row.buildingId === building.id),
  households: Object.values(householdsByType).reduce((sum, count) => sum + count, 0),
  typeIds: unitTypes.filter(type => householdsByType[type.id]).map(type => type.id),
}))

app.param('complexId', (req, res, next, id) => {
  if (id !== complex.id) return res.status(404).json({ message: '단지를 찾을 수 없습니다.' })
  next()
})

app.get(base, (req, res) => {
  res.json({ id, name, buildings, unitTypes: unitTypes.map(({ id, name }) => ({ id, name })) })
})

app.get(base + '/unit-types/:typeId', (req, res) => {
  const type = unitTypes.find(item => item.id === req.params.typeId)
  if (!type) return res.status(404).json({ message: '세대 타입을 찾을 수 없습니다.' })
  const households = complex.buildings.reduce((sum, building) =>
    sum + (building.householdsByType[type.id] ?? 0), 0)
  res.json({ ...type, households, placements: placements.filter(row => row.typeId === type.id) })
})
