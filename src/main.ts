import Phaser from 'phaser'
import { gameConfig } from './config/gameConfig'
import './style.css'

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) {
  throw new Error('Missing #app container')
}
app.innerHTML = ''

const game = new Phaser.Game(gameConfig)

window.addEventListener('beforeunload', () => {
  game.destroy(true)
})
