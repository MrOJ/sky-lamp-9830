import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
const levels = JSON.parse(readFileSync('../inputs/levels.json'))
import ts from 'typescript'
const { outputText: code } = ts.transpileModule(readFileSync('src/physics.ts', 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
})
const { Run, leftAt, lands } = runInNewContext(code + '\n;({ Run, leftAt, lands })', { levels })

test('one-way top, upward pass, horizontal miss, high speed crossing', () => {
  const tile = { x: 30, y: 100, w: 40 }
  assert.ok(lands(45, 94, 108, tile, 0))
  assert.ok(!lands(45, 108, 94, tile, 0))
  assert.ok(!lands(80, 94, 108, tile, 0))
  assert.ok(lands(45, 50, 200, tile, 0))
  const game = new Run()
  game.y = 264
  game.vy = 1680
  game.ground = -1
  game.tick(0, false)
  assert.equal(game.y, 270)
  assert.equal(game.vy, 0)
})
test('moving support carries the player for two full cycles', () => {
  const game = new Run()
  game.stage = 1
  for (const index of [2, 5]) {
    const p = levels[1].platforms[index]
    game.ground = index
    game.x = leftAt(p, game.time) + 28
    game.y = p.y
    for (let i = 0; i < p.period * 240; i++) {
      game.tick(0, false)
      assert.equal(game.ground, index)
      assert.ok(Math.abs(game.x - leftAt(p, game.time) - 28) < 1e-7)
    }
  }
})
function visit(game, index, point) {
  const p = game.map.platforms[index]
  game.ground = index
  game.x = p[point]
  game.y = p.y
  game.tick(0, false)
}
function fall(game) {
  game.ground = -1
  game.y = 365
  game.tick(0, false)
}
test('wick retained on fall, no repeat pickup, lamp checkpoint survives fall', () => {
  const game = new Run()
  visit(game, 2, 'lamp')
  assert.equal(game.lit, 0)
  visit(game, 1, 'wick')
  fall(game)
  assert.equal(game.x, 65)
  visit(game, 1, 'wick')
  assert.equal(game.pocket, 1)
  visit(game, 2, 'lamp')
  fall(game)
  assert.equal(game.x, 443)
  assert.equal(game.lit, 1)
  assert.equal(game.pocket, 0)
  visit(game, 1, 'wick')
  assert.equal(game.pocket, 0)
  visit(game, 2, 'lamp')
  assert.equal(game.lit, 1)
  assert.equal(game.falls, 2)
})
test('exit quotas, cross-level reset and exactly three lamps to win', () => {
  const game = new Run()
  visit(game, 4, 'exit')
  assert.equal(game.stage, 0)
  visit(game, 1, 'wick')
  visit(game, 2, 'lamp')
  visit(game, 4, 'exit')
  assert.equal(game.stage, 1)
  assert.equal(game.checkpoint, 0)
  assert.equal(game.lit, 1)
  visit(game, 1, 'wick')
  visit(game, 3, 'lamp')
  visit(game, 6, 'exit')
  assert.equal(game.won, false)
  assert.equal(game.lit, 2)
  visit(game, 4, 'wick')
  visit(game, 6, 'lamp')
  visit(game, 6, 'exit')
  assert.equal(game.lit, 3)
  assert.equal(game.won, true)
})

test('optional stars persist through a fall and transition but count only once per stage', () => {
  const game = new Run()
  const events = []
  game.cue = (action) => events.push(action)
  function grab() {
    const point = game.map.stars[0]
    game.x = point.x
    game.y = point.y + 10
    game.ground = -1
    game.tick(0, false)
  }
  grab()
  fall(game)
  grab()
  assert.equal(game.totalStars, 1)
  assert.equal(game.pocket, 0)
  visit(game, 1, 'wick')
  visit(game, 2, 'lamp')
  visit(game, 4, 'exit')
  grab()
  assert.equal(game.totalStars, 2)
  assert.equal(events.filter((action) => action === 'star').length, 2)
})
test('one landing cue per contact, with a dedicated sound for boarding', () => {
  const game = new Run()
  const events = []
  game.cue = (action) => events.push(action)
  game.tick(0, true)
  for (let i = 0; i < 150; i++) game.tick(0, false)
  assert.deepEqual(events, ['jump', 'land'])
  game.stage = 1
  const platform = game.map.platforms[2]
  game.x = leftAt(platform, game.time) + 40
  game.ground = -1
  game.y = platform.y - 1
  for (let i = 0; i < 100; i++) game.tick(0, false)
  assert.deepEqual(events, ['jump', 'land', 'board'])
})
