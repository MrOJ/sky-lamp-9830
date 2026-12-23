type Island = {
  x: number
  y: number
  w: number
  lamp?: number
  wick?: number
  exit?: number
  swing?: number
  period?: number
}
type Stage = {
  name: string
  width: number
  quota: number
  platforms: Island[]
  stars: { x: number; y: number }[]
}
declare const levels: Stage[]
type Cue =
  | 'jump'
  | 'wick'
  | 'lamp'
  | 'fall'
  | 'next'
  | 'won'
  | 'locked'
  | 'star'
  | 'land'
  | 'board'
  | 'step'
const step = 1 / 120
const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x))

function leftAt(p: Island, time: number) {
  return p.swing ? p.x - p.swing * Math.cos((2 * Math.PI * time) / p.period!) : p.x
}

function lands(x: number, from: number, to: number, p: Island, time: number) {
  const left = leftAt(p, time)
  return from <= p.y && to >= p.y && to > from && x + 5 > left && x - 5 < left + p.w
}

class Run {
  stage = 0
  time = 0
  x = 65
  y = levels[0].platforms[0].y
  vy = 0
  facing = 1
  ground = 0
  checkpoint = 0
  falls = 0
  pocket = 0
  lit = 0
  stars = new Set<number>()
  previousStars = 0
  stride = 0
  get totalStars() {
    return this.previousStars + this.stars.size
  }
  collected = new Set<number>()
  active = new Set<number>()
  grace = 0
  buffer = 0
  won = false
  locked = false
  cue: (name: Cue) => void = () => {}
  get map() {
    return levels[this.stage]
  }

  spawn() {
    this.ground = this.checkpoint
    const p = this.map.platforms[this.ground]
    this.x = p.lamp ?? 65
    this.y = p.y
    this.vy = this.buffer = this.grace = 0
    this.locked = false
  }

  interact() {
    const p = this.map.platforms[this.ground]
    const close = (point?: number) => point !== undefined && Math.abs(point - this.x) <= 17
    if (close(p.wick) && !this.collected.has(this.ground)) {
      this.collected.add(this.ground)
      this.pocket++
      this.cue('wick')
    }
    if (close(p.lamp) && this.pocket && !this.active.has(this.ground)) {
      this.active.add(this.ground)
      this.lit++
      this.pocket--
      this.checkpoint = this.ground
      this.cue('lamp')
    }
    if (!close(p.exit)) {
      this.locked = false
      return
    }
    if (this.lit < this.map.quota) {
      if (!this.locked) this.cue('locked')
      this.locked = true
    } else if (this.stage === levels.length - 1) {
      this.won = true
      this.cue('won')
    } else {
      this.previousStars += this.stars.size
      this.stars.clear()
      this.stage++
      this.active.clear()
      this.collected.clear()
      this.checkpoint = this.time = 0
      this.spawn()
      this.cue('next')
    }
  }

  tick(direction: number, jump: boolean) {
    if (this.won) return
    const tiles = this.map.platforms
    const support = tiles[this.ground]
    const before = this.time
    this.time += step
    if (support) {
      this.x += leftAt(support, this.time) - leftAt(support, before)
      this.grace = 0.085
    } else this.grace -= step
    this.buffer = jump ? 0.11 : this.buffer - step
    if (this.buffer > 0 && this.grace > 0) {
      this.vy = -278
      this.buffer = this.grace = 0
      this.cue('jump')
    }
    if (direction) this.facing = direction
    this.x = clamp(this.x + direction * 120 * step, 8, this.map.width - 8)
    const previous = this.y
    this.vy += 615 * step
    this.y += this.vy * step
    this.map.stars.forEach((point, index) => {
      if (!this.stars.has(index) && Math.hypot(point.x - this.x, point.y - this.y + 10) <= 12) {
        this.stars.add(index)
        this.cue('star')
      }
    })
    this.ground = tiles.findIndex((p) => lands(this.x, previous, this.y, p, this.time))
    if (this.ground >= 0) {
      this.y = tiles[this.ground].y
      this.vy = 0
      if (!support) {
        this.stride = 0
        this.cue(tiles[this.ground].swing ? 'board' : 'land')
      } else if (direction) {
        this.stride += step
        if (this.stride >= 0.23) {
          this.stride = 0
          this.cue('step')
        }
      }
      this.interact()
    } else if (this.y > 364) {
      this.falls++
      this.spawn()
      this.cue('fall')
    }
  }
}
