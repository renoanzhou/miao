import type { FurnitureDefinition } from '../config/contentConfig'
import type { CatState, CatStats, GridPoint, PersonalityId } from '../types'

export type SaveV1 = {
  version: 1
  updatedAt: number
  cat: {
    pos: GridPoint
    stats: CatStats
    personality: PersonalityId
    state: CatState
  }
  world: {
    layout: FurnitureDefinition[]
  }
  runtime: {
    lastTimestamp: number
  }
}

function parseJson(raw: string | null): unknown {
  if (!raw) {
    return null
  }
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isGridPoint(value: unknown): value is GridPoint {
  if (!isRecord(value)) {
    return false
  }
  return isNumber(value.gx) && isNumber(value.gy)
}

function isCatStats(value: unknown): value is CatStats {
  if (!isRecord(value)) {
    return false
  }
  return isNumber(value.energy) && isNumber(value.hunger) && isNumber(value.mood)
}

function isPersonality(value: unknown): value is PersonalityId {
  return value === 'calm' || value === 'curious' || value === 'greedy'
}

function isCatState(value: unknown): value is CatState {
  return value === 'idle' || value === 'wander' || value === 'eat' || value === 'sleep'
}

function toFurnitureArray(value: unknown): FurnitureDefinition[] | null {
  if (!Array.isArray(value)) {
    return null
  }
  const list: FurnitureDefinition[] = []
  for (const item of value) {
    if (!isRecord(item)) {
      return null
    }
    if (typeof item.id !== 'string') {
      return null
    }
    if (
      item.kind !== 'bed' &&
      item.kind !== 'bowl' &&
      item.kind !== 'plant' &&
      item.kind !== 'carpet'
    ) {
      return null
    }
    if (!Array.isArray(item.occupyTiles)) {
      return null
    }
    const occupyTiles: GridPoint[] = []
    for (const tile of item.occupyTiles) {
      if (!isGridPoint(tile)) {
        return null
      }
      occupyTiles.push({ gx: tile.gx, gy: tile.gy })
    }
    if (typeof item.blocked !== 'boolean') {
      return null
    }

    let interactionPoint: GridPoint | undefined
    if (item.interactionPoint !== undefined) {
      if (!isGridPoint(item.interactionPoint)) {
        return null
      }
      interactionPoint = {
        gx: item.interactionPoint.gx,
        gy: item.interactionPoint.gy
      }
    }

    list.push({
      id: item.id,
      kind: item.kind,
      occupyTiles,
      interactionPoint,
      blocked: item.blocked
    })
  }
  return list
}

export class Persistence {
  private readonly saveKey: string

  constructor(saveKey: string) {
    this.saveKey = saveKey
  }

  load(): SaveV1 | null {
    const parsed = parseJson(localStorage.getItem(this.saveKey))
    if (!isRecord(parsed)) {
      return null
    }
    if (parsed.version !== 1) {
      return null
    }
    if (!isNumber(parsed.updatedAt)) {
      return null
    }
    if (!isRecord(parsed.cat) || !isRecord(parsed.world) || !isRecord(parsed.runtime)) {
      return null
    }
    if (!isGridPoint(parsed.cat.pos)) {
      return null
    }
    if (!isCatStats(parsed.cat.stats)) {
      return null
    }
    if (!isPersonality(parsed.cat.personality)) {
      return null
    }
    if (!isCatState(parsed.cat.state)) {
      return null
    }
    const layout = toFurnitureArray(parsed.world.layout)
    if (!layout) {
      return null
    }
    if (!isNumber(parsed.runtime.lastTimestamp)) {
      return null
    }

    return {
      version: 1,
      updatedAt: parsed.updatedAt,
      cat: {
        pos: { gx: parsed.cat.pos.gx, gy: parsed.cat.pos.gy },
        stats: {
          energy: parsed.cat.stats.energy,
          hunger: parsed.cat.stats.hunger,
          mood: parsed.cat.stats.mood
        },
        personality: parsed.cat.personality,
        state: parsed.cat.state
      },
      world: { layout },
      runtime: { lastTimestamp: parsed.runtime.lastTimestamp }
    }
  }

  save(data: SaveV1): void {
    localStorage.setItem(this.saveKey, JSON.stringify(data))
  }

  loadOrMigrate(defaultLayout: FurnitureDefinition[]): SaveV1 | null {
    const existing = this.load()
    if (existing) {
      return existing
    }
    const migrated = this.migrateLegacy(defaultLayout)
    if (migrated) {
      this.save(migrated)
    }
    return migrated
  }

  private migrateLegacy(defaultLayout: FurnitureDefinition[]): SaveV1 | null {
    const oldPos = parseJson(localStorage.getItem('cat.pos'))
    const oldStats = parseJson(localStorage.getItem('cat.stats'))
    const oldPersonality = parseJson(localStorage.getItem('cat.personality'))
    const oldLayoutRaw = parseJson(localStorage.getItem('world.layout'))
    const oldTimestamp = parseJson(localStorage.getItem('meta.lastTimestamp'))

    if (!isGridPoint(oldPos) || !isCatStats(oldStats) || !isPersonality(oldPersonality)) {
      return null
    }

    const layout = toFurnitureArray(oldLayoutRaw) ?? defaultLayout
    const timestamp = isNumber(oldTimestamp) ? oldTimestamp : Date.now()

    const save: SaveV1 = {
      version: 1,
      updatedAt: Date.now(),
      cat: {
        pos: oldPos,
        stats: oldStats,
        personality: oldPersonality,
        state: 'idle'
      },
      world: {
        layout
      },
      runtime: {
        lastTimestamp: timestamp
      }
    }

    localStorage.removeItem('cat.pos')
    localStorage.removeItem('cat.stats')
    localStorage.removeItem('cat.personality')
    localStorage.removeItem('world.layout')
    localStorage.removeItem('meta.lastTimestamp')

    return save
  }
}
