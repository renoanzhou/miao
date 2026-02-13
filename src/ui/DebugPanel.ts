import Phaser from 'phaser'

export type DebugSnapshot = {
  phase: string
  state: string
  personality: string
  pos: string
  destination: string
  energy: number
  hunger: number
  mood: number
  idleSec: number
  eatSec: number
  sleepSec: number
  offlineDtMin: number
}

export class DebugPanel {
  private readonly background: Phaser.GameObjects.Rectangle
  private readonly text: Phaser.GameObjects.Text
  private enabled: boolean
  private nextRenderAtMs = 0

  constructor(scene: Phaser.Scene, enabled: boolean) {
    this.enabled = enabled
    this.background = scene.add
      .rectangle(8, 8, 212, 156, 0x091018, 0.74)
      .setOrigin(0, 0)
      .setDepth(11_000)
      .setVisible(enabled)
    this.text = scene.add
      .text(14, 14, '', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#d7e6f2',
        lineSpacing: 2
      })
      .setDepth(11_001)
      .setVisible(enabled)
  }

  toggle(): void {
    this.enabled = !this.enabled
    this.background.setVisible(this.enabled)
    this.text.setVisible(this.enabled)
  }

  update(snapshot: DebugSnapshot, nowMs: number): void {
    if (!this.enabled) {
      return
    }
    if (nowMs < this.nextRenderAtMs) {
      return
    }
    this.nextRenderAtMs = nowMs + 120
    this.text.setText([
      `phase: ${snapshot.phase}`,
      `state: ${snapshot.state}`,
      `personality: ${snapshot.personality}`,
      `pos: ${snapshot.pos}`,
      `dest: ${snapshot.destination}`,
      `energy: ${snapshot.energy.toFixed(1)}`,
      `hunger: ${snapshot.hunger.toFixed(1)}`,
      `mood: ${snapshot.mood.toFixed(1)}`,
      `idle/eat/sleep: ${snapshot.idleSec.toFixed(0)}/${snapshot.eatSec.toFixed(
        0
      )}/${snapshot.sleepSec.toFixed(0)}`,
      `offline dt(min): ${snapshot.offlineDtMin.toFixed(2)}`
    ])
  }

  getGameObjects(): Phaser.GameObjects.GameObject[] {
    return [this.background, this.text]
  }
}
