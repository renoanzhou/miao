import Phaser from 'phaser'
import { DepthSystem } from '../systems/DepthSystem'
import type { CatState, CatStats, GridPoint, PersonalityId } from '../types'

function clampStat(value: number): number {
  return Phaser.Math.Clamp(value, 0, 100)
}

export class Cat {
  public readonly view: Phaser.GameObjects.Container
  public readonly stats: CatStats

  public state: CatState = 'idle'
  public personality: PersonalityId
  public eatElapsedSec = 0
  public sleepElapsedSec = 0
  public idleElapsedSec = 0

  private readonly body: Phaser.GameObjects.Ellipse
  private readonly stateLight: Phaser.GameObjects.Rectangle
  private readonly happyText: Phaser.GameObjects.Text
  private path: GridPoint[] = []
  private destination: GridPoint | null = null
  private clickCooldownUntilMs = 0
  private happyUntilMs = 0
  private clickHandler: (() => void) | null = null
  private gridPos: GridPoint
  private readonly toScreen: (point: GridPoint) => { x: number; y: number }
  private readonly moveSpeedPxPerSec: number

  constructor(
    scene: Phaser.Scene,
    startPos: GridPoint,
    personality: PersonalityId,
    initialStats: CatStats,
    toScreen: (point: GridPoint) => { x: number; y: number },
    moveSpeedPxPerSec: number
  ) {
    this.toScreen = toScreen
    this.moveSpeedPxPerSec = moveSpeedPxPerSec
    this.personality = personality
    this.gridPos = { gx: startPos.gx, gy: startPos.gy }
    this.stats = {
      energy: clampStat(initialStats.energy),
      hunger: clampStat(initialStats.hunger),
      mood: clampStat(initialStats.mood)
    }

    const screenPos = this.toScreen(this.gridPos)
    this.view = scene.add.container(screenPos.x, screenPos.y)

    const shadow = scene.add.ellipse(0, -4, 28, 10, 0x000000, 0.2)
    this.body = scene.add.ellipse(0, -20, 28, 22, 0xf5ba63, 1)
    const head = scene.add.circle(0, -35, 10, 0xf5ba63, 1)
    const earLeft = scene.add.triangle(-6, -44, 0, 8, 4, 0, 8, 8, 0xe89e44, 1)
    const earRight = scene.add.triangle(6, -44, 0, 8, 4, 0, 8, 8, 0xe89e44, 1)
    const eyeLeft = scene.add.circle(-4, -35, 1.4, 0x2e2e2e, 1)
    const eyeRight = scene.add.circle(4, -35, 1.4, 0x2e2e2e, 1)
    this.stateLight = scene.add.rectangle(0, -56, 18, 4, 0x8ce99a, 1)
    this.happyText = scene.add.text(0, -72, '❤', {
      fontFamily: 'monospace',
      fontSize: '18px',
      color: '#ff7ba7'
    })
    this.happyText.setOrigin(0.5).setVisible(false)

    this.view.add([
      shadow,
      this.body,
      head,
      earLeft,
      earRight,
      eyeLeft,
      eyeRight,
      this.stateLight,
      this.happyText
    ])

    this.view.setSize(48, 72)
    this.view.setInteractive(new Phaser.Geom.Circle(0, -26, 24), Phaser.Geom.Circle.Contains)
    this.view.on('pointerdown', () => {
      if (this.clickHandler) {
        this.clickHandler()
      }
    })

    this.refreshStateVisual()
    DepthSystem.applyByFootY(this.view, this.view.y)
  }

  setClickHandler(handler: () => void): void {
    this.clickHandler = handler
  }

  getGridPosition(): GridPoint {
    return { gx: this.gridPos.gx, gy: this.gridPos.gy }
  }

  setGridPosition(point: GridPoint): void {
    this.gridPos = { gx: point.gx, gy: point.gy }
    const screenPos = this.toScreen(this.gridPos)
    this.view.setPosition(screenPos.x, screenPos.y)
    DepthSystem.applyByFootY(this.view, this.view.y)
  }

  isAt(point: GridPoint): boolean {
    return this.gridPos.gx === point.gx && this.gridPos.gy === point.gy
  }

  isMoving(): boolean {
    return this.path.length > 0
  }

  getDestination(): GridPoint | null {
    if (this.path.length === 0) {
      return this.destination
    }
    return this.path[this.path.length - 1]
  }

  setPath(path: GridPoint[]): void {
    this.path = path.map((tile) => ({ gx: tile.gx, gy: tile.gy }))
    this.destination = this.path.length > 0 ? this.path[this.path.length - 1] : null
  }

  clearPath(): void {
    this.path = []
    this.destination = null
  }

  update(deltaSec: number, nowMs: number): boolean {
    let reachedNewTile = false
    if (this.path.length > 0) {
      const nextTile = this.path[0]
      const target = this.toScreen(nextTile)
      const dx = target.x - this.view.x
      const dy = target.y - this.view.y
      const distance = Math.hypot(dx, dy)
      const maxStep = this.moveSpeedPxPerSec * deltaSec

      if (distance <= maxStep) {
        this.view.setPosition(target.x, target.y)
        this.gridPos = { gx: nextTile.gx, gy: nextTile.gy }
        this.path.shift()
        if (this.path.length === 0) {
          this.destination = null
        }
        reachedNewTile = true
      } else {
        const ratio = maxStep / distance
        this.view.setPosition(this.view.x + dx * ratio, this.view.y + dy * ratio)
      }
      DepthSystem.applyByFootY(this.view, this.view.y)
    }

    if (this.happyText.visible && nowMs >= this.happyUntilMs) {
      this.happyText.setVisible(false)
    }
    return reachedNewTile
  }

  setState(nextState: CatState): void {
    if (this.state === nextState) {
      return
    }
    this.state = nextState
    if (nextState !== 'eat') {
      this.eatElapsedSec = 0
    }
    if (nextState !== 'sleep') {
      this.sleepElapsedSec = 0
    }
    if (nextState !== 'idle') {
      this.idleElapsedSec = 0
    }
    this.refreshStateVisual()
  }

  tickIdle(deltaSec: number): void {
    this.idleElapsedSec += deltaSec
  }

  applyDrift(energyDelta: number, hungerDelta: number): void {
    this.stats.energy = clampStat(this.stats.energy + energyDelta)
    this.stats.hunger = clampStat(this.stats.hunger + hungerDelta)
  }

  tickEat(deltaSec: number, hungerDropPerSecond: number): void {
    this.eatElapsedSec += deltaSec
    this.stats.hunger = clampStat(this.stats.hunger - hungerDropPerSecond * deltaSec)
  }

  tickSleep(deltaSec: number, energyGainPerSecond: number): void {
    this.sleepElapsedSec += deltaSec
    this.stats.energy = clampStat(this.stats.energy + energyGainPerSecond * deltaSec)
  }

  tryClickMood(nowMs: number, moodBoost: number, cooldownSec: number): boolean {
    if (nowMs < this.clickCooldownUntilMs) {
      return false
    }
    this.clickCooldownUntilMs = nowMs + cooldownSec * 1000
    this.stats.mood = clampStat(this.stats.mood + moodBoost)
    this.happyUntilMs = nowMs + 950
    this.happyText.setVisible(true)
    return true
  }

  private refreshStateVisual(): void {
    if (this.state === 'sleep') {
      this.body.setFillStyle(0x7a91c2, 1)
      this.stateLight.setFillStyle(0x9bb0ff, 1)
      return
    }
    if (this.state === 'eat') {
      this.body.setFillStyle(0xf5ba63, 1)
      this.stateLight.setFillStyle(0xf3d97b, 1)
      return
    }
    if (this.state === 'wander') {
      this.body.setFillStyle(0xf2c17e, 1)
      this.stateLight.setFillStyle(0x83d8a2, 1)
      return
    }
    this.body.setFillStyle(0xf5ba63, 1)
    this.stateLight.setFillStyle(0x6dd68a, 1)
  }
}
