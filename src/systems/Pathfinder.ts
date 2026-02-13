import type { GridPoint } from '../types'
import { GridMap } from './GridMap'

function key(point: GridPoint): string {
  return `${point.gx},${point.gy}`
}

export class Pathfinder {
  findPath(grid: GridMap, start: GridPoint, goal: GridPoint): GridPoint[] {
    if (!grid.inBounds(start) || !grid.inBounds(goal)) {
      return []
    }
    if (start.gx === goal.gx && start.gy === goal.gy) {
      return [start]
    }
    if (!grid.isWalkable(goal)) {
      return []
    }

    const queue: GridPoint[] = [start]
    const visited = new Set<string>([key(start)])
    const cameFrom = new Map<string, GridPoint>()

    while (queue.length > 0) {
      const current = queue.shift()
      if (!current) {
        break
      }
      if (current.gx === goal.gx && current.gy === goal.gy) {
        break
      }
      for (const neighbor of grid.getNeighbors4(current)) {
        const neighborKey = key(neighbor)
        if (visited.has(neighborKey)) {
          continue
        }
        visited.add(neighborKey)
        cameFrom.set(neighborKey, current)
        queue.push(neighbor)
      }
    }

    const goalKey = key(goal)
    if (!cameFrom.has(goalKey)) {
      return []
    }

    const path: GridPoint[] = [goal]
    let current = goal
    while (!(current.gx === start.gx && current.gy === start.gy)) {
      const previous = cameFrom.get(key(current))
      if (!previous) {
        return []
      }
      path.push(previous)
      current = previous
    }
    path.reverse()
    return path
  }
}
