type Effect = Cue | 'enable' | 'pause' | 'resume'
type Voice = {
  pitch: number
  end?: number
  delay: number
  length: number
  volume: number
  texture: 'reed' | 'bell' | 'wood' | 'air'
}

// All pitches are in Hz. Short envelopes and quiet partials keep pickups audible over footsteps.
function voices(effect: Effect): Voice[] {
  const bell = (pitch: number, delay = 0, length = 0.62, volume = 0.16): Voice => ({
    pitch,
    delay,
    length,
    volume,
    texture: 'bell',
  })
  const glide = (pitch: number, end: number, length: number, volume: number, delay = 0): Voice => ({
    pitch,
    end,
    delay,
    length,
    volume,
    texture: 'reed',
  })
  const wood = (pitch: number, volume: number): Voice => ({
    pitch,
    end: pitch * 0.55,
    delay: 0,
    length: 0.115,
    volume,
    texture: 'wood',
  })
  const air = (length: number, volume: number): Voice => ({
    pitch: 0,
    delay: 0,
    length,
    volume,
    texture: 'air',
  })
  const melody = (notes: number[], gap: number) => notes.map((note, i) => bell(note, i * gap))
  switch (effect) {
    case 'step':
      return [wood(208, 0.044), air(0.055, 0.045)]
    case 'jump':
      return [glide(285, 745, 0.21, 0.16), air(0.14, 0.04)]
    case 'land':
      return [wood(154, 0.17), air(0.155, 0.1)]
    case 'board':
      return [wood(240, 0.12), bell(587, 0.02, 0.42), bell(880, 0.07, 0.32, 0.07)]
    case 'star':
      return [bell(1318, 0, 0.29, 0.105), bell(1760, 0.066, 0.32, 0.085)]
    case 'wick':
      return [glide(510, 880, 0.14, 0.11), ...melody([784, 1175], 0.095)]
    case 'lamp':
      return [bell(262, 0, 1.42, 0.21), ...melody([523, 659, 784, 1047], 0.109)]
    case 'fall':
      return [glide(387, 117, 0.39, 0.145), bell(392, 0.31, 0.48, 0.11)]
    case 'locked':
      return [wood(176, 0.17), glide(262, 193, 0.19, 0.12, 0.1)]
    case 'next':
      return melody([392, 587, 784, 880], 0.128)
    case 'won':
      return [
        bell(262, 0, 1.6),
        ...melody([523, 659, 784, 1047, 880, 1175, 1318], 0.16),
        bell(523, 1.16, 1.5),
        bell(1568, 1.16, 1.56, 0.11),
      ]
    case 'enable':
      return melody([659, 988], 0.08)
    case 'pause':
      return [glide(440, 330, 0.15, 0.09)]
    case 'resume':
      return [glide(330, 440, 0.15, 0.09)]
  }
}

function synthesize(ctx: BaseAudioContext, effect: Effect) {
  const notes = voices(effect)
  const rate = ctx.sampleRate
  const duration = Math.max(...notes.map((n) => n.delay + n.length))
  const buffer = ctx.createBuffer(1, Math.ceil(duration * rate), rate)
  const samples = buffer.getChannelData(0)
  const noise = random(73)
  for (const note of notes) {
    const start = Math.floor(note.delay * rate)
    let phase = 0
    let wind = 0
    for (let i = 0; i < Math.floor(note.length * rate); i++) {
      const t = i / rate
      const u = t / note.length
      const attack = Math.min(1, t / 0.005)
      const envelope = attack * Math.exp(-4.5 * u) * Math.min(1, (1 - u) * 15)
      const pitch = note.pitch + ((note.end ?? note.pitch) - note.pitch) * u
      phase += (pitch * 2 * Math.PI) / rate
      let wave = Math.sin(phase)
      switch (note.texture) {
        case 'air':
          wind = 0.74 * wind + 0.26 * (noise() * 2 - 1)
          wave = wind
          break
        case 'bell':
          wave +=
            0.33 * Math.sin(phase * 2.006) * Math.exp(-7 * u) +
            0.12 * Math.sin(phase * 3.97) * Math.exp(-18 * u)
          break
        case 'wood':
          wave += 0.3 * Math.sin(phase * 2.8)
          break
        case 'reed':
          wave += 0.16 * Math.sin(phase * 3)
      }
      samples[start + i] += wave * envelope * note.volume
    }
  }
  return buffer
}

class Soundscape {
  private context?: AudioContext
  private output?: GainNode
  private samples = new Map<Effect, AudioBuffer>()
  private playing = new Set<AudioBufferSourceNode>()
  enabled = false

  toggle() {
    if (this.enabled) {
      this.enabled = false
      this.silence()
      return
    }
    if (!this.context) this.context = new AudioContext()
    const ctx = this.context
    void ctx.resume().catch(() => this.unavailable())
    this.output = ctx.createGain()
    this.output.connect(ctx.destination)
    this.enabled = true
    this.play('enable')
  }

  private unavailable() {
    this.enabled = false
    this.silence()
    syncSound()
    say('音频不可用，请检查浏览器声音权限', 3)
  }

  silence() {
    const ctx = this.context
    if (!ctx || !this.output) return
    const old = this.output
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.004)
    for (const source of this.playing) source.stop(ctx.currentTime + 0.025)
    this.playing.clear()
    setTimeout(() => old.disconnect(), 80)
    this.output = undefined
    if (this.enabled) {
      this.output = ctx.createGain()
      this.output.connect(ctx.destination)
    }
  }

  play(effect: Effect) {
    const ctx = this.context
    if (!this.enabled || !ctx || !this.output) return
    let sample = this.samples.get(effect)
    if (!sample) {
      sample = synthesize(ctx, effect)
      this.samples.set(effect, sample)
    }
    const source = ctx.createBufferSource()
    source.buffer = sample
    source.connect(this.output)
    this.playing.add(source)
    source.onended = () => this.playing.delete(source)
    source.start()
  }
}
