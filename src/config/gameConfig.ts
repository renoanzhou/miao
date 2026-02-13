import Phaser from 'phaser'
import { RoomScene } from '../scenes/RoomScene'

const LOGICAL_WIDTH = 360
const LOGICAL_HEIGHT = 640

export const gameConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  width: LOGICAL_WIDTH,
  height: LOGICAL_HEIGHT,
  parent: 'app',
  backgroundColor: '#101116',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  render: {
    antialias: true
  },
  scene: [RoomScene]
}
