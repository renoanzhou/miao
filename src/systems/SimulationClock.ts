export class SimulationClock {
  private accumulatorMs = 0
  private readonly fixedTickMs: number
  private readonly maxCatchUpTicksPerFrame: number

  constructor(fixedTickSec: number, maxCatchUpTicksPerFrame: number) {
    this.fixedTickMs = fixedTickSec * 1000
    this.maxCatchUpTicksPerFrame = maxCatchUpTicksPerFrame
  }

  step(deltaMs: number, onTick: () => void): number {
    const sanitizedDelta = Math.max(0, Math.min(deltaMs, 250))
    this.accumulatorMs += sanitizedDelta

    let ticks = 0
    while (
      this.accumulatorMs >= this.fixedTickMs &&
      ticks < this.maxCatchUpTicksPerFrame
    ) {
      onTick()
      this.accumulatorMs -= this.fixedTickMs
      ticks += 1
    }

    return ticks
  }

  reset(): void {
    this.accumulatorMs = 0
  }
}
