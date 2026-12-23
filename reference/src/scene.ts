let backdrop = document.createElement('canvas')
function sky(stage: number) {
  const rand = random(850 + stage)
  const grad = g.createLinearGradient(0, 0, 0, H)
  const stops = stage
    ? ['#081538', '#1a397c', '#495caf', '#c27bc0', '#f0bca2']
    : ['#152253', '#304592', '#9666ba', '#fa9998', '#ffdaa2']
  stops.forEach((c, i) => grad.addColorStop(i / 4, c))
  g.fillStyle = grad
  g.fillRect(0, 0, W, H)
  for (let i = 0; i < W * 0.5; i++) {
    const x = rand() * W,
      y = rand() * H * 0.56
    star(x, y, i % 29 === 0 ? 2 : 0, i % 3 ? '#ffffff94' : '#fffbda')
  }
  const mx = Math.round(W * 0.69),
    my = Math.round(H * 0.28)
  const radius = Math.round(Math.min(W * 0.084, H * 0.089))
  glow(mx, my, radius * 3.8, '#ffd79f9c')
  disc(mx, my, radius + 3, '#ffe2b82d')
  disc(mx, my, radius, '#ffda9e')
  disc(mx - 1, my - 2, radius - 2, '#fff4cb')
  for (let i = 0; i < 13; i++) {
    const a = rand() * 6.28
    disc(
      mx + Math.cos(a) * radius * 0.73,
      my + Math.sin(a) * radius * 0.73,
      1 + Math.floor(rand() * 3),
      '#ffe8b6',
    )
  }
  // Cloud banks are built from stepped, overlapping silhouettes.
  function cloud(x: number, y: number, size: number, face: string, edge: string) {
    const lobes = Array.from({ length: 9 }, (_, i) => ({
      x: x + (i - 4) * size * 0.55,
      r: Math.max(2, Math.round(size * (0.3 + rand() * 0.33 + Math.sin(i * 0.4) * 0.48))),
    }))
    for (const dy of [0, 3]) {
      const c = dy ? face : edge
      for (const l of lobes) {
        for (let j = 0; j <= l.r; j += 2) {
          const half = Math.round(Math.sqrt(l.r * l.r - j * j))
          rect(l.x - half, y - j + dy, half * 2, 2, c)
        }
      }
      rect(x - size * 2.35, y + dy, Math.round(size * 4.7), 2, c)
    }
  }
  for (let i = 0; i < 24; i++) {
    const y = (0.32 + rand() * 0.31) * H
    rect(rand() * W, y, 8 + Math.floor(rand() * 45), 1, '#ffd1c16b')
  }
  cloud(W * 0.11, H * 0.42, 25, '#946dbb', '#f0a8bd')
  cloud(W * 0.85, H * 0.4, 21, '#a275be', '#ffc5bb')
  for (let layer = 0; layer < 3; layer++) {
    const y = H * (0.6 + layer * 0.13)
    for (let x = -35; x < W + 80; x += 70) {
      cloud(
        x,
        y + rand() * 23,
        22 + rand() * 19,
        ['#db87ae', '#a373b5', '#6a5a9c'][layer],
        ['#ffd2b2', '#ffb09e', '#de8db2'][layer],
      )
    }
    for (let x = -15; x < W + 20; x += 24 + rand() * 55) {
      const peak = Math.round(y - 8 + rand() * 56)
      const shade = ['#9b6aab', '#645493', '#393e78'][layer]
      const width = Math.floor(12 + rand() * 35)
      for (let j = 0; j < 100; j += 4) {
        const edge = Math.floor(j * 0.28 + rand() * 3)
        rect(x - edge, peak + j, width + 2 * edge, 4, shade)
      }
      for (let i = 0; i < 6; i++) pine(x + rand() * width, peak, 8 + rand() * 18, shade)
    }
  }
  const towers = [
    [W * 0.285, H * 0.54],
    [W * 0.93, H * 0.49],
  ]
  for (const [x, y] of towers) {
    for (let i = 0; i < 3; i++) {
      const w = 14 - 3 * i
      rect(x - w / 2, y - i * 12, w, 13, '#48437b')
      for (let j = 0; j < 4; j++)
        rect(x - w + j * 2, y - i * 12 - j * 2, w * 2 + 1 - j * 4, 2, '#48437b')
      for (let j = -1; j <= 1; j++) rect(x + j * 3, y - i * 12 + 3, 1, 4, '#ffd391')
    }
    rect(x, y - 40, 1, 16, '#454074')
    rect(x - 11, y + 11, 24, 20, '#48437b')
    for (let j = 0; j < H - y; j += 3) {
      const half = 19 + Math.round(j * 0.46 + rand() * 4)
      rect(x - half, y + 13 + j, half * 2, 3, '#55477f')
    }
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1
      pine(x + side * (14 + i * 3), y + 19 + i * 4, 13 + rand() * 12, '#55477f')
    }
    for (let i = 0; i < 4; i++) {
      rect(x - 9 + i * 5, y + 19 + rand() * 6, 2, 3, '#eba58e')
    }
  }
  const fog = g.createLinearGradient(0, H * 0.59, 0, H)
  fog.addColorStop(0, '#a67abc00')
  fog.addColorStop(0.58, '#8a72b6b0')
  fog.addColorStop(1, '#252c63')
  g.fillStyle = fog
  g.fillRect(0, 0, W, H)
  for (let x = -20; x < W + 50; x += 19) {
    const base = H - 10 + Math.sin(x * 0.024) * 8
    pine(x, base, 16 + rand() * 33, '#282f62')
    rect(x - 10, base - 1, 22, 34, '#282f62')
  }
  backdrop.width = W
  backdrop.height = H
  backdrop.getContext('2d')!.drawImage(canvas, 0, 0)
}
function pine(x: number, y: number, h: number, c: string) {
  rect(x - 1, y - h * 0.65, 3, Math.ceil(h * 0.7), c)
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < h * 0.41; i += 2) {
      const w = Math.round(i * (0.3 + j * 0.1))
      rect(x - w, y - h + j * h * 0.23 + i, 2 * w + 1, 2, c)
    }
  }
}
function island(p: Island, x: number, id: number) {
  const y = p.y
  const rand = random(8 + id)
  if (p.swing) {
    const center = Math.round(x + p.w / 2)
    glow(center, y + 16, 22, '#4debf9aa')
    rect(x, y, p.w, 11, ink)
    rect(x + 6, y + 11, p.w - 12, 4, '#324575')
    rect(x + 13, y + 15, p.w - 26, 2, '#7afff0')
    for (let i = 0; i < p.w - 4; i += 8) rect(x + 2 + i, y + 3, 6, 5, '#4f6393')
    rect(x, y, p.w, 2, '#a1fff9')
    star(center, y + 7, 4, '#92fff1')
    return
  }
  // Irregular slate columns and vines hang underneath the grass.
  for (let i = 0; i < p.w; i += 7) {
    const w = Math.min(7, p.w - i)
    const depth = Math.round(20 + Math.sin((Math.PI * i) / p.w) * 47 + rand() * 30)
    rect(x + i, y, w, depth, ink)
    rect(x + i, y + 7, w, Math.floor(depth * 0.62), rand() > 0.5 ? '#313566' : '#272956')
    rect(x + i, y + 7, w, Math.floor(rand() * 19) + 4, '#424478')
    if (rand() > 0.42) {
      const len = 10 + rand() * 28
      rect(x + i, y + 2, 1, Math.round(len), '#287e78')
      for (let j = 7; j < len; j += 4) rect(x + i + (j % 8 === 3 ? -2 : 0), y + j, 3, 2, '#309589')
    }
  }
  rect(x, y, p.w, 5, '#22696c')
  for (let i = 0; i < p.w; i += 3) {
    const w = Math.min(3, p.w - i)
    rect(x + i, y, w, Math.floor(rand() * 5) + 2, '#35a083')
    rect(x + i, y - 1, w, 2, '#86e4a2')
    if (rand() > 0.35) rect(x + i, y - rand() * 4, 1, 4, '#6bcf94')
    if (rand() > 0.77) {
      rect(x + i, y - 5, 1, 5, '#47aa89')
      rect(x + i - 1, y - 6, 3, 2, rand() > 0.5 ? '#fff08e' : '#ff91ab')
    }
  }
}
function gate(x: number, y: number, open: boolean, t: number) {
  if (open) glow(x, y - 28, 54, '#79ffe6be')
  for (const dx of [-17, 13]) {
    rect(x + dx - 2, y - 54, 8, 54, ink)
    rect(x + dx, y - 51, 4, 49, '#b64842')
    rect(x + dx, y - 51, 1, 46, '#ff8753')
    rect(x + dx - 3, y - 8, 10, 8, ink)
  }
  rect(x - 23, y - 45, 47, 4, '#8b3340')
  rect(x - 26, y - 55, 53, 6, ink)
  rect(x - 25, y - 55, 51, 2, '#ff9759')
  rect(x - 29, y - 59, 6, 5, ink)
  rect(x + 24, y - 59, 6, 5, ink)
  if (open) {
    for (let i = 0; i < 3; i++) {
      const xx = x - 6 + i * 6 + Math.round(Math.sin(t * 4) * 2)
      for (let j = -4; j <= 4; j++) rect(xx - Math.abs(j), y - 23 + j, 2, 1, '#f1ffce')
    }
  } else {
    rect(x - 4, y - 30, 9, 11, ink)
    rect(x - 2, y - 28, 5, 5, '#a67ab4')
    rect(x - 6, y - 24, 13, 9, '#ffca60')
    rect(x - 1, y - 21, 3, 4, ink)
  }
}
function paint(run: Run, cam: number, t: number, walking: boolean) {
  g.drawImage(backdrop, 0, 0)
  const lanterns = run.won ? 28 : 4 + run.lit * 3
  for (let i = 0; i < lanterns; i++) {
    const speed = run.won ? 18 : 3
    const y = H * 0.72 - ((i * 117 + t * speed) % (H * 0.72 + 20))
    const x = ((W * 3 + i * 157 + Math.sin(t * 0.45 + i) * 8 - cam * 0.18) % (W + 36)) - 18
    paperLantern(x, y, run.won ? 0.8 + (i % 3) * 0.3 : 0.4 + (i % 3) * 0.12, t)
  }
  for (let i = 0; i < 23; i++) {
    const x = ((i * 153 + t * 4) % (W + 30)) - 15
    const y = H * 0.12 + ((i * 47) % Math.round(H * 0.48))
    star(x, y, Math.sin(i + t * 2) > 0.7 ? 2 : 0, '#fff4d8')
  }
  for (let i = 0; i < 2; i++) {
    const drift = (t * 73 + i * 570) % 1150
    for (let j = 0; j < 26; j++)
      rect(W * 0.84 - drift + j * 2, drift * 0.43 + i * 22 - j * 0.86, 2, 1, '#ffe2be96')
  }
  g.save()
  g.translate(-Math.round(cam), offset)
  run.map.platforms.forEach((p, id) => {
    const x = Math.round(leftAt(p, run.time))
    if (x > cam + W + 40 || x + p.w < cam - 40) return
    if (id === 0 || p.exit) {
      const start = id === 0 ? 0 : x + p.w - 50
      for (let i = 0; i < 4; i++)
        pine(start + i * 13, p.y, 48 + Math.sin(i * 9) * 23, i % 2 ? '#225069' : '#172e53')
      for (let i = 0; i < 6; i++) rect(start + 7 * i, p.y - 17, 3, 17, '#38315c')
      rect(start, p.y - 14, 38, 3, '#69476a')
    }
    if (!id) {
      bunting(8, p.y, t)
      rect(110, p.y - 29, 4, 29, ink)
      rect(98, p.y - 29, 26, 15, ink)
      rect(100, p.y - 27, 22, 11, '#b65c3e')
      rect(102, p.y - 23, 14, 3, '#ffe5a3')
      for (let i = -4; i <= 4; i++) rect(117 - Math.abs(i), p.y - 22 + i, 2, 1, '#ffe5a3')
    }
    if (p.swing) {
      for (let j = -p.swing; j <= p.swing; j += 6) rect(p.x + p.w / 2 + j, p.y + 5, 2, 2, '#c8fff6')
    }
    island(p, x, id)
    if (p.wick && !run.collected.has(id)) wick(p.wick, p.y - 23, t)
    if (p.lamp) {
      lamp(p.lamp, p.y, run.active.has(id))
      if (run.active.has(id)) {
        for (let i = 0; i < 7; i++) {
          const age = (t * 15 + i * 6) % 42
          star(p.lamp + Math.sin(i * 22 + t * 2) * 10, p.y - 39 - age, age < 20 ? 1 : 0, '#fff7a6')
        }
      }
    }
    if (p.exit) gate(p.exit, p.y, run.lit >= run.map.quota, t)
  })
  run.map.stars.forEach((point, index) => {
    if (!run.stars.has(index)) stardust(point.x, point.y, t)
  })
  if (run.pocket) {
    const x = run.x - run.facing * 17
    const y = run.y - 20 + Math.sin(t * 5) * 2
    glow(x, y, 13, '#ffb33ec9')
    star(x, y, 3, '#ffef93')
  }
  courier(run.x, run.y, run.facing, walking, run.ground < 0, t)
  for (let i = 0; i < 40; i++) {
    const x = (i * 179 + t * 4) % run.map.width
    const y = 210 + Math.sin(t + i) * 12 + ((i * 43) % 100)
    if (Math.sin(i * 17 + t) > 0) rect(x, y, 1, 1, '#fff998')
  }
  g.restore()
}
