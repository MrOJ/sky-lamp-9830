const ui = (id: string) => document.getElementById(id)!
const keys = new Map<string, string>()
const touches = new Map<number, string>()
let run = new Run()
let paused = false,
  jumpQueued = false
let camera = 0,
  clock = 0,
  messageUntil = 0,
  message = ''
const soundscape = new Soundscape()
const starGoal = levels.reduce((total, level) => total + level.stars.length, 0)
let elapsed = 0
let bursts: { x: number; y: number; start: number; color: string; landing: boolean }[] = []
let fps = 0
function held(key: string) {
  return Array.from(keys.values()).includes(key) || Array.from(touches.values()).includes(key)
}
function direction() {
  return Number(held('right')) - Number(held('left'))
}

function resize() {
  const ratio = innerWidth / innerHeight
  H = ratio < 1 ? 490 : 360
  W = clamp(Math.round(H * ratio), 205, 840)
  if (ratio > 840 / 360) H = Math.max(310, Math.round(W / ratio))
  offset = Math.round((H - 360) * 0.48)
  canvas.width = W
  canvas.height = H
  sky(run.stage)
  camera = targetCamera()
}
function targetCamera() {
  return clamp(run.x - W * 0.38, 0, run.map.width - W)
}

function say(text: string, seconds: number) {
  messageUntil = clock + seconds
  message = text
}
function updateHud() {
  ui('stage').textContent = '0' + (run.stage + 1) + '  /  ' + run.map.name
  ui('amount').textContent = run.lit + ' / 3'
  ui('stars').textContent = '✦ ' + run.totalStars + ' / ' + starGoal
  ui('fuel').textContent = '灯芯 ' + run.pocket
  document.querySelectorAll('#bag i').forEach((el, i) => el.classList.toggle('lit', i < run.lit))
}
function cue(action: Cue) {
  soundscape.play(action)
  if (action === 'step') return
  if (action === 'jump' || action === 'land' || action === 'board') {
    bursts.push({
      x: run.x,
      y: run.y,
      start: clock,
      color: action === 'board' ? '#8ffff7' : '#ffebc7',
      landing: true,
    })
    if (action === 'board') say('松开方向键，乘到对岸再跳', 1.75)
    return
  }
  updateHud()
  if (action === 'lamp' || action === 'wick' || action === 'star') {
    const tile = run.map.platforms[run.ground]
    const lamp = action === 'lamp'
    bursts.push({
      x: lamp ? tile.lamp! : run.x,
      y: run.y - (lamp ? 36 : 12),
      start: clock,
      color: action === 'star' ? '#acfff7' : '#ffe583',
      landing: false,
    })
  }
  if (action === 'star' && run.totalStars === starGoal) say('星砂集齐 · 六星归位', 1.4)
  if (action === 'wick') say('取得灯芯 · 走到灯座旁点亮它', 2)
  if (action === 'lamp') {
    const hint = run.lit === run.map.quota ? '检查点已保存 · 前往山门 →' : '检查点已保存 · 再点一盏灯'
    say(hint, 2)
  }
  if (action === 'fall') {
    camera = targetCamera()
    say(run.checkpoint ? '回到最近的灯座' : '回到本关起点', 1.25)
  }
  if (action === 'next') {
    bursts = []
    camera = 0
    sky(run.stage)
    say('星风峡 · 乘浮台点亮余下两盏灯', 3.5)
  }
  if (action === 'locked') say('出口未开 · 回去点亮本关的灯', 2)
  if (action === 'won') showDialog()
}
function release() {
  keys.clear()
  touches.clear()
  jumpQueued = false
  document.querySelectorAll('#pad button').forEach((el) => el.classList.remove('down'))
}
function showDialog() {
  release()
  paused = !run.won
  if (paused) {
    soundscape.silence()
    soundscape.play('pause')
  }
  ui('modal').classList.toggle('won', run.won)
  ui('festival').hidden = !run.won
  ui('soundPause').hidden = run.won
  ui('rating').textContent = run.won
    ? run.totalStars === starGoal
      ? '六星巡灯使'
      : '山门已开，万家灯明'
    : run.stage === 0
      ? '靠近边缘起跳，落地后拾取灯芯'
      : '等浮台靠近再跳，站稳后松开方向键'
  ui('result').textContent =
    '✦ 星砂 ' + run.totalStars + ' / ' + starGoal + '　·　用时 ' + Math.floor(elapsed) + ' 秒'
  document.querySelector('header')!.inert = true
  ui('modal').hidden = false
  ui('heading').textContent = run.won ? '长夜复明' : '巡灯暂停'
  ui('summary').textContent = '点亮 ' + run.lit + ' / 3　·　掉落 ' + run.falls + ' 次'
  ui('reset').hidden = run.won
  ui('resume').textContent = run.won ? '再巡一次' : '继续巡灯'
  ui('resume').focus()
}
function resume() {
  if (run.won) return restart()
  if (paused) soundscape.play('resume')
  paused = false
  document.querySelector('header')!.inert = false
  ui('modal').hidden = true
  release()
}
function restart() {
  run = new Run()
  run.cue = cue
  bursts = []
  elapsed = 0
  soundscape.silence()
  resume()
  resize()
  updateHud()
  say('收集灯芯，点亮三盏云灯', 4)
}
ui('pause').onclick = showDialog
ui('resume').onclick = resume
ui('reset').onclick = restart
function syncSound() {
  const active = soundscape.enabled
  for (const id of ['sound', 'soundPause']) {
    ui(id).textContent = active ? '音效 开' : '音效 关'
    ui(id).setAttribute('aria-pressed', String(active))
    ui(id).setAttribute('aria-label', active ? '关闭音效' : '开启音效')
  }
}
function toggleSound() {
  try {
    soundscape.toggle()
    syncSound()
  } catch {
    say('浏览器无法开启音效', 2)
  }
}
ui('sound').onclick = ui('soundPause').onclick = toggleSound
syncSound()
const controls: Record<string, string> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'jump',
  KeyW: 'jump',
  Space: 'jump',
}
addEventListener('keydown', (e) => {
  if (e.code === 'KeyM' && !e.repeat) {
    toggleSound()
    return
  }
  if (e.code === 'Escape' && !e.repeat && !run.won) {
    if (paused) resume()
    else showDialog()
    return
  }
  const key = controls[e.code]
  if (!key || paused || run.won) return
  e.preventDefault()
  if (e.repeat) return
  keys.set(e.code, key)
  if (key === 'jump') jumpQueued = true
})
addEventListener('keyup', (e) => keys.delete(e.code))
for (const id of ['left', 'right', 'jump']) {
  const btn = ui(id)
  btn.onpointerdown = (e) => {
    if (paused || run.won) return
    e.preventDefault()
    btn.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, id)
    btn.classList.add('down')
    if (id === 'jump') jumpQueued = true
  }
  btn.onlostpointercapture =
    btn.onpointerup =
    btn.onpointercancel =
      (e) => {
        touches.delete(e.pointerId)
        if (!held(id)) btn.classList.remove('down')
      }
}
addEventListener('blur', () => {
  if (!paused && !run.won) showDialog()
  soundscape.silence()
})
addEventListener('resize', resize)
let last = 0,
  accumulated = 0
function frame(now: number) {
  const dt = Math.min(0.08, Math.max(0, (now - last) / 1000))
  last = now
  if (dt) fps = fps * 0.9 + 0.1 / dt
  if (!paused) clock += dt
  if (!paused && !run.won) {
    elapsed += dt
    accumulated += dt
    while (accumulated >= step) {
      run.tick(direction(), jumpQueued)
      jumpQueued = false
      accumulated -= step
    }
    camera += (targetCamera() - camera) * (1 - Math.exp(-12 * dt))
  }
  paint(run, camera, clock, !!direction())
  bursts = bursts.filter((b) => clock - b.start < (b.landing ? 0.26 : 0.66))
  for (const burst of bursts) {
    const age = clock - burst.start
    const radius = burst.landing ? age * 72 : age * 55
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6
      const dy = burst.landing ? -Math.abs(Math.sin(angle)) * radius * 0.5 : Math.sin(angle) * radius
      star(
        burst.x - camera + radius * Math.cos(angle),
        burst.y + offset + dy,
        burst.landing ? 0 : age < 0.25 ? 2 : 1,
        burst.color,
      )
    }
  }
  let hint = clock < messageUntil ? message : ''
  if (run.ground === 0 && run.x > 99) hint = '按住向右，在草地边缘起跳'
  if (!hint && run.ground >= 0) {
    const tile = run.map.platforms[run.ground]
    if (tile.lamp && !run.active.has(run.ground) && run.pocket === 0) hint = '缺少灯芯 · 寻找金色火焰'
    if (run.stage === 1 && tile.wick && run.x > tile.x + tile.w - 35) hint = '等发光浮台靠近再跳'
    if (run.locked) hint = '回头寻找未点亮的云灯'
  }
  if (ui('notice').textContent !== hint) ui('notice').textContent = hint
  requestAnimationFrame(frame)
}
Object.assign(window, {
  __gameState: () => ({
    phase: run.won ? 'won' : paused ? 'paused' : 'playing',
    score: run.lit,
    hearts: 1,
    fps: Math.round(fps),
    hero: { x: run.x, y: run.y },
    world: { w: run.map.width, h: 360 },
    pickups: run.map.platforms.flatMap((p, i) =>
      p.wick && !run.collected.has(i) ? [{ x: p.wick, y: p.y }] : [],
    ),
    enemies: [],
    stage: run.stage,
    falls: run.falls,
    stars: run.totalStars,
    sound: soundscape.enabled,
    ground: run.ground,
    pocket: run.pocket,
    checkpoint: run.checkpoint,
    seconds: run.time,
  }),
})
restart()
requestAnimationFrame(frame)
