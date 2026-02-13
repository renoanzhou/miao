export type GridPoint = {
  gx: number
  gy: number
}

export type CatState = 'idle' | 'wander' | 'eat' | 'sleep'

export type PersonalityId = 'calm' | 'curious' | 'greedy'

export type TimePhase = 'day' | 'dusk' | 'night'

export type CatStats = {
  energy: number
  hunger: number
  mood: number
}
