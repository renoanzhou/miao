import type { TimePhase } from '../types'

export class TimeSystem {
  private phase: TimePhase = 'day'
  private nextCheckAtMs = 0
  private readonly checkIntervalMs = 30_000

  initialize(nowDate: Date): TimePhase {
    this.phase = this.resolvePhase(nowDate)
    this.nextCheckAtMs = nowDate.getTime() + this.checkIntervalMs
    return this.phase
  }

  update(nowDate: Date): TimePhase | null {
    const nowMs = nowDate.getTime()
    if (nowMs < this.nextCheckAtMs) {
      return null
    }
    this.nextCheckAtMs = nowMs + this.checkIntervalMs
    const nextPhase = this.resolvePhase(nowDate)
    if (nextPhase === this.phase) {
      return null
    }
    this.phase = nextPhase
    return this.phase
  }

  getPhase(): TimePhase {
    return this.phase
  }

  private resolvePhase(nowDate: Date): TimePhase {
    const hour = nowDate.getHours()
    if (hour >= 6 && hour < 18) {
      return 'day'
    }
    if (hour >= 18 && hour < 21) {
      return 'dusk'
    }
    return 'night'
  }
}
