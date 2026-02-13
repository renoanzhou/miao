import type { GridPoint } from '../types'

export class GridMap {
  public readonly width: number
  public readonly height: number
  private readonly blocked: boolean[][]

  constructor(width: number, height: number) {
    this.width = width
    this.height = height
    this.blocked = Array.from({ length: height }, () => Array.from({ length: width }, () => false))
  }

  inBounds(point: GridPoint): boolean {
    return point.gx >= 0 && point.gx < this.width && point.gy >= 0 && point.gy < this.height
  }

  isWalkable(point: GridPoint): boolean {
    if (!this.inBounds(point)) {
      return false
    }
    return !this.blocked[point.gy][point.gx]
  }

  setBlocked(point: GridPoint, value: boolean): void {
    if (!this.inBounds(point)) {
      return
    }
    this.blocked[point.gy][point.gx] = value
  }

  markBlocked(tiles: GridPoint[]): void {
    tiles.forEach((tile) => this.setBlocked(tile, true))
  }

  getNeighbors4(point: GridPoint): GridPoint[] {
    const candidates: GridPoint[] = [
      { gx: point.gx + 1, gy: point.gy },
      { gx: point.gx - 1, gy: point.gy },
      { gx: point.gx, gy: point.gy + 1 },
      { gx: point.gx, gy: point.gy - 1 }
    ]
    return candidates.filter((tile) => this.isWalkable(tile))
  }

  getRandomWalkable(exclude?: GridPoint): GridPoint | null {
    const walkable: GridPoint[] = []
    for (let gy = 0; gy < this.height; gy += 1) {
      for (let gx = 0; gx < this.width; gx += 1) {
        const tile = { gx, gy }
        if (!this.isWalkable(tile)) {
          continue
        }
        if (exclude && exclude.gx === gx && exclude.gy === gy) {
          continue
        }
        walkable.push(tile)
      }
    }
    if (walkable.length === 0) {
      return null
    }
    const index = Math.floor(Math.random() * walkable.length)
    return walkable[index]
  }
}
