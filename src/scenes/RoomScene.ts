import Phaser from 'phaser'
import {
  cloneFurnitureLayout,
  contentConfig,
  type FurnitureDefinition,
  type FurnitureKind
} from '../config/contentConfig'
import { Cat } from '../entities/Cat'
import { Furniture } from '../entities/Furniture'
import { DepthSystem } from '../systems/DepthSystem'
import { GridMap } from '../systems/GridMap'
import { Pathfinder } from '../systems/Pathfinder'
import { Persistence, type SaveV1 } from '../systems/Persistence'
import { SimulationClock } from '../systems/SimulationClock'
import { TimeSystem } from '../systems/TimeSystem'
import type { CatState, GridPoint, PersonalityId, TimePhase } from '../types'
import { DebugPanel } from '../ui/DebugPanel'
import { isoToScreen } from '../utils/iso'

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function samePoint(a: GridPoint, b: GridPoint): boolean {
  return a.gx === b.gx && a.gy === b.gy
}

function drawDiamond(
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  tileWidth: number,
  tileHeight: number,
  fillColor: number
): void {
  graphics.fillStyle(fillColor, 1)
  graphics.lineStyle(1, 0x1f2734, 0.65)
  graphics.beginPath()
  graphics.moveTo(x, y - tileHeight / 2)
  graphics.lineTo(x + tileWidth / 2, y)
  graphics.lineTo(x, y + tileHeight / 2)
  graphics.lineTo(x - tileWidth / 2, y)
  graphics.closePath()
  graphics.fillPath()
  graphics.strokePath()
}

export class RoomScene extends Phaser.Scene {
  private readonly timeSystem = new TimeSystem()
  private readonly persistence = new Persistence(contentConfig.persistence.saveKey)
  private readonly clock = new SimulationClock(
    contentConfig.simulation.fixedTickSec,
    contentConfig.simulation.maxCatchUpTicksPerFrame
  )
  private readonly pathfinder = new Pathfinder()

  private gridMap!: GridMap
  private cat!: Cat
  private overlay!: Phaser.GameObjects.Rectangle
  private debugPanel!: DebugPanel
  private uiCamera!: Phaser.Cameras.Scene2D.Camera

  private layout: FurnitureDefinition[] = []
  private bedInteraction: GridPoint | null = null
  private bowlInteraction: GridPoint | null = null

  private currentPhase: TimePhase = 'day'
  private nextWanderDelaySec = 0
  private lastOfflineDtMin = 0
  private isBackgrounded = false
  private lastTimestampMs = Date.now()

  private dirty = false
  private lastPersistAtMs = 0

  private readonly visibilityHandler = (): void => {
    if (document.hidden) {
      this.handleBackgroundEnter()
    } else {
      this.handleBackgroundExit()
    }
  }

  private readonly pageHideHandler = (): void => {
    this.handleBackgroundEnter()
  }

  private readonly pageShowHandler = (): void => {
    this.handleBackgroundExit()
  }

  constructor() {
    super('RoomScene')
  }

  create(): void {
    this.loadSaveAndInitializeLayout()
    this.gridMap = new GridMap(contentConfig.map.width, contentConfig.map.height)
    this.setupBlockedTiles()

    this.renderFloor()
    this.renderFurniture()
    this.createCatFromSave()
    this.fitMainCameraToMap()
    this.createTimeOverlay()

    this.debugPanel = new DebugPanel(this, contentConfig.debug.enabled)
    this.setupUiCamera()
    const toggleKey = this.input.keyboard?.addKey(contentConfig.debug.toggleKey)
    toggleKey?.on('down', () => this.debugPanel.toggle())

    this.currentPhase = this.timeSystem.initialize(new Date())
    this.applyOverlayByPhase(this.currentPhase)

    window.addEventListener('visibilitychange', this.visibilityHandler)
    window.addEventListener('pagehide', this.pageHideHandler)
    window.addEventListener('pageshow', this.pageShowHandler)

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanup())
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.cleanup())

    this.markDirty()
  }

  update(_time: number, deltaMs: number): void {
    if (!this.cat) {
      return
    }

    const nowMs = Date.now()
    if (!this.isBackgrounded) {
      this.cat.update(deltaMs / 1000, nowMs)
      this.clock.step(deltaMs, () => this.simulateTick())
      this.refreshTimePhase()
    }

    this.flushSaveIfNeeded(nowMs)
    this.updateDebug(nowMs)
  }

  private loadSaveAndInitializeLayout(): void {
    const defaultLayout = cloneFurnitureLayout(contentConfig.world.furniture)
    const save = this.persistence.loadOrMigrate(defaultLayout)
    this.layout = cloneFurnitureLayout(save?.world.layout ?? defaultLayout)
    this.lastTimestampMs = save?.runtime.lastTimestamp ?? Date.now()
    this.cachedSave = save
  }

  private cachedSave: SaveV1 | null = null

  private setupBlockedTiles(): void {
    for (const item of this.layout) {
      if (!item.blocked) {
        continue
      }
      this.gridMap.markBlocked(item.occupyTiles)
    }
  }

  private renderFloor(): void {
    const floor = this.add.graphics()
    for (let gy = 0; gy < contentConfig.map.height; gy += 1) {
      for (let gx = 0; gx < contentConfig.map.width; gx += 1) {
        const point = isoToScreen({ gx, gy }, contentConfig.map)
        const checker = (gx + gy) % 2 === 0
        drawDiamond(
          floor,
          point.x,
          point.y,
          contentConfig.map.tileWidth,
          contentConfig.map.tileHeight,
          checker ? 0x2f3642 : 0x2a313d
        )
      }
    }
    floor.setDepth(-1000)
  }

  private renderFurniture(): void {
    this.bedInteraction = null
    this.bowlInteraction = null

    for (const item of this.layout) {
      const furniture = new Furniture(
        this,
        item,
        (point) => isoToScreen(point, contentConfig.map),
        contentConfig.map.tileWidth,
        contentConfig.map.tileHeight
      )
      if (item.kind === 'bed' && item.interactionPoint) {
        this.bedInteraction = { ...item.interactionPoint }
      }
      if (item.kind === 'bowl' && item.interactionPoint) {
        this.bowlInteraction = { ...item.interactionPoint }
      }
      DepthSystem.applyByFootY(furniture.view, furniture.view.y)
    }
  }

  private createTimeOverlay(): void {
    this.overlay = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, 0x091321, 0)
      .setOrigin(0, 0)
      .setDepth(10_000)
  }

  private fitMainCameraToMap(): void {
    const camera = this.cameras.main
    const tileWidthHalf = contentConfig.map.tileWidth / 2
    const tileHeightHalf = contentConfig.map.tileHeight / 2

    let minX = Number.POSITIVE_INFINITY
    let maxX = Number.NEGATIVE_INFINITY
    let minY = Number.POSITIVE_INFINITY
    let maxY = Number.NEGATIVE_INFINITY

    for (let gy = 0; gy < contentConfig.map.height; gy += 1) {
      for (let gx = 0; gx < contentConfig.map.width; gx += 1) {
        const point = isoToScreen({ gx, gy }, contentConfig.map)
        minX = Math.min(minX, point.x - tileWidthHalf)
        maxX = Math.max(maxX, point.x + tileWidthHalf)
        minY = Math.min(minY, point.y - tileHeightHalf)
        maxY = Math.max(maxY, point.y + tileHeightHalf)
      }
    }

    const mapWidth = maxX - minX
    const mapHeight = maxY - minY
    const viewportWidth = this.scale.width
    const viewportHeight = this.scale.height
    const safePadding = 16
    const zoom = Math.min(
      (viewportWidth - safePadding * 2) / mapWidth,
      (viewportHeight - safePadding * 2) / mapHeight,
      1
    )
    camera.setZoom(zoom)
    camera.centerOn((minX + maxX) / 2, (minY + maxY) / 2)
  }

  private setupUiCamera(): void {
    this.uiCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height)
    const uiObjects = [this.overlay, ...this.debugPanel.getGameObjects()]
    const worldObjects = this.children.list.filter((item) => !uiObjects.includes(item))
    this.uiCamera.ignore(worldObjects)
    this.cameras.main.ignore(uiObjects)
  }

  private createCatFromSave(): void {
    const save = this.cachedSave
    const personality = save?.cat.personality ?? this.pickRandomPersonality()
    const startPos = this.resolveStartPos(save?.cat.pos ?? contentConfig.cat.initialPos)
    const startStats = save?.cat.stats ?? contentConfig.cat.initialStats

    this.cat = new Cat(
      this,
      startPos,
      personality,
      startStats,
      (point) => isoToScreen(point, contentConfig.map),
      contentConfig.cat.moveSpeedPxPerSec
    )
    this.cat.setState(save?.cat.state ?? 'idle')
    this.nextWanderDelaySec = this.rollWanderInterval(personality)

    this.cat.setClickHandler(() => {
      const accepted = this.cat.tryClickMood(
        Date.now(),
        contentConfig.cat.clickMoodBoost,
        contentConfig.cat.clickCooldownSec
      )
      if (accepted) {
        this.markDirty()
      }
    })
  }

  private resolveStartPos(candidate: GridPoint): GridPoint {
    if (this.gridMap.isWalkable(candidate)) {
      return candidate
    }
    return this.gridMap.getRandomWalkable() ?? { ...contentConfig.cat.initialPos }
  }

  private pickRandomPersonality(): PersonalityId {
    const keys: PersonalityId[] = ['calm', 'curious', 'greedy']
    return keys[Math.floor(Math.random() * keys.length)]
  }

  private rollWanderInterval(personality: PersonalityId): number {
    const range = contentConfig.personalities[personality].wanderIntervalRangeSec
    return Phaser.Math.Between(range[0], range[1])
  }

  private simulateTick(): void {
    const tickSec = contentConfig.simulation.fixedTickSec
    const driftEnergy = -(contentConfig.cat.driftPerMinute.energy / 60) * tickSec
    const driftHunger = (contentConfig.cat.driftPerMinute.hunger / 60) * tickSec
    this.cat.applyDrift(driftEnergy, driftHunger)

    if (this.cat.state === 'eat' && this.isAtFurnitureInteraction('bowl')) {
      this.cat.tickEat(tickSec, contentConfig.cat.eatPerSecond)
    }
    if (this.cat.state === 'sleep' && this.isAtFurnitureInteraction('bed')) {
      this.cat.tickSleep(tickSec, contentConfig.cat.sleepPerSecond)
    }

    if (this.cat.state === 'wander' && !this.cat.isMoving()) {
      this.setCatState('idle')
    }

    this.evaluateFSM()
    this.markDirty()
  }

  private evaluateFSM(): void {
    const personalityCfg = contentConfig.personalities[this.cat.personality]
    const tickSec = contentConfig.simulation.fixedTickSec
    const isNight = this.currentPhase === 'night'

    if (this.cat.state === 'sleep') {
      const shouldWake =
        this.cat.stats.energy >= contentConfig.cat.sleepExitThreshold ||
        this.cat.sleepElapsedSec >= contentConfig.cat.sleepMaxDurationSec
      if (!shouldWake) {
        this.ensureTargetInteraction('bed', 'sleep')
        return
      }
      this.setCatState('idle')
    }

    if (this.cat.state === 'eat') {
      const shouldStopEat =
        this.cat.stats.hunger <= personalityCfg.hungerExit ||
        this.cat.eatElapsedSec >= contentConfig.cat.eatMaxDurationSec
      if (!shouldStopEat) {
        this.ensureTargetInteraction('bowl', 'eat')
        return
      }
      this.setCatState('idle')
    }

    const mustSleep =
      this.cat.stats.energy < contentConfig.cat.sleepEmergencyThreshold ||
      (isNight && this.cat.stats.energy < contentConfig.cat.sleepNightThreshold)
    if (mustSleep) {
      this.ensureTargetInteraction('bed', 'sleep')
      return
    }

    const mustEat = this.cat.stats.hunger >= personalityCfg.hungerEnter
    if (mustEat) {
      this.ensureTargetInteraction('bowl', 'eat')
      return
    }

    if (this.cat.isMoving()) {
      return
    }

    this.setCatState('idle')
    this.cat.tickIdle(tickSec)
    const randomActionChance = (personalityCfg.extraActionChance / 100 / 10) * tickSec
    const randomAction = Math.random() < randomActionChance
    if (this.cat.idleElapsedSec >= this.nextWanderDelaySec || randomAction) {
      this.startWander()
    }
  }

  private ensureTargetInteraction(kind: FurnitureKind, state: Extract<CatState, 'eat' | 'sleep'>): void {
    const target = kind === 'bed' ? this.bedInteraction : this.bowlInteraction
    if (!target) {
      this.setCatState('idle')
      return
    }

    this.setCatState(state)
    if (this.cat.isAt(target)) {
      this.cat.clearPath()
      return
    }

    const currentDestination = this.cat.getDestination()
    if (currentDestination && samePoint(currentDestination, target) && this.cat.isMoving()) {
      return
    }

    const path = this.pathfinder.findPath(this.gridMap, this.cat.getGridPosition(), target)
    if (path.length <= 1) {
      this.setCatState('idle')
      return
    }
    this.cat.setPath(path.slice(1))
  }

  private startWander(): void {
    const from = this.cat.getGridPosition()
    const target = this.gridMap.getRandomWalkable(from)
    this.nextWanderDelaySec = this.rollWanderInterval(this.cat.personality)
    this.cat.idleElapsedSec = 0

    if (!target) {
      return
    }
    const path = this.pathfinder.findPath(this.gridMap, from, target)
    if (path.length <= 1) {
      return
    }
    this.setCatState('wander')
    this.cat.setPath(path.slice(1))
  }

  private isAtFurnitureInteraction(kind: FurnitureKind): boolean {
    const target = kind === 'bed' ? this.bedInteraction : this.bowlInteraction
    if (!target) {
      return false
    }
    return this.cat.isAt(target) && !this.cat.isMoving()
  }

  private setCatState(nextState: CatState): void {
    const previous = this.cat.state
    this.cat.setState(nextState)
    if (previous !== nextState) {
      if (nextState === 'idle') {
        this.cat.idleElapsedSec = 0
      }
      this.markDirty()
    }
  }

  private refreshTimePhase(): void {
    const changed = this.timeSystem.update(new Date())
    if (!changed) {
      return
    }
    this.currentPhase = changed
    this.applyOverlayByPhase(changed)
  }

  private applyOverlayByPhase(phase: TimePhase): void {
    this.overlay.setFillStyle(0x091321, contentConfig.timeOverlayAlpha[phase])
  }

  private markDirty(): void {
    this.dirty = true
  }

  private flushSaveIfNeeded(nowMs: number): void {
    if (!this.dirty) {
      return
    }
    const intervalMs = contentConfig.simulation.persistIntervalSec * 1000
    if (nowMs - this.lastPersistAtMs < intervalMs) {
      return
    }
    this.saveNow(nowMs)
  }

  private saveNow(nowMs: number): void {
    const saveData: SaveV1 = {
      version: 1,
      updatedAt: nowMs,
      cat: {
        pos: this.cat.getGridPosition(),
        stats: {
          energy: this.cat.stats.energy,
          hunger: this.cat.stats.hunger,
          mood: this.cat.stats.mood
        },
        personality: this.cat.personality,
        state: this.cat.state
      },
      world: {
        layout: cloneFurnitureLayout(this.layout)
      },
      runtime: {
        lastTimestamp: nowMs
      }
    }
    this.persistence.save(saveData)
    this.lastPersistAtMs = nowMs
    this.lastTimestampMs = nowMs
    this.dirty = false
  }

  private handleBackgroundEnter(): void {
    if (this.isBackgrounded) {
      return
    }
    this.isBackgrounded = true
    const nowMs = Date.now()
    this.lastTimestampMs = nowMs
    this.saveNow(nowMs)
    this.clock.reset()
  }

  private handleBackgroundExit(): void {
    if (!this.isBackgrounded) {
      return
    }
    this.isBackgrounded = false
    const nowMs = Date.now()
    const dtMin = clamp((nowMs - this.lastTimestampMs) / 60000, 0, contentConfig.simulation.maxOfflineMinutes)
    this.lastOfflineDtMin = dtMin
    if (dtMin > 0) {
      this.cat.applyDrift(
        -(contentConfig.cat.driftPerMinute.energy * dtMin),
        contentConfig.cat.driftPerMinute.hunger * dtMin
      )
      this.evaluateFSM()
      this.markDirty()
    }
    this.lastTimestampMs = nowMs
    this.clock.reset()
  }

  private updateDebug(nowMs: number): void {
    const position = this.cat.getGridPosition()
    const destination = this.cat.getDestination()
    this.debugPanel.update(
      {
        phase: this.currentPhase,
        state: this.cat.state,
        personality: this.cat.personality,
        pos: `${position.gx},${position.gy}`,
        destination: destination ? `${destination.gx},${destination.gy}` : '-',
        energy: this.cat.stats.energy,
        hunger: this.cat.stats.hunger,
        mood: this.cat.stats.mood,
        idleSec: this.cat.idleElapsedSec,
        eatSec: this.cat.eatElapsedSec,
        sleepSec: this.cat.sleepElapsedSec,
        offlineDtMin: this.lastOfflineDtMin
      },
      nowMs
    )
  }

  private cleanup(): void {
    window.removeEventListener('visibilitychange', this.visibilityHandler)
    window.removeEventListener('pagehide', this.pageHideHandler)
    window.removeEventListener('pageshow', this.pageShowHandler)
  }
}
