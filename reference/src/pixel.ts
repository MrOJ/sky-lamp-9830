const canvas = document.querySelector('canvas')!
const g = canvas.getContext('2d')!
const ink = '#151c40'
let W = 640,
  H = 360,
  offset = 0
function rect(x: number, y: number, w: number, h: number, color: string) {
  g.fillStyle = color
  g.fillRect(Math.floor(x), Math.floor(y), w, h)
}
function disc(x: number, y: number, radius: number, color: string) {
  for (let j = -radius; j <= radius; j++) {
    const half = Math.round(Math.sqrt(radius * radius - j * j))
    rect(x - half, y + j, half * 2 + 1, 1, color)
  }
}
function glow(x: number, y: number, r: number, rgb: string) {
  const paint = g.createRadialGradient(x, y, 0, x, y, r)
  paint.addColorStop(0, rgb)
  paint.addColorStop(1, rgb.slice(0, 7) + '00')
  g.fillStyle = paint
  g.fillRect(x - r, y - r, r * 2, r * 2)
}
function star(x: number, y: number, s: number, color: string) {
  rect(x - s, y, 2 * s + 1, 1, color)
  rect(x, y - s, 1, 2 * s + 1, color)
  if (s >= 3) rect(x - 1, y - 1, 3, 3, color)
}
function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
const hood = [
  '      #######     ',
  '     #wwwwwww##   ',
  '    #wwwwwwwbbw#  ',
  '   #wwwbbbbbbbbb# ',
  '   #wwb########## ',
  '  #wwb#nnnnnnnnn# ',
  '  #wwb#nnnannnan# ',
  '  #wwb#nnnannnan# ',
  '   #wb#nnnnnnnnn# ',
  '   ##bb#########  ',
  '    #rrrrrrrrr#   ',
  '   #y#oooooor#    ',
  '   #y#wwwwwwb##   ',
  '   ##bbwwwwwbw#   ',
  '    #bbbyybbb##   ',
  '     #########    ',
]
const wickSprite = [
  '      w    ',
  '     wy    ',
  '    wyy    ',
  '   wyyy y  ',
  '  wyywyyy  ',
  '  yywwwyyo ',
  ' oyywwwyyo ',
  ' oyywwwwyo ',
  '  oyyyyyo  ',
  '   ooooo   ',
  '    bbb    ',
]
const palette: Record<string, string> = {
  '#': '#121537',
  w: '#fff9df',
  b: '#96c4db',
  n: '#19224b',
  a: '#93fff0',
  y: '#ffce52',
  o: '#ff833d',
  r: '#f24544',
}
function sprite(rows: string[], x: number, y: number, scale: number) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] !== ' ') rect(x + i * scale, y + j * scale, scale, scale, palette[row[i]])
    }
  })
}
function courier(x: number, y: number, face: number, walking: boolean, air: boolean, t: number) {
  g.save()
  g.translate(Math.round(x), Math.round(y))
  g.scale(face, 1)
  const stride = air ? 2 : walking ? Math.round(2 * Math.sin(t * 22)) : 0
  rect(-5 - stride, -4, 4, 4, ink)
  rect(2 + stride, air ? -6 : -4, 4, 4, ink)
  if (!air && !walking && Math.sin(t * 3) > 0) g.translate(0, -1)
  for (let j = 0; j < 13; j++) {
    const dy = Math.round(1.5 * Math.sin(t * 7 - j * 0.45))
    rect(-4 - j, -9 + dy, 1, 4, '#932643')
    rect(-4 - j, -9 + dy, 1, 3, '#ff5441')
    rect(-4 - j, -9 + dy, 1, 1, '#ff9555')
  }
  sprite(hood, -9, -19, 1)
  g.restore()
}
function wick(x: number, y: number, t: number) {
  const bob = Math.round(Math.sin(t * 3) * 3)
  glow(x, y + bob, 32, '#ffad32ce')
  sprite(wickSprite, x - 11, y - 11 + bob, 2)
  for (let i = 0; i < 5; i++) {
    const angle = i * 1.26 + t
    star(x + Math.sin(angle) * 16, y + Math.cos(angle) * 14, (i % 2) + 1, '#ffeda1')
  }
}
function lamp(x: number, y: number, on: boolean) {
  const light = on ? '#fff69d' : '#90b4c8'
  rect(x - 7, y - 5, 15, 5, ink)
  rect(x - 5, y - 8, 11, 5, '#866080')
  rect(x - 3, y - 37, 7, 33, ink)
  rect(x - 1, y - 28, 2, 22, '#a37978')
  rect(x - 9, y - 46, 19, 21, ink)
  rect(x - 7, y - 43, 15, 15, on ? '#ff8e2b' : '#405783')
  rect(x - 5, y - 42, 11, 13, on ? '#ffd759' : '#263863')
  rect(x - 9, y - 27, 19, 2, '#c78356')
  for (let i = 0; i < 5; i++)
    rect(x - 12 + i * 2, y - 46 - i * 2, 25 - 4 * i, 2, i % 2 ? '#3b416f' : ink)
  rect(x - 1, y - 58, 3, 5, '#ffbc69')
  rect(x - 12, y - 46, 25, 1, '#f19963')
  if (on) glow(x, y - 36, 48, '#ffbc39bb')
  star(x, y - 36, 4, light)
  if (!on) {
    for (let i = 0; i < 3; i++) rect(x - 4 + i * 2, y - 68 + i * 2, 10 - i * 4, 2, '#fff3c7')
  }
}

function stardust(x: number, y: number, t: number) {
  y += Math.round(2 * Math.sin(t * 3 + x))
  glow(x, y, 18, '#7efeff8c')
  g.save()
  g.translate(x, y)
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2)
    for (let j = 0; j < 8; j++) {
      const width = Math.floor((7 - j) * 0.48)
      rect(-width - 1, j, width * 2 + 3, 1, '#24588b')
      rect(-width, j, width * 2 + 1, 1, '#70fff1')
    }
  }
  star(0, 0, 4, '#ffffff')
  g.restore()
  star(x + 9, y - 7, 1, '#bdfff8')
  star(x - 7, y + 6, 1, '#bdfff8')
}

function paperLantern(x: number, y: number, scale: number, t: number) {
  g.save()
  g.translate(Math.round(x), Math.round(y))
  g.scale(scale, scale)
  glow(0, 0, 21 + Math.sin(t * 3 + x) * 2, '#ffad4275')
  rect(-4, -7, 9, 14, '#c8494a')
  rect(-6, -5, 13, 10, '#ec6750')
  rect(-4, -5, 9, 10, '#ffab55')
  rect(-2, -5, 5, 10, '#ffdc77')
  rect(-3, -8, 7, 2, '#67354e')
  rect(-3, 6, 7, 2, '#67354e')
  rect(0, 8, 1, 4, '#fc9266')
  rect(-1, 11, 3, 3, '#ffc164')
  g.restore()
}

function bunting(x: number, y: number, t: number) {
  for (const pole of [x, x + 79]) {
    rect(pole - 2, y - 78, 4, 78, '#3e2540')
    rect(pole - 1, y - 78, 1, 78, '#a6564c')
    rect(pole - 3, y - 79, 6, 3, '#ffbf66')
    rect(pole - 3, y - 10, 6, 10, ink)
  }
  for (let i = 0; i <= 79; i++) {
    const height = y - 74 + Math.round(11 * Math.sin((i * Math.PI) / 79))
    rect(x + i, height, 1, 2, ink)
    if (i === 15 || i === 62) {
      rect(x + i, height, 1, 7, ink)
      paperLantern(x + i, height + 14, 1, t)
    } else if (i === 29 || i === 39 || i === 49) {
      for (let j = 0; j < 8; j++) {
        const half = Math.floor((7 - j) / 2)
        rect(x + i - half, height + 2 + j, 2 * half + 1, 1, i === 39 ? '#ffca66' : '#f36755')
      }
    }
  }
}
