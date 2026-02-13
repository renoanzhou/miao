import Phaser from 'phaser'
import type { FurnitureDefinition } from '../config/contentConfig'
import { DepthSystem } from '../systems/DepthSystem'
import type { GridPoint } from '../types'

function drawDiamond(
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  tileWidth: number,
  tileHeight: number
): void {
  graphics.beginPath()
  graphics.moveTo(x, y - tileHeight / 2)
  graphics.lineTo(x + tileWidth / 2, y)
  graphics.lineTo(x, y + tileHeight / 2)
  graphics.lineTo(x - tileWidth / 2, y)
  graphics.closePath()
}

export class Furniture {
  public readonly id: string
  public readonly kind: FurnitureDefinition['kind']
  public readonly occupyTiles: GridPoint[]
  public readonly interactionPoint?: GridPoint
  public readonly blocked: boolean
  public readonly view: Phaser.GameObjects.Container
  private readonly scene: Phaser.Scene
  private readonly toScreen: (point: GridPoint) => { x: number; y: number }
  private readonly tileWidth: number
  private readonly tileHeight: number

  constructor(
    scene: Phaser.Scene,
    definition: FurnitureDefinition,
    toScreen: (point: GridPoint) => { x: number; y: number },
    tileWidth: number,
    tileHeight: number
  ) {
    this.scene = scene
    this.toScreen = toScreen
    this.tileWidth = tileWidth
    this.tileHeight = tileHeight
    this.id = definition.id
    this.kind = definition.kind
    this.occupyTiles = definition.occupyTiles
    this.interactionPoint = definition.interactionPoint
    this.blocked = definition.blocked

    const anchorTile = this.resolveAnchorTile(definition.occupyTiles)
    const anchorScreen = this.toScreen(anchorTile)
    this.view = this.scene.add.container(anchorScreen.x, anchorScreen.y)
    this.buildVisual(anchorScreen)
    DepthSystem.applyByFootY(this.view, anchorScreen.y)
  }

  private resolveAnchorTile(tiles: GridPoint[]): GridPoint {
    return tiles.reduce((best, current) => {
      const bestScore = best.gx + best.gy
      const currentScore = current.gx + current.gy
      if (currentScore > bestScore) {
        return current
      }
      return best
    })
  }

  private buildVisual(anchorScreen: { x: number; y: number }): void {
    const footprint = this.scene.add.graphics()
    const footprintColor = this.kind === 'carpet' ? 0xc97f4c : 0x55606f
    footprint.fillStyle(footprintColor, this.kind === 'carpet' ? 0.42 : 0.3)
    footprint.lineStyle(1, 0x1f2933, 0.35)
    for (const tile of this.occupyTiles) {
      const tileScreen = this.toScreen(tile)
      const localX = tileScreen.x - anchorScreen.x
      const localY = tileScreen.y - anchorScreen.y
      drawDiamond(footprint, localX, localY, this.tileWidth, this.tileHeight)
      footprint.fillPath()
      footprint.strokePath()
    }
    this.view.add(footprint)

    if (this.kind === 'bed') {
      const base = this.scene.add.rectangle(-16, -20, 88, 22, 0x4d6696, 1)
      const mattress = this.scene.add.rectangle(-18, -32, 76, 16, 0x90b0e6, 1)
      const pillow = this.scene.add.rectangle(8, -32, 24, 10, 0xe9edf5, 1)
      this.view.add([base, mattress, pillow])
      return
    }

    if (this.kind === 'bowl') {
      const bowl = this.scene.add.ellipse(0, -8, 24, 10, 0x6dc2ff, 1)
      const food = this.scene.add.ellipse(0, -9, 14, 5, 0xffb84d, 1)
      this.view.add([bowl, food])
      return
    }

    if (this.kind === 'plant') {
      const pot = this.scene.add.rectangle(0, -8, 18, 12, 0x8a5a43, 1)
      const leaves = this.scene.add.circle(0, -22, 10, 0x6ea84d, 1)
      this.view.add([pot, leaves])
      return
    }
  }
}
