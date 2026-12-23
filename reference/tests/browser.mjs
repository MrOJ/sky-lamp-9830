// Each run owns a disposable Chrome profile. Pipe transport keeps CDP local.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { once } from 'node:events'
import assert from 'node:assert/strict'

const profile = mkdtempSync(join(tmpdir(), 'lamp-test-'))
const chrome = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const child = spawn(
  chrome,
  [
    '--headless=new',
    '--disable-background-networking',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-pipe',
    '--user-data-dir=' + profile,
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'inherit', 'pipe', 'pipe'] },
)
let serial = 0,
  buffer = ''
const waiting = new Map()
const errors = []
child.stdio[4].setEncoding('utf8')
child.stdio[4].on('data', (chunk) => {
  buffer += chunk
  const rows = buffer.split('\0')
  buffer = rows.pop()
  for (const row of rows) {
    const msg = JSON.parse(row)
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.text)
    if (msg.method === 'Network.requestWillBeSent' && /^https?:/.test(msg.params.request.url)) {
      errors.push(msg.params.request.url)
    }
    if (waiting.has(msg.id)) {
      waiting.get(msg.id)(msg)
      waiting.delete(msg.id)
    }
  }
})
async function send(method, params = {}, sessionId) {
  const id = ++serial
  const response = new Promise((resolve) => waiting.set(id, resolve))
  const timeout = setTimeout(() => {
    console.error('Timeout', method)
    child.kill()
  }, 15000)
  child.stdio[3].write(JSON.stringify({ method, params, id, sessionId }) + '\0')
  const msg = await response
  clearTimeout(timeout)
  if (msg.error) throw Error(JSON.stringify(msg.error))
  return msg.result
}
async function route(touch, width, height) {
  const name = touch ? 'touch' : 'keyboard'
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
  const tab = (method, params) => send(method, params, sessionId)
  async function evaluate(expression) {
    const reply = await tab('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (reply.exceptionDetails) throw Error(reply.exceptionDetails.exception.description)
    return reply.result.value
  }
  await tab('Runtime.enable')
  await tab('Network.enable')
  await tab('Page.enable')
  await tab('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch })
  if (touch) await tab('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  // Only control the animation clock. All movement goes through the page's input handlers.
  await tab('Page.addScriptToEvaluateOnNewDocument', {
    source: `
    let nextFrame, ticks=0;
    window.requestAnimationFrame=fn=>{nextFrame=fn;return ticks};
    window.advance=count=>{
      while(count-->0) nextFrame(++ticks*1000/60);
      return window.__gameState();
    }`,
  })
  await tab('Page.navigate', { url: pathToFileURL(resolve('dist/index.html')).href })
  for (let i = 0; i < 100; i++) {
    if (await evaluate('typeof window.__gameState==="function"')) break
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  const advance = (n) => evaluate('advance(' + n + ')')
  let s = await advance(2)
  async function shot(label) {
    const { data } = await tab('Page.captureScreenshot', { format: 'png' })
    writeFileSync('../evidence/' + name + '-' + label + '.png', Buffer.from(data, 'base64'))
  }
  const points = new Map()
  async function press(id, down) {
    if (!touch) {
      const code = { right: 'ArrowRight', jump: 'Space' }[id]
      await tab('Input.dispatchKeyEvent', {
        type: down ? 'keyDown' : 'keyUp',
        code,
        key: code === 'Space' ? ' ' : code,
      })
    } else {
      const pos = await evaluate(`(()=>{const r=document.getElementById('${id}').getBoundingClientRect();
        return {x:r.x+r.width/2,y:r.y+r.height/2}})()`)
      if (down) points.set(id, { ...pos, id: id === 'right' ? 1 : 2 })
      else points.delete(id)
      await tab('Input.dispatchTouchEvent', {
        type: down ? 'touchStart' : 'touchEnd',
        touchPoints: [...points.values()],
      })
    }
  }
  async function walk(x, jump = false) {
    const ticks = Math.round((x - s.hero.x) / 2)
    assert.ok(ticks >= 0, JSON.stringify(s))
    await press('right', true)
    if (jump) await press('jump', true)
    s = await advance(ticks)
    if (jump) await press('jump', false)
    await press('right', false)
    s = await advance(2)
  }
  async function waitUntil(t) {
    assert.ok(s.seconds <= t, JSON.stringify(s))
    s = await advance(Math.round((t - s.seconds) * 60))
  }
  function check(stage, ground, score) {
    assert.deepEqual([s.stage, s.ground, s.score], [stage, ground, score], JSON.stringify(s))
  }
  async function click(id) {
    const { x, y } =
      await evaluate(`(()=>{const r=document.getElementById('${id}').getBoundingClientRect();
      return {x:r.x+r.width/2,y:r.y+r.height/2}})()`)
    if (touch) {
      await tab('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] })
      await tab('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } else {
      await tab('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        x,
        y,
        button: 'left',
        clickCount: 1,
      })
      await tab('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x,
        y,
        button: 'left',
        clickCount: 1,
      })
    }
  }
  await shot('start')
  assert.equal(s.sound, false)
  if (!touch) {
    const peaks = await evaluate(`(()=>{
      const ctx=new OfflineAudioContext(1,144000,48000)
      const effects=['jump','land','step','board','wick','star','lamp','fall','locked','next','won','enable','pause','resume']
      return effects.map(name=>{
        const data=synthesize(ctx,name).getChannelData(0)
        let peak=0
        for (const sample of data) peak=Math.max(peak,Math.abs(sample))
        return [name,Number(peak.toFixed(4))]
      })
    })()`)
    assert.ok(peaks.every(([, peak]) => peak > 0.01 && peak < 1))
    console.log('PCM peaks', JSON.stringify(peaks))
  }
  await click('sound')
  assert.equal((await advance(1)).sound, true)
  // Let the enable chime decay, then sample the real output bus during a player jump.
  await evaluate(`(async()=>{
    await new Promise(resolve=>setTimeout(resolve,750))
    window.meter=soundscape.context.createAnalyser()
    meter.fftSize=8192
    soundscape.output.connect(meter)
  })()`)
  async function peak() {
    return evaluate(`(async()=>{
      const data=new Float32Array(meter.fftSize)
      let value=0
      for(let i=0;i<10;i++){
        await new Promise(resolve=>setTimeout(resolve,20))
        meter.getFloatTimeDomainData(data)
        for(const sample of data) value=Math.max(value,Math.abs(sample))
      }
      return value
    })()`)
  }
  await press('jump', true)
  s = await advance(3)
  assert.equal(s.ground, -1)
  const audioPeak = await peak()
  assert.ok(audioPeak > 0.01 && audioPeak < 1, 'Jump output peak ' + audioPeak)
  s = await advance(75)
  assert.equal(s.ground, 0)
  await press('jump', false)
  await click('sound')
  assert.equal((await advance(1)).sound, false)
  assert.equal(await evaluate('soundscape.playing.size'), 0)
  await press('jump', true)
  s = await advance(3)
  assert.equal(s.ground, -1)
  await press('jump', false)
  await evaluate('new Promise(resolve=>setTimeout(resolve,300))')
  const mutedPeak = await peak()
  assert.equal(mutedPeak, 0)
  await advance(75)
  console.log(name, 'jump peak', audioPeak, 'muted peak', mutedPeak)
  await click('sound')
  s = await advance(1)
  await click('pause')
  const frozen = await advance(30)
  assert.equal(frozen.phase, 'paused')
  assert.equal(frozen.seconds, s.seconds)
  await click('resume')
  s = await advance(2)
  assert.equal(s.phase, 'playing')
  await walk(145)
  await walk(260, true)
  check(0, 1, 0)
  assert.equal(s.pocket, 1)
  await walk(touch ? 290 : 312)
  await walk(445, true)
  check(0, 2, 1)
  await shot('lamp')
  if (!touch) {
    await walk(535)
    s = await advance(50)
    check(0, 2, 1)
    assert.equal(s.hero.x, 443)
    assert.equal(s.falls, 1)
  }
  await walk(495)
  await walk(621, true)
  await walk(661)
  await walk(850, true)
  check(1, 0, 1)
  await walk(126)
  await walk(244, true)
  await walk(288)
  await waitUntil(3.98)
  await walk(400, true)
  check(1, 2, 1)
  await waitUntil(6)
  await shot('ride')
  await waitUntil(7.18)
  await walk(623, true)
  check(1, 3, 2)
  await walk(677)
  await walk(799, true)
  await walk(847)
  await waitUntil(11.78)
  await walk(958, true)
  check(1, 5, 2)
  await waitUntil(14.68)
  await walk(1180, true)
  check(1, 6, 3)
  await walk(1294)
  assert.equal(s.phase, 'won')
  assert.equal(s.falls, touch ? 0 : 1)
  assert.equal(s.stars, touch ? 6 : 5)
  await advance(36)
  await shot('won')
  await click('resume')
  const replay = await advance(2)
  assert.deepEqual(
    [replay.stage, replay.falls, replay.score, replay.pocket, replay.stars, replay.phase],
    [0, 0, 0, 0, 0, 'playing'],
  )
  console.log(
    name,
    width + 'x' + height,
    'stages=2 lamps=' + s.score,
    'stars=' + s.stars,
    'falls=' + s.falls,
    'phase=' + s.phase,
    'pause/replay=ok',
  )
  s = replay
  await walk(145)
  await walk(260, true)
  assert.equal(s.pocket, 1)
  await click('pause')
  await click('soundPause')
  assert.equal((await advance(1)).sound, false)
  await click('reset')
  s = await advance(2)
  assert.deepEqual([s.stage, s.falls, s.pocket, s.stars, s.phase], [0, 0, 0, 0, 'playing'])
  await send('Target.closeTarget', { targetId })
}
try {
  console.log((await send('Browser.getVersion')).product)
  await route(false, 1280, 720)
  await route(true, 390, 844)
  assert.deepEqual(errors, [])
  console.log('No page exceptions or external HTTP requests.')
} finally {
  const exited = once(child, 'exit')
  child.kill()
  await exited
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 })
}
