"use strict";
const step = 1 / 120;
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
function leftAt(p, time) {
    return p.swing ? p.x - p.swing * Math.cos((2 * Math.PI * time) / p.period) : p.x;
}
function lands(x, from, to, p, time) {
    const left = leftAt(p, time);
    return from <= p.y && to >= p.y && to > from && x + 5 > left && x - 5 < left + p.w;
}
class Run {
    stage = 0;
    time = 0;
    x = 65;
    y = levels[0].platforms[0].y;
    vy = 0;
    facing = 1;
    ground = 0;
    checkpoint = 0;
    falls = 0;
    pocket = 0;
    lit = 0;
    stars = new Set();
    previousStars = 0;
    stride = 0;
    get totalStars() {
        return this.previousStars + this.stars.size;
    }
    collected = new Set();
    active = new Set();
    grace = 0;
    buffer = 0;
    won = false;
    locked = false;
    cue = () => { };
    get map() {
        return levels[this.stage];
    }
    spawn() {
        this.ground = this.checkpoint;
        const p = this.map.platforms[this.ground];
        this.x = p.lamp ?? 65;
        this.y = p.y;
        this.vy = this.buffer = this.grace = 0;
        this.locked = false;
    }
    interact() {
        const p = this.map.platforms[this.ground];
        const close = (point) => point !== undefined && Math.abs(point - this.x) <= 17;
        if (close(p.wick) && !this.collected.has(this.ground)) {
            this.collected.add(this.ground);
            this.pocket++;
            this.cue('wick');
        }
        if (close(p.lamp) && this.pocket && !this.active.has(this.ground)) {
            this.active.add(this.ground);
            this.lit++;
            this.pocket--;
            this.checkpoint = this.ground;
            this.cue('lamp');
        }
        if (!close(p.exit)) {
            this.locked = false;
            return;
        }
        if (this.lit < this.map.quota) {
            if (!this.locked)
                this.cue('locked');
            this.locked = true;
        }
        else if (this.stage === levels.length - 1) {
            this.won = true;
            this.cue('won');
        }
        else {
            this.previousStars += this.stars.size;
            this.stars.clear();
            this.stage++;
            this.active.clear();
            this.collected.clear();
            this.checkpoint = this.time = 0;
            this.spawn();
            this.cue('next');
        }
    }
    tick(direction, jump) {
        if (this.won)
            return;
        const tiles = this.map.platforms;
        const support = tiles[this.ground];
        const before = this.time;
        this.time += step;
        if (support) {
            this.x += leftAt(support, this.time) - leftAt(support, before);
            this.grace = 0.085;
        }
        else
            this.grace -= step;
        this.buffer = jump ? 0.11 : this.buffer - step;
        if (this.buffer > 0 && this.grace > 0) {
            this.vy = -278;
            this.buffer = this.grace = 0;
            this.cue('jump');
        }
        if (direction)
            this.facing = direction;
        this.x = clamp(this.x + direction * 120 * step, 8, this.map.width - 8);
        const previous = this.y;
        this.vy += 615 * step;
        this.y += this.vy * step;
        this.map.stars.forEach((point, index) => {
            if (!this.stars.has(index) && Math.hypot(point.x - this.x, point.y - this.y + 10) <= 12) {
                this.stars.add(index);
                this.cue('star');
            }
        });
        this.ground = tiles.findIndex((p) => lands(this.x, previous, this.y, p, this.time));
        if (this.ground >= 0) {
            this.y = tiles[this.ground].y;
            this.vy = 0;
            if (!support) {
                this.stride = 0;
                this.cue(tiles[this.ground].swing ? 'board' : 'land');
            }
            else if (direction) {
                this.stride += step;
                if (this.stride >= 0.23) {
                    this.stride = 0;
                    this.cue('step');
                }
            }
            this.interact();
        }
        else if (this.y > 364) {
            this.falls++;
            this.spawn();
            this.cue('fall');
        }
    }
}
const canvas = document.querySelector('canvas');
const g = canvas.getContext('2d');
const ink = '#151c40';
let W = 640, H = 360, offset = 0;
function rect(x, y, w, h, color) {
    g.fillStyle = color;
    g.fillRect(Math.floor(x), Math.floor(y), w, h);
}
function disc(x, y, radius, color) {
    for (let j = -radius; j <= radius; j++) {
        const half = Math.round(Math.sqrt(radius * radius - j * j));
        rect(x - half, y + j, half * 2 + 1, 1, color);
    }
}
function glow(x, y, r, rgb) {
    const paint = g.createRadialGradient(x, y, 0, x, y, r);
    paint.addColorStop(0, rgb);
    paint.addColorStop(1, rgb.slice(0, 7) + '00');
    g.fillStyle = paint;
    g.fillRect(x - r, y - r, r * 2, r * 2);
}
function star(x, y, s, color) {
    rect(x - s, y, 2 * s + 1, 1, color);
    rect(x, y - s, 1, 2 * s + 1, color);
    if (s >= 3)
        rect(x - 1, y - 1, 3, 3, color);
}
function random(seed) {
    return () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    };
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
];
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
];
const palette = {
    '#': '#121537',
    w: '#fff9df',
    b: '#96c4db',
    n: '#19224b',
    a: '#93fff0',
    y: '#ffce52',
    o: '#ff833d',
    r: '#f24544',
};
function sprite(rows, x, y, scale) {
    rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
            if (row[i] !== ' ')
                rect(x + i * scale, y + j * scale, scale, scale, palette[row[i]]);
        }
    });
}
function courier(x, y, face, walking, air, t) {
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.scale(face, 1);
    const stride = air ? 2 : walking ? Math.round(2 * Math.sin(t * 22)) : 0;
    rect(-5 - stride, -4, 4, 4, ink);
    rect(2 + stride, air ? -6 : -4, 4, 4, ink);
    if (!air && !walking && Math.sin(t * 3) > 0)
        g.translate(0, -1);
    for (let j = 0; j < 13; j++) {
        const dy = Math.round(1.5 * Math.sin(t * 7 - j * 0.45));
        rect(-4 - j, -9 + dy, 1, 4, '#932643');
        rect(-4 - j, -9 + dy, 1, 3, '#ff5441');
        rect(-4 - j, -9 + dy, 1, 1, '#ff9555');
    }
    sprite(hood, -9, -19, 1);
    g.restore();
}
function wick(x, y, t) {
    const bob = Math.round(Math.sin(t * 3) * 3);
    glow(x, y + bob, 32, '#ffad32ce');
    sprite(wickSprite, x - 11, y - 11 + bob, 2);
    for (let i = 0; i < 5; i++) {
        const angle = i * 1.26 + t;
        star(x + Math.sin(angle) * 16, y + Math.cos(angle) * 14, (i % 2) + 1, '#ffeda1');
    }
}
function lamp(x, y, on) {
    const light = on ? '#fff69d' : '#90b4c8';
    rect(x - 7, y - 5, 15, 5, ink);
    rect(x - 5, y - 8, 11, 5, '#866080');
    rect(x - 3, y - 37, 7, 33, ink);
    rect(x - 1, y - 28, 2, 22, '#a37978');
    rect(x - 9, y - 46, 19, 21, ink);
    rect(x - 7, y - 43, 15, 15, on ? '#ff8e2b' : '#405783');
    rect(x - 5, y - 42, 11, 13, on ? '#ffd759' : '#263863');
    rect(x - 9, y - 27, 19, 2, '#c78356');
    for (let i = 0; i < 5; i++)
        rect(x - 12 + i * 2, y - 46 - i * 2, 25 - 4 * i, 2, i % 2 ? '#3b416f' : ink);
    rect(x - 1, y - 58, 3, 5, '#ffbc69');
    rect(x - 12, y - 46, 25, 1, '#f19963');
    if (on)
        glow(x, y - 36, 48, '#ffbc39bb');
    star(x, y - 36, 4, light);
    if (!on) {
        for (let i = 0; i < 3; i++)
            rect(x - 4 + i * 2, y - 68 + i * 2, 10 - i * 4, 2, '#fff3c7');
    }
}
function stardust(x, y, t) {
    y += Math.round(2 * Math.sin(t * 3 + x));
    glow(x, y, 18, '#7efeff8c');
    g.save();
    g.translate(x, y);
    for (let i = 0; i < 4; i++) {
        g.rotate(Math.PI / 2);
        for (let j = 0; j < 8; j++) {
            const width = Math.floor((7 - j) * 0.48);
            rect(-width - 1, j, width * 2 + 3, 1, '#24588b');
            rect(-width, j, width * 2 + 1, 1, '#70fff1');
        }
    }
    star(0, 0, 4, '#ffffff');
    g.restore();
    star(x + 9, y - 7, 1, '#bdfff8');
    star(x - 7, y + 6, 1, '#bdfff8');
}
function paperLantern(x, y, scale, t) {
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.scale(scale, scale);
    glow(0, 0, 21 + Math.sin(t * 3 + x) * 2, '#ffad4275');
    rect(-4, -7, 9, 14, '#c8494a');
    rect(-6, -5, 13, 10, '#ec6750');
    rect(-4, -5, 9, 10, '#ffab55');
    rect(-2, -5, 5, 10, '#ffdc77');
    rect(-3, -8, 7, 2, '#67354e');
    rect(-3, 6, 7, 2, '#67354e');
    rect(0, 8, 1, 4, '#fc9266');
    rect(-1, 11, 3, 3, '#ffc164');
    g.restore();
}
function bunting(x, y, t) {
    for (const pole of [x, x + 79]) {
        rect(pole - 2, y - 78, 4, 78, '#3e2540');
        rect(pole - 1, y - 78, 1, 78, '#a6564c');
        rect(pole - 3, y - 79, 6, 3, '#ffbf66');
        rect(pole - 3, y - 10, 6, 10, ink);
    }
    for (let i = 0; i <= 79; i++) {
        const height = y - 74 + Math.round(11 * Math.sin((i * Math.PI) / 79));
        rect(x + i, height, 1, 2, ink);
        if (i === 15 || i === 62) {
            rect(x + i, height, 1, 7, ink);
            paperLantern(x + i, height + 14, 1, t);
        }
        else if (i === 29 || i === 39 || i === 49) {
            for (let j = 0; j < 8; j++) {
                const half = Math.floor((7 - j) / 2);
                rect(x + i - half, height + 2 + j, 2 * half + 1, 1, i === 39 ? '#ffca66' : '#f36755');
            }
        }
    }
}
let backdrop = document.createElement('canvas');
function sky(stage) {
    const rand = random(850 + stage);
    const grad = g.createLinearGradient(0, 0, 0, H);
    const stops = stage
        ? ['#081538', '#1a397c', '#495caf', '#c27bc0', '#f0bca2']
        : ['#152253', '#304592', '#9666ba', '#fa9998', '#ffdaa2'];
    stops.forEach((c, i) => grad.addColorStop(i / 4, c));
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < W * 0.5; i++) {
        const x = rand() * W, y = rand() * H * 0.56;
        star(x, y, i % 29 === 0 ? 2 : 0, i % 3 ? '#ffffff94' : '#fffbda');
    }
    const mx = Math.round(W * 0.69), my = Math.round(H * 0.28);
    const radius = Math.round(Math.min(W * 0.084, H * 0.089));
    glow(mx, my, radius * 3.8, '#ffd79f9c');
    disc(mx, my, radius + 3, '#ffe2b82d');
    disc(mx, my, radius, '#ffda9e');
    disc(mx - 1, my - 2, radius - 2, '#fff4cb');
    for (let i = 0; i < 13; i++) {
        const a = rand() * 6.28;
        disc(mx + Math.cos(a) * radius * 0.73, my + Math.sin(a) * radius * 0.73, 1 + Math.floor(rand() * 3), '#ffe8b6');
    }
    // Cloud banks are built from stepped, overlapping silhouettes.
    function cloud(x, y, size, face, edge) {
        const lobes = Array.from({ length: 9 }, (_, i) => ({
            x: x + (i - 4) * size * 0.55,
            r: Math.max(2, Math.round(size * (0.3 + rand() * 0.33 + Math.sin(i * 0.4) * 0.48))),
        }));
        for (const dy of [0, 3]) {
            const c = dy ? face : edge;
            for (const l of lobes) {
                for (let j = 0; j <= l.r; j += 2) {
                    const half = Math.round(Math.sqrt(l.r * l.r - j * j));
                    rect(l.x - half, y - j + dy, half * 2, 2, c);
                }
            }
            rect(x - size * 2.35, y + dy, Math.round(size * 4.7), 2, c);
        }
    }
    for (let i = 0; i < 24; i++) {
        const y = (0.32 + rand() * 0.31) * H;
        rect(rand() * W, y, 8 + Math.floor(rand() * 45), 1, '#ffd1c16b');
    }
    cloud(W * 0.11, H * 0.42, 25, '#946dbb', '#f0a8bd');
    cloud(W * 0.85, H * 0.4, 21, '#a275be', '#ffc5bb');
    for (let layer = 0; layer < 3; layer++) {
        const y = H * (0.6 + layer * 0.13);
        for (let x = -35; x < W + 80; x += 70) {
            cloud(x, y + rand() * 23, 22 + rand() * 19, ['#db87ae', '#a373b5', '#6a5a9c'][layer], ['#ffd2b2', '#ffb09e', '#de8db2'][layer]);
        }
        for (let x = -15; x < W + 20; x += 24 + rand() * 55) {
            const peak = Math.round(y - 8 + rand() * 56);
            const shade = ['#9b6aab', '#645493', '#393e78'][layer];
            const width = Math.floor(12 + rand() * 35);
            for (let j = 0; j < 100; j += 4) {
                const edge = Math.floor(j * 0.28 + rand() * 3);
                rect(x - edge, peak + j, width + 2 * edge, 4, shade);
            }
            for (let i = 0; i < 6; i++)
                pine(x + rand() * width, peak, 8 + rand() * 18, shade);
        }
    }
    const towers = [
        [W * 0.285, H * 0.54],
        [W * 0.93, H * 0.49],
    ];
    for (const [x, y] of towers) {
        for (let i = 0; i < 3; i++) {
            const w = 14 - 3 * i;
            rect(x - w / 2, y - i * 12, w, 13, '#48437b');
            for (let j = 0; j < 4; j++)
                rect(x - w + j * 2, y - i * 12 - j * 2, w * 2 + 1 - j * 4, 2, '#48437b');
            for (let j = -1; j <= 1; j++)
                rect(x + j * 3, y - i * 12 + 3, 1, 4, '#ffd391');
        }
        rect(x, y - 40, 1, 16, '#454074');
        rect(x - 11, y + 11, 24, 20, '#48437b');
        for (let j = 0; j < H - y; j += 3) {
            const half = 19 + Math.round(j * 0.46 + rand() * 4);
            rect(x - half, y + 13 + j, half * 2, 3, '#55477f');
        }
        for (let i = 0; i < 6; i++) {
            const side = i % 2 ? 1 : -1;
            pine(x + side * (14 + i * 3), y + 19 + i * 4, 13 + rand() * 12, '#55477f');
        }
        for (let i = 0; i < 4; i++) {
            rect(x - 9 + i * 5, y + 19 + rand() * 6, 2, 3, '#eba58e');
        }
    }
    const fog = g.createLinearGradient(0, H * 0.59, 0, H);
    fog.addColorStop(0, '#a67abc00');
    fog.addColorStop(0.58, '#8a72b6b0');
    fog.addColorStop(1, '#252c63');
    g.fillStyle = fog;
    g.fillRect(0, 0, W, H);
    for (let x = -20; x < W + 50; x += 19) {
        const base = H - 10 + Math.sin(x * 0.024) * 8;
        pine(x, base, 16 + rand() * 33, '#282f62');
        rect(x - 10, base - 1, 22, 34, '#282f62');
    }
    backdrop.width = W;
    backdrop.height = H;
    backdrop.getContext('2d').drawImage(canvas, 0, 0);
}
function pine(x, y, h, c) {
    rect(x - 1, y - h * 0.65, 3, Math.ceil(h * 0.7), c);
    for (let j = 0; j < 3; j++) {
        for (let i = 0; i < h * 0.41; i += 2) {
            const w = Math.round(i * (0.3 + j * 0.1));
            rect(x - w, y - h + j * h * 0.23 + i, 2 * w + 1, 2, c);
        }
    }
}
function island(p, x, id) {
    const y = p.y;
    const rand = random(8 + id);
    if (p.swing) {
        const center = Math.round(x + p.w / 2);
        glow(center, y + 16, 22, '#4debf9aa');
        rect(x, y, p.w, 11, ink);
        rect(x + 6, y + 11, p.w - 12, 4, '#324575');
        rect(x + 13, y + 15, p.w - 26, 2, '#7afff0');
        for (let i = 0; i < p.w - 4; i += 8)
            rect(x + 2 + i, y + 3, 6, 5, '#4f6393');
        rect(x, y, p.w, 2, '#a1fff9');
        star(center, y + 7, 4, '#92fff1');
        return;
    }
    // Irregular slate columns and vines hang underneath the grass.
    for (let i = 0; i < p.w; i += 7) {
        const w = Math.min(7, p.w - i);
        const depth = Math.round(20 + Math.sin((Math.PI * i) / p.w) * 47 + rand() * 30);
        rect(x + i, y, w, depth, ink);
        rect(x + i, y + 7, w, Math.floor(depth * 0.62), rand() > 0.5 ? '#313566' : '#272956');
        rect(x + i, y + 7, w, Math.floor(rand() * 19) + 4, '#424478');
        if (rand() > 0.42) {
            const len = 10 + rand() * 28;
            rect(x + i, y + 2, 1, Math.round(len), '#287e78');
            for (let j = 7; j < len; j += 4)
                rect(x + i + (j % 8 === 3 ? -2 : 0), y + j, 3, 2, '#309589');
        }
    }
    rect(x, y, p.w, 5, '#22696c');
    for (let i = 0; i < p.w; i += 3) {
        const w = Math.min(3, p.w - i);
        rect(x + i, y, w, Math.floor(rand() * 5) + 2, '#35a083');
        rect(x + i, y - 1, w, 2, '#86e4a2');
        if (rand() > 0.35)
            rect(x + i, y - rand() * 4, 1, 4, '#6bcf94');
        if (rand() > 0.77) {
            rect(x + i, y - 5, 1, 5, '#47aa89');
            rect(x + i - 1, y - 6, 3, 2, rand() > 0.5 ? '#fff08e' : '#ff91ab');
        }
    }
}
function gate(x, y, open, t) {
    if (open)
        glow(x, y - 28, 54, '#79ffe6be');
    for (const dx of [-17, 13]) {
        rect(x + dx - 2, y - 54, 8, 54, ink);
        rect(x + dx, y - 51, 4, 49, '#b64842');
        rect(x + dx, y - 51, 1, 46, '#ff8753');
        rect(x + dx - 3, y - 8, 10, 8, ink);
    }
    rect(x - 23, y - 45, 47, 4, '#8b3340');
    rect(x - 26, y - 55, 53, 6, ink);
    rect(x - 25, y - 55, 51, 2, '#ff9759');
    rect(x - 29, y - 59, 6, 5, ink);
    rect(x + 24, y - 59, 6, 5, ink);
    if (open) {
        for (let i = 0; i < 3; i++) {
            const xx = x - 6 + i * 6 + Math.round(Math.sin(t * 4) * 2);
            for (let j = -4; j <= 4; j++)
                rect(xx - Math.abs(j), y - 23 + j, 2, 1, '#f1ffce');
        }
    }
    else {
        rect(x - 4, y - 30, 9, 11, ink);
        rect(x - 2, y - 28, 5, 5, '#a67ab4');
        rect(x - 6, y - 24, 13, 9, '#ffca60');
        rect(x - 1, y - 21, 3, 4, ink);
    }
}
function paint(run, cam, t, walking) {
    g.drawImage(backdrop, 0, 0);
    const lanterns = run.won ? 28 : 4 + run.lit * 3;
    for (let i = 0; i < lanterns; i++) {
        const speed = run.won ? 18 : 3;
        const y = H * 0.72 - ((i * 117 + t * speed) % (H * 0.72 + 20));
        const x = ((W * 3 + i * 157 + Math.sin(t * 0.45 + i) * 8 - cam * 0.18) % (W + 36)) - 18;
        paperLantern(x, y, run.won ? 0.8 + (i % 3) * 0.3 : 0.4 + (i % 3) * 0.12, t);
    }
    for (let i = 0; i < 23; i++) {
        const x = ((i * 153 + t * 4) % (W + 30)) - 15;
        const y = H * 0.12 + ((i * 47) % Math.round(H * 0.48));
        star(x, y, Math.sin(i + t * 2) > 0.7 ? 2 : 0, '#fff4d8');
    }
    for (let i = 0; i < 2; i++) {
        const drift = (t * 73 + i * 570) % 1150;
        for (let j = 0; j < 26; j++)
            rect(W * 0.84 - drift + j * 2, drift * 0.43 + i * 22 - j * 0.86, 2, 1, '#ffe2be96');
    }
    g.save();
    g.translate(-Math.round(cam), offset);
    run.map.platforms.forEach((p, id) => {
        const x = Math.round(leftAt(p, run.time));
        if (x > cam + W + 40 || x + p.w < cam - 40)
            return;
        if (id === 0 || p.exit) {
            const start = id === 0 ? 0 : x + p.w - 50;
            for (let i = 0; i < 4; i++)
                pine(start + i * 13, p.y, 48 + Math.sin(i * 9) * 23, i % 2 ? '#225069' : '#172e53');
            for (let i = 0; i < 6; i++)
                rect(start + 7 * i, p.y - 17, 3, 17, '#38315c');
            rect(start, p.y - 14, 38, 3, '#69476a');
        }
        if (!id) {
            bunting(8, p.y, t);
            rect(110, p.y - 29, 4, 29, ink);
            rect(98, p.y - 29, 26, 15, ink);
            rect(100, p.y - 27, 22, 11, '#b65c3e');
            rect(102, p.y - 23, 14, 3, '#ffe5a3');
            for (let i = -4; i <= 4; i++)
                rect(117 - Math.abs(i), p.y - 22 + i, 2, 1, '#ffe5a3');
        }
        if (p.swing) {
            for (let j = -p.swing; j <= p.swing; j += 6)
                rect(p.x + p.w / 2 + j, p.y + 5, 2, 2, '#c8fff6');
        }
        island(p, x, id);
        if (p.wick && !run.collected.has(id))
            wick(p.wick, p.y - 23, t);
        if (p.lamp) {
            lamp(p.lamp, p.y, run.active.has(id));
            if (run.active.has(id)) {
                for (let i = 0; i < 7; i++) {
                    const age = (t * 15 + i * 6) % 42;
                    star(p.lamp + Math.sin(i * 22 + t * 2) * 10, p.y - 39 - age, age < 20 ? 1 : 0, '#fff7a6');
                }
            }
        }
        if (p.exit)
            gate(p.exit, p.y, run.lit >= run.map.quota, t);
    });
    run.map.stars.forEach((point, index) => {
        if (!run.stars.has(index))
            stardust(point.x, point.y, t);
    });
    if (run.pocket) {
        const x = run.x - run.facing * 17;
        const y = run.y - 20 + Math.sin(t * 5) * 2;
        glow(x, y, 13, '#ffb33ec9');
        star(x, y, 3, '#ffef93');
    }
    courier(run.x, run.y, run.facing, walking, run.ground < 0, t);
    for (let i = 0; i < 40; i++) {
        const x = (i * 179 + t * 4) % run.map.width;
        const y = 210 + Math.sin(t + i) * 12 + ((i * 43) % 100);
        if (Math.sin(i * 17 + t) > 0)
            rect(x, y, 1, 1, '#fff998');
    }
    g.restore();
}
// All pitches are in Hz. Short envelopes and quiet partials keep pickups audible over footsteps.
function voices(effect) {
    const bell = (pitch, delay = 0, length = 0.62, volume = 0.16) => ({
        pitch,
        delay,
        length,
        volume,
        texture: 'bell',
    });
    const glide = (pitch, end, length, volume, delay = 0) => ({
        pitch,
        end,
        delay,
        length,
        volume,
        texture: 'reed',
    });
    const wood = (pitch, volume) => ({
        pitch,
        end: pitch * 0.55,
        delay: 0,
        length: 0.115,
        volume,
        texture: 'wood',
    });
    const air = (length, volume) => ({
        pitch: 0,
        delay: 0,
        length,
        volume,
        texture: 'air',
    });
    const melody = (notes, gap) => notes.map((note, i) => bell(note, i * gap));
    switch (effect) {
        case 'step':
            return [wood(208, 0.044), air(0.055, 0.045)];
        case 'jump':
            return [glide(285, 745, 0.21, 0.16), air(0.14, 0.04)];
        case 'land':
            return [wood(154, 0.17), air(0.155, 0.1)];
        case 'board':
            return [wood(240, 0.12), bell(587, 0.02, 0.42), bell(880, 0.07, 0.32, 0.07)];
        case 'star':
            return [bell(1318, 0, 0.29, 0.105), bell(1760, 0.066, 0.32, 0.085)];
        case 'wick':
            return [glide(510, 880, 0.14, 0.11), ...melody([784, 1175], 0.095)];
        case 'lamp':
            return [bell(262, 0, 1.42, 0.21), ...melody([523, 659, 784, 1047], 0.109)];
        case 'fall':
            return [glide(387, 117, 0.39, 0.145), bell(392, 0.31, 0.48, 0.11)];
        case 'locked':
            return [wood(176, 0.17), glide(262, 193, 0.19, 0.12, 0.1)];
        case 'next':
            return melody([392, 587, 784, 880], 0.128);
        case 'won':
            return [
                bell(262, 0, 1.6),
                ...melody([523, 659, 784, 1047, 880, 1175, 1318], 0.16),
                bell(523, 1.16, 1.5),
                bell(1568, 1.16, 1.56, 0.11),
            ];
        case 'enable':
            return melody([659, 988], 0.08);
        case 'pause':
            return [glide(440, 330, 0.15, 0.09)];
        case 'resume':
            return [glide(330, 440, 0.15, 0.09)];
    }
}
function synthesize(ctx, effect) {
    const notes = voices(effect);
    const rate = ctx.sampleRate;
    const duration = Math.max(...notes.map((n) => n.delay + n.length));
    const buffer = ctx.createBuffer(1, Math.ceil(duration * rate), rate);
    const samples = buffer.getChannelData(0);
    const noise = random(73);
    for (const note of notes) {
        const start = Math.floor(note.delay * rate);
        let phase = 0;
        let wind = 0;
        for (let i = 0; i < Math.floor(note.length * rate); i++) {
            const t = i / rate;
            const u = t / note.length;
            const attack = Math.min(1, t / 0.005);
            const envelope = attack * Math.exp(-4.5 * u) * Math.min(1, (1 - u) * 15);
            const pitch = note.pitch + ((note.end ?? note.pitch) - note.pitch) * u;
            phase += (pitch * 2 * Math.PI) / rate;
            let wave = Math.sin(phase);
            switch (note.texture) {
                case 'air':
                    wind = 0.74 * wind + 0.26 * (noise() * 2 - 1);
                    wave = wind;
                    break;
                case 'bell':
                    wave +=
                        0.33 * Math.sin(phase * 2.006) * Math.exp(-7 * u) +
                            0.12 * Math.sin(phase * 3.97) * Math.exp(-18 * u);
                    break;
                case 'wood':
                    wave += 0.3 * Math.sin(phase * 2.8);
                    break;
                case 'reed':
                    wave += 0.16 * Math.sin(phase * 3);
            }
            samples[start + i] += wave * envelope * note.volume;
        }
    }
    return buffer;
}
class Soundscape {
    context;
    output;
    samples = new Map();
    playing = new Set();
    enabled = false;
    toggle() {
        if (this.enabled) {
            this.enabled = false;
            this.silence();
            return;
        }
        if (!this.context)
            this.context = new AudioContext();
        const ctx = this.context;
        void ctx.resume().catch(() => this.unavailable());
        this.output = ctx.createGain();
        this.output.connect(ctx.destination);
        this.enabled = true;
        this.play('enable');
    }
    unavailable() {
        this.enabled = false;
        this.silence();
        syncSound();
        say('音频不可用，请检查浏览器声音权限', 3);
    }
    silence() {
        const ctx = this.context;
        if (!ctx || !this.output)
            return;
        const old = this.output;
        old.gain.setTargetAtTime(0, ctx.currentTime, 0.004);
        for (const source of this.playing)
            source.stop(ctx.currentTime + 0.025);
        this.playing.clear();
        setTimeout(() => old.disconnect(), 80);
        this.output = undefined;
        if (this.enabled) {
            this.output = ctx.createGain();
            this.output.connect(ctx.destination);
        }
    }
    play(effect) {
        const ctx = this.context;
        if (!this.enabled || !ctx || !this.output)
            return;
        let sample = this.samples.get(effect);
        if (!sample) {
            sample = synthesize(ctx, effect);
            this.samples.set(effect, sample);
        }
        const source = ctx.createBufferSource();
        source.buffer = sample;
        source.connect(this.output);
        this.playing.add(source);
        source.onended = () => this.playing.delete(source);
        source.start();
    }
}
const ui = (id) => document.getElementById(id);
const keys = new Map();
const touches = new Map();
let run = new Run();
let paused = false, jumpQueued = false;
let camera = 0, clock = 0, messageUntil = 0, message = '';
const soundscape = new Soundscape();
const starGoal = levels.reduce((total, level) => total + level.stars.length, 0);
let elapsed = 0;
let bursts = [];
let fps = 0;
function held(key) {
    return Array.from(keys.values()).includes(key) || Array.from(touches.values()).includes(key);
}
function direction() {
    return Number(held('right')) - Number(held('left'));
}
function resize() {
    const ratio = innerWidth / innerHeight;
    H = ratio < 1 ? 490 : 360;
    W = clamp(Math.round(H * ratio), 205, 840);
    if (ratio > 840 / 360)
        H = Math.max(310, Math.round(W / ratio));
    offset = Math.round((H - 360) * 0.48);
    canvas.width = W;
    canvas.height = H;
    sky(run.stage);
    camera = targetCamera();
}
function targetCamera() {
    return clamp(run.x - W * 0.38, 0, run.map.width - W);
}
function say(text, seconds) {
    messageUntil = clock + seconds;
    message = text;
}
function updateHud() {
    ui('stage').textContent = '0' + (run.stage + 1) + '  /  ' + run.map.name;
    ui('amount').textContent = run.lit + ' / 3';
    ui('stars').textContent = '✦ ' + run.totalStars + ' / ' + starGoal;
    ui('fuel').textContent = '灯芯 ' + run.pocket;
    document.querySelectorAll('#bag i').forEach((el, i) => el.classList.toggle('lit', i < run.lit));
}
function cue(action) {
    soundscape.play(action);
    if (action === 'step')
        return;
    if (action === 'jump' || action === 'land' || action === 'board') {
        bursts.push({
            x: run.x,
            y: run.y,
            start: clock,
            color: action === 'board' ? '#8ffff7' : '#ffebc7',
            landing: true,
        });
        if (action === 'board')
            say('松开方向键，乘到对岸再跳', 1.75);
        return;
    }
    updateHud();
    if (action === 'lamp' || action === 'wick' || action === 'star') {
        const tile = run.map.platforms[run.ground];
        const lamp = action === 'lamp';
        bursts.push({
            x: lamp ? tile.lamp : run.x,
            y: run.y - (lamp ? 36 : 12),
            start: clock,
            color: action === 'star' ? '#acfff7' : '#ffe583',
            landing: false,
        });
    }
    if (action === 'star' && run.totalStars === starGoal)
        say('星砂集齐 · 六星归位', 1.4);
    if (action === 'wick')
        say('取得灯芯 · 走到灯座旁点亮它', 2);
    if (action === 'lamp') {
        const hint = run.lit === run.map.quota ? '检查点已保存 · 前往山门 →' : '检查点已保存 · 再点一盏灯';
        say(hint, 2);
    }
    if (action === 'fall') {
        camera = targetCamera();
        say(run.checkpoint ? '回到最近的灯座' : '回到本关起点', 1.25);
    }
    if (action === 'next') {
        bursts = [];
        camera = 0;
        sky(run.stage);
        say('星风峡 · 乘浮台点亮余下两盏灯', 3.5);
    }
    if (action === 'locked')
        say('出口未开 · 回去点亮本关的灯', 2);
    if (action === 'won')
        showDialog();
}
function release() {
    keys.clear();
    touches.clear();
    jumpQueued = false;
    document.querySelectorAll('#pad button').forEach((el) => el.classList.remove('down'));
}
function showDialog() {
    release();
    paused = !run.won;
    if (paused) {
        soundscape.silence();
        soundscape.play('pause');
    }
    ui('modal').classList.toggle('won', run.won);
    ui('festival').hidden = !run.won;
    ui('soundPause').hidden = run.won;
    ui('rating').textContent = run.won
        ? run.totalStars === starGoal
            ? '六星巡灯使'
            : '山门已开，万家灯明'
        : run.stage === 0
            ? '靠近边缘起跳，落地后拾取灯芯'
            : '等浮台靠近再跳，站稳后松开方向键';
    ui('result').textContent =
        '✦ 星砂 ' + run.totalStars + ' / ' + starGoal + '　·　用时 ' + Math.floor(elapsed) + ' 秒';
    document.querySelector('header').inert = true;
    ui('modal').hidden = false;
    ui('heading').textContent = run.won ? '长夜复明' : '巡灯暂停';
    ui('summary').textContent = '点亮 ' + run.lit + ' / 3　·　掉落 ' + run.falls + ' 次';
    ui('reset').hidden = run.won;
    ui('resume').textContent = run.won ? '再巡一次' : '继续巡灯';
    ui('resume').focus();
}
function resume() {
    if (run.won)
        return restart();
    if (paused)
        soundscape.play('resume');
    paused = false;
    document.querySelector('header').inert = false;
    ui('modal').hidden = true;
    release();
}
function restart() {
    run = new Run();
    run.cue = cue;
    bursts = [];
    elapsed = 0;
    soundscape.silence();
    resume();
    resize();
    updateHud();
    say('收集灯芯，点亮三盏云灯', 4);
}
ui('pause').onclick = showDialog;
ui('resume').onclick = resume;
ui('reset').onclick = restart;
function syncSound() {
    const active = soundscape.enabled;
    for (const id of ['sound', 'soundPause']) {
        ui(id).textContent = active ? '音效 开' : '音效 关';
        ui(id).setAttribute('aria-pressed', String(active));
        ui(id).setAttribute('aria-label', active ? '关闭音效' : '开启音效');
    }
}
function toggleSound() {
    try {
        soundscape.toggle();
        syncSound();
    }
    catch {
        say('浏览器无法开启音效', 2);
    }
}
ui('sound').onclick = ui('soundPause').onclick = toggleSound;
syncSound();
const controls = {
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    ArrowUp: 'jump',
    KeyW: 'jump',
    Space: 'jump',
};
addEventListener('keydown', (e) => {
    if (e.code === 'KeyM' && !e.repeat) {
        toggleSound();
        return;
    }
    if (e.code === 'Escape' && !e.repeat && !run.won) {
        if (paused)
            resume();
        else
            showDialog();
        return;
    }
    const key = controls[e.code];
    if (!key || paused || run.won)
        return;
    e.preventDefault();
    if (e.repeat)
        return;
    keys.set(e.code, key);
    if (key === 'jump')
        jumpQueued = true;
});
addEventListener('keyup', (e) => keys.delete(e.code));
for (const id of ['left', 'right', 'jump']) {
    const btn = ui(id);
    btn.onpointerdown = (e) => {
        if (paused || run.won)
            return;
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        touches.set(e.pointerId, id);
        btn.classList.add('down');
        if (id === 'jump')
            jumpQueued = true;
    };
    btn.onlostpointercapture =
        btn.onpointerup =
            btn.onpointercancel =
                (e) => {
                    touches.delete(e.pointerId);
                    if (!held(id))
                        btn.classList.remove('down');
                };
}
addEventListener('blur', () => {
    if (!paused && !run.won)
        showDialog();
    soundscape.silence();
});
addEventListener('resize', resize);
let last = 0, accumulated = 0;
function frame(now) {
    const dt = Math.min(0.08, Math.max(0, (now - last) / 1000));
    last = now;
    if (dt)
        fps = fps * 0.9 + 0.1 / dt;
    if (!paused)
        clock += dt;
    if (!paused && !run.won) {
        elapsed += dt;
        accumulated += dt;
        while (accumulated >= step) {
            run.tick(direction(), jumpQueued);
            jumpQueued = false;
            accumulated -= step;
        }
        camera += (targetCamera() - camera) * (1 - Math.exp(-12 * dt));
    }
    paint(run, camera, clock, !!direction());
    bursts = bursts.filter((b) => clock - b.start < (b.landing ? 0.26 : 0.66));
    for (const burst of bursts) {
        const age = clock - burst.start;
        const radius = burst.landing ? age * 72 : age * 55;
        for (let i = 0; i < 12; i++) {
            const angle = (i * Math.PI) / 6;
            const dy = burst.landing ? -Math.abs(Math.sin(angle)) * radius * 0.5 : Math.sin(angle) * radius;
            star(burst.x - camera + radius * Math.cos(angle), burst.y + offset + dy, burst.landing ? 0 : age < 0.25 ? 2 : 1, burst.color);
        }
    }
    let hint = clock < messageUntil ? message : '';
    if (run.ground === 0 && run.x > 99)
        hint = '按住向右，在草地边缘起跳';
    if (!hint && run.ground >= 0) {
        const tile = run.map.platforms[run.ground];
        if (tile.lamp && !run.active.has(run.ground) && run.pocket === 0)
            hint = '缺少灯芯 · 寻找金色火焰';
        if (run.stage === 1 && tile.wick && run.x > tile.x + tile.w - 35)
            hint = '等发光浮台靠近再跳';
        if (run.locked)
            hint = '回头寻找未点亮的云灯';
    }
    if (ui('notice').textContent !== hint)
        ui('notice').textContent = hint;
    requestAnimationFrame(frame);
}
Object.assign(window, {
    __gameState: () => ({
        phase: run.won ? 'won' : paused ? 'paused' : 'playing',
        score: run.lit,
        hearts: 1,
        fps: Math.round(fps),
        hero: { x: run.x, y: run.y },
        world: { w: run.map.width, h: 360 },
        pickups: run.map.platforms.flatMap((p, i) => p.wick && !run.collected.has(i) ? [{ x: p.wick, y: p.y }] : []),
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
});
restart();
requestAnimationFrame(frame);
