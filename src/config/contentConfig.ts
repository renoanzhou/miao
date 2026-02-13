import type { GridPoint, PersonalityId, TimePhase } from '../types'

export type FurnitureKind = 'bed' | 'bowl' | 'plant' | 'carpet'

export type FurnitureDefinition = {
  id: string
  kind: FurnitureKind
  occupyTiles: GridPoint[]
  interactionPoint?: GridPoint
  blocked: boolean
}

export type PersonalityConfig = {
  wanderIntervalRangeSec: [number, number]
  extraActionChance: number
  hungerEnter: number
  hungerExit: number
}

type ContentConfig = {
  map: {
    width: number
    height: number
    tileWidth: number
    tileHeight: number
    originX: number
    originY: number
  }
  simulation: {
    fixedTickSec: number
    maxCatchUpTicksPerFrame: number
    persistIntervalSec: number
    maxOfflineMinutes: number
  }
  cat: {
    initialPos: GridPoint
    initialStats: {
      energy: number
      hunger: number
      mood: number
    }
    moveSpeedPxPerSec: number
    driftPerMinute: {
      energy: number
      hunger: number
    }
    eatPerSecond: number
    sleepPerSecond: number
    eatMaxDurationSec: number
    sleepMaxDurationSec: number
    sleepEmergencyThreshold: number
    sleepNightThreshold: number
    sleepExitThreshold: number
    clickMoodBoost: number
    clickCooldownSec: number
  }
  personalities: Record<PersonalityId, PersonalityConfig>
  world: {
    furniture: FurnitureDefinition[]
  }
  timeOverlayAlpha: Record<TimePhase, number>
  persistence: {
    saveKey: string
    saveVersion: number
  }
  debug: {
    enabled: boolean
    toggleKey: string
  }
}

export const contentConfig: ContentConfig = {
  map: {
    width: 8,
    height: 8,
    tileWidth: 64,
    tileHeight: 32,
    originX: 180,
    originY: 160
  },
  simulation: {
    fixedTickSec: 1,
    maxCatchUpTicksPerFrame: 5,
    persistIntervalSec: 5,
    maxOfflineMinutes: 720
  },
  cat: {
    initialPos: { gx: 1, gy: 6 },
    initialStats: {
      energy: 82,
      hunger: 20,
      mood: 70
    },
    moveSpeedPxPerSec: 120,
    driftPerMinute: {
      energy: 0.6,
      hunger: 0.8
    },
    eatPerSecond: 1,
    sleepPerSecond: 1.2,
    eatMaxDurationSec: 30,
    sleepMaxDurationSec: 60,
    sleepEmergencyThreshold: 25,
    sleepNightThreshold: 60,
    sleepExitThreshold: 75,
    clickMoodBoost: 5,
    clickCooldownSec: 2
  },
  personalities: {
    calm: {
      wanderIntervalRangeSec: [20, 45],
      extraActionChance: 10,
      hungerEnter: 75,
      hungerExit: 60
    },
    curious: {
      wanderIntervalRangeSec: [8, 20],
      extraActionChance: 25,
      hungerEnter: 80,
      hungerExit: 65
    },
    greedy: {
      wanderIntervalRangeSec: [12, 30],
      extraActionChance: 15,
      hungerEnter: 60,
      hungerExit: 45
    }
  },
  world: {
    furniture: [
      {
        id: 'bed-1',
        kind: 'bed',
        occupyTiles: [
          { gx: 2, gy: 2 },
          { gx: 3, gy: 2 }
        ],
        interactionPoint: { gx: 2, gy: 3 },
        blocked: true
      },
      {
        id: 'bowl-1',
        kind: 'bowl',
        occupyTiles: [{ gx: 5, gy: 4 }],
        interactionPoint: { gx: 5, gy: 5 },
        blocked: true
      },
      {
        id: 'plant-1',
        kind: 'plant',
        occupyTiles: [{ gx: 1, gy: 1 }],
        blocked: true
      },
      {
        id: 'carpet-1',
        kind: 'carpet',
        occupyTiles: [
          { gx: 4, gy: 2 },
          { gx: 5, gy: 2 },
          { gx: 4, gy: 3 },
          { gx: 5, gy: 3 }
        ],
        blocked: false
      }
    ]
  },
  timeOverlayAlpha: {
    day: 0.0,
    dusk: 0.18,
    night: 0.34
  },
  persistence: {
    saveKey: 'save.v1',
    saveVersion: 1
  },
  debug: {
    enabled: true,
    toggleKey: 'D'
  }
}

export function cloneFurnitureLayout(layout: FurnitureDefinition[]): FurnitureDefinition[] {
  return layout.map((item) => ({
    id: item.id,
    kind: item.kind,
    occupyTiles: item.occupyTiles.map((tile) => ({ gx: tile.gx, gy: tile.gy })),
    interactionPoint: item.interactionPoint
      ? { gx: item.interactionPoint.gx, gy: item.interactionPoint.gy }
      : undefined,
    blocked: item.blocked
  }))
}
