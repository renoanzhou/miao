import type { GridPoint } from '../types'

type IsoConfig = {
  tileWidth: number
  tileHeight: number
  originX: number
  originY: number
}

export function isoToScreen(point: GridPoint, config: IsoConfig): { x: number; y: number } {
  return {
    x: config.originX + (point.gx - point.gy) * (config.tileWidth / 2),
    y: config.originY + (point.gx + point.gy) * (config.tileHeight / 2)
  }
}
