import type Phaser from 'phaser'

type DepthObject = Phaser.GameObjects.GameObject & {
  setDepth: (depth: number) => Phaser.GameObjects.GameObject
}

export class DepthSystem {
  static applyByFootY(target: DepthObject, footY: number): void {
    target.setDepth(Math.floor(footY))
  }
}
