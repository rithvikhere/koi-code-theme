// Builds the Koi Code backdrop as one SVG string per mode: silk gradient water,
// an always-present reef (seaweed, creepers, rocks, crab) and, while working, free-swimming koi.
// Pure vector with CSS animation only. No comments go inside the SVG itself.

const VW = 1600
const VH = 1000
const CHARS = '0123456789ABCDEF{}[]();=+*#$%'

function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}
const pick = r => CHARS[Math.floor(r() * CHARS.length)]
const n = v => Math.round(v * 10) / 10
const hexToRgb = h => [1, 3, 5].map(p => parseInt(h.slice(p, p + 2), 16))
const mix = (a, b, f) => {
  const A = hexToRgb(a)
  const B = hexToRgb(b)
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * f).toString(16).padStart(2, '0')).join('')
}

// Merge rects of the same color into one path each.
function paths(cells) {
  const by = new Map()
  for (const c of cells) {
    const key = `${c.fill}|${c.alpha ?? 1}`
    if (!by.has(key)) by.set(key, [])
    by.get(key).push(`M${n(c.x)} ${n(c.y)}h${n(c.w)}v${n(c.h)}h${n(-c.w)}z`)
  }
  let out = ''
  for (const [key, ds] of by) {
    const [fill, alpha] = key.split('|')
    out += `<path d="${ds.join('')}" fill="${fill}"${alpha !== '1' ? ` fill-opacity="${alpha}"` : ''}/>`
  }
  return out
}

// ---------- koi ----------

const FISH = [
  '..........DD........',
  '.........DDDD.......',
  'TT......OBBBBBBO....',
  'TTT...OBBBBBBBBBBO..',
  '.TTT.OBBBBBBBBBBEBO.',
  '..TTTBBBBBBBBBBBBBBM',
  '.TTT.OLLLLLLLLLLLLO.',
  'TTT...OLLLLLLLLLLOw.',
  'TT......OLLLLLLO...w',
  '.......PP....PP.....',
  '......PP....PP......',
]
const COLS = 20
const ROWS = FISH.length
const FIN = new Set(['T', 'D', 'P', 'w'])
const BASE_CELL = 10 // koi pixel size; the smallest koi is 20 cells long

const KOI = [
  { scale: 1.7, body: '#ff7a1a', spot: '#fff1f8', fin: '#ffb36b', glow: '#ff7a1a', seed: 3, dirn: 1 },
  { scale: 1.3, body: '#1de9c4', spot: '#e8fff9', fin: '#7ff5dc', glow: '#1de9c4', seed: 11, dirn: -1 },
  { scale: 1.0, body: '#f8f0ff', spot: '#ff3b3b', fin: '#ffc2d1', glow: '#ff5c8a', seed: 23, dirn: 1 },
  { scale: 1.3, body: '#ffb020', spot: '#ff2bd6', fin: '#ffd480', glow: '#ffb020', seed: 37, dirn: -1 },
]

function koiMarkup(k, i) {
  const C = BASE_CELL * k.scale
  const sz = C - Math.max(1, C * 0.1)
  const L = COLS * C
  const Hh = ROWS * C
  const r = rng(1000 + k.seed)
  const body = []
  const tail = []
  const glyphRows = []
  let eye = null
  FISH.forEach((row, ry) => {
    const gx = []
    let gs = ''
    for (let c = 0; c < COLS; c++) {
      const ch = row[c]
      if (ch === '.') continue
      const s = k.seed
      const isSpot = Math.sin(c * 0.7 + s) + Math.cos(ry * 1.1 + s * 0.7) + Math.sin((c + ry) * 0.5 + s * 1.3) > 0.9
      let fill = k.body
      let alpha = 1
      if (ch === 'B') fill = isSpot ? k.spot : k.body
      if (ch === 'O') fill = mix(isSpot ? k.spot : k.body, '#140a18', 0.38)
      if (ch === 'L') fill = mix(k.body, '#ffffff', 0.38)
      if (ch === 'M') fill = mix(k.body, '#140a18', 0.25)
      if (ch === 'E') fill = '#0a0510'
      if (FIN.has(ch)) {
        fill = (c + ry) % 2 ? k.fin : mix(k.fin, k.body, 0.45)
        alpha = ch === 'w' ? 0.9 : 0.78
      }
      const x = c * C - L / 2
      const y = ry * C - Hh / 2
      const cell = ch === 'w'
        ? { x, y: y + sz * 0.35, w: sz, h: Math.max(1, sz * 0.3), fill, alpha }
        : { x, y, w: sz, h: sz, fill, alpha }
      if (ch === 'T') tail.push(cell)
      else body.push(cell)
      if (ch === 'E') eye = { x, y }
      if (ch !== 'E' && ch !== 'w' && !FIN.has(ch)) {
        gx.push(n(x + sz / 2))
        gs += pick(r)
      }
    }
    if (gs) glyphRows.push(`<text x="${gx.join(' ')}" y="${n(ry * C - Hh / 2 + sz / 2)}">${gs}</text>`)
  })
  const sheen = body.filter(c => Math.abs(c.y - (3 * C - Hh / 2)) < 0.5 && c.alpha === 1).map(c => ({ ...c, h: Math.max(1, sz * 0.35), fill: '#ffffff', alpha: 0.1 }))
  const shine = eye ? `<rect x="${n(eye.x + sz * 0.55)}" y="${n(eye.y + sz * 0.15)}" width="${n(sz * 0.32)}" height="${n(sz * 0.32)}" fill="#ffffff"/>` : ''
  const fs = Math.max(6, Math.round(C * 0.62))
  return `<g class="k k${i}"><g class="tail">${paths(tail)}</g>${paths(body)}${paths(sheen)}${shine}<g class="gl" font-size="${fs}">${glyphRows.join('')}</g></g>`
}

// ---------- koi paths ----------
// Every animation is linear between keyframes, so where a koi is at any moment can be
// worked out exactly. That lets the leave scene start each koi from where it really is.

const D = Math.PI / 180
const flip = a => (Math.cos(a * D) < 0 ? -1 : 1)
const tf = (x, y, a) => `transform:translate(${n(x)}px,${n(y)}px) rotate(${n(a)}deg) scale(1,${flip(a)})`
const unwrapTo = (a, ref) => {
  while (a - ref > 180) a -= 360
  while (a - ref < -180) a += 360
  return a
}
const speedOf = k => 62 * (1.15 - 0.2 * k.scale)
const M = 260 // how far outside the picture koi start and finish

// A calm closed loop of waypoints, inside the area above the reef.
function koiLoop(r, slot) {
  const pts = []
  const cnt = 6
  const phase = r() * Math.PI * 2
  const dirn = r() < 0.5 ? 1 : -1
  for (let j = 0; j < cnt; j++) {
    const a = phase + dirn * (j / cnt) * Math.PI * 2 + (r() - 0.5) * 0.5
    const rx = 450 + r() * 160
    const ry = 160 + r() * 100
    pts.push({ x: 800 + Math.cos(a) * rx, y: 370 + Math.sin(a) * ry + (slot - 1.5) * 25 })
  }
  return pts
}

// Somewhere off any edge or corner.
function entryPoint(r) {
  const pickSide = Math.floor(r() * 8)
  const along = (lo, hi) => lo + r() * (hi - lo)
  switch (pickSide) {
    case 0: return { x: -M, y: along(80, 720) }
    case 1: return { x: VW + M, y: along(80, 720) }
    case 2: return { x: along(150, VW - 150), y: -M }
    case 3: return { x: along(150, VW - 150), y: VH + M }
    case 4: return { x: -M, y: -M }
    case 5: return { x: VW + M, y: -M }
    case 6: return { x: -M, y: VH + M }
    default: return { x: VW + M, y: VH + M }
  }
}

// Pick 1 to 4 koi at random, each with its own entry point, delay and loop.
export function planTurn() {
  const seed = Math.floor(Math.random() * 1e9)
  const r = rng(seed)
  const count = 1 + Math.floor(r() * 4)
  const order = KOI.map((_, i) => i).sort(() => r() - 0.5).slice(0, count).sort((a, b) => a - b)
  return order.map((idx, slot) => {
    const k = KOI[idx]
    const loop = koiLoop(r, slot)
    const entry = entryPoint(r)
    const delay = slot === 0 ? r() * 0.6 : 0.4 + r() * 2.6
    return { idx, track: buildTrack(k, loop, entry, delay) }
  })
}

function buildTrack(k, pts, entry, delay) {
  const speed = speedOf(k)
  // loop keyframes: times from the loop's start
  const segs = pts.map((p, j) => {
    const q = pts[(j + 1) % pts.length]
    return { p, q, d: Math.hypot(q.x - p.x, q.y - p.y), a: Math.atan2(q.y - p.y, q.x - p.x) / D }
  })
  for (let j = 1; j < segs.length; j++) segs[j].a = unwrapTo(segs[j].a, segs[j - 1].a)
  const loop = []
  let t = 0
  segs.forEach(g => {
    const dur = g.d / speed
    loop.push({ t, x: g.p.x, y: g.p.y, a: g.a })
    loop.push({ t: t + dur * 0.82, x: g.p.x + (g.q.x - g.p.x) * 0.82, y: g.p.y + (g.q.y - g.p.y) * 0.82, a: g.a })
    t += dur
  })
  const total = t
  loop.push({ t: total, x: segs[0].p.x, y: segs[0].p.y, a: unwrapTo(segs[0].a, segs[segs.length - 1].a) })

  // entry keyframes: glide in from off-screen, easing to a stop at the loop start
  const p0 = segs[0].p
  const aE = Math.atan2(p0.y - entry.y, p0.x - entry.x) / D
  const dist = Math.hypot(p0.x - entry.x, p0.y - entry.y)
  const inDur = Math.max(4, dist / (speed * 1.25))
  const lerp = f => ({ x: entry.x + (p0.x - entry.x) * f, y: entry.y + (p0.y - entry.y) * f })
  const inKF = [
    { t: 0, ...entry, a: aE },
    { t: inDur * 0.5, ...lerp(0.66), a: aE },
    { t: inDur * 0.85, ...lerp(0.95), a: aE },
    { t: inDur, x: p0.x, y: p0.y, a: unwrapTo(segs[0].a, aE) },
  ]
  return { delay, inDur, inKF, loop, total }
}

function interp(kf, t) {
  if (t <= kf[0].t) return kf[0]
  for (let j = 1; j < kf.length; j++) {
    if (t <= kf[j].t) {
      const A = kf[j - 1]
      const B = kf[j]
      const f = (t - A.t) / (B.t - A.t || 1)
      return { x: A.x + (B.x - A.x) * f, y: A.y + (B.y - A.y) * f, a: A.a + (B.a - A.a) * f }
    }
  }
  return kf[kf.length - 1]
}

// Where a koi is, `e` seconds after the swim scene started.
function stateAt(track, e) {
  if (e < track.delay) return { ...track.inKF[0], hidden: true }
  const u = e - track.delay
  if (u < track.inDur) return interp(track.inKF, u)
  const lt = (u - track.inDur) % track.total
  return interp(track.loop, lt)
}

function kfCss(name, kf) {
  const t0 = kf[0].t
  const dur = kf[kf.length - 1].t - t0
  return `@keyframes ${name}{${kf.map(f => `${n(((f.t - t0) / dur) * 100)}%{${tf(f.x, f.y, f.a)}}`).join('')}}`
}

function swimCss(plan) {
  let css = ''
  plan.forEach(({ idx, track }, s) => {
    const k = KOI[idx]
    css += kfCss(`in${s}`, track.inKF) + kfCss(`p${s}`, track.loop)
    css += `.m${s}{animation:in${s} ${n(track.inDur)}s linear ${n(track.delay)}s both,p${s} ${n(track.total)}s linear ${n(track.delay + track.inDur)}s infinite}`
    css += `.k${idx}{filter:drop-shadow(0 0 ${n(5 + k.scale * 3)}px ${k.glow})}`
  })
  return css
}

// Each koi turns from where it is toward the nearest edge and swims out at an easy pace.
function leaveCss(plan, elapsed) {
  let css = ''
  let longest = 0
  plan.forEach(({ idx, track }, s) => {
    const k = KOI[idx]
    const st = stateAt(track, elapsed)
    if (st.hidden) {
      css += `.m${s}{display:none}`
      return
    }
    const L = COLS * BASE_CELL * k.scale
    const toLeft = st.x + M
    const toRight = VW + M - st.x
    const toTop = st.y + M
    const toBottom = VH * 0.75 - st.y + M
    const nearest = Math.min(toLeft, toRight, toTop, toBottom)
    let theta = nearest === toLeft ? 180 : nearest === toRight ? 0 : nearest === toTop ? -90 : 90
    // drift a little off straight so they don't all leave at right angles
    theta += (Math.random() - 0.5) * 50
    theta = unwrapTo(theta, st.a)
    const speed = speedOf(k) * 1.7
    const turnT = 1.1
    const t1 = { x: st.x + Math.cos(st.a * D) * speed * 0.5, y: st.y + Math.sin(st.a * D) * speed * 0.5 }
    const reach = Math.hypot(VW, VH) + L + M
    const end = { x: t1.x + Math.cos(theta * D) * reach, y: t1.y + Math.sin(theta * D) * reach }
    const travel = reach / speed
    const kf = [
      { t: 0, x: st.x, y: st.y, a: st.a },
      { t: turnT, x: t1.x, y: t1.y, a: theta },
      { t: turnT + travel * 0.25, x: t1.x + (end.x - t1.x) * 0.2, y: t1.y + (end.y - t1.y) * 0.2, a: theta },
      { t: turnT + travel, x: end.x, y: end.y, a: theta },
    ]
    const delay = s * 0.35
    longest = Math.max(longest, delay + turnT + travel)
    css += kfCss(`l${s}`, kf)
    css += `.m${s}{animation:l${s} ${n(turnT + travel)}s linear ${n(delay)}s both}`
    css += `.k${idx}{filter:drop-shadow(0 0 ${n(5 + k.scale * 3)}px ${k.glow})}`
  })
  return { css, seconds: longest }
}

// ---------- reef ----------

const P = 14
const FLOOR = VH
const snap = v => Math.round(v / (P / 2)) * (P / 2)

const PLANTS = [
  // left plants sit clear of the app's sidebar (which covers roughly the first eighth of the screen)
  { fx: 0.195, fh: 0.52, tone: ['#2bd47a', '#17955a'], w: 4, nodeEvery: 2,
    branches: [{ from: 1, lean: -1.2, frac: 0.62 }, { from: 2, lean: 1.3, frac: 0.52 }, { from: 7, lean: -0.9, frac: 0.34 }, { from: 11, lean: 0.8, frac: 0.25 }] },
  { fx: 0.275, fh: 0.36, tone: ['#3fe0a0', '#1c8f68'], w: 3, nodeEvery: 2,
    branches: [{ from: 1, lean: 1.1, frac: 0.6 }, { from: 2, lean: -1.0, frac: 0.48 }, { from: 6, lean: 0.8, frac: 0.3 }] },
  { fx: 0.805, fh: 0.16, tone: ['#5cf08a', '#249a52'], w: 2 },
  { fx: 0.955, fh: 0.60, tone: ['#2bd47a', '#137a4c'], w: 2 },
]

function stemCells(x0, y0, segs, w0, lean, tone, nodeEvery) {
  const out = []
  for (let s = 0; s < segs; s++) {
    const k = s / segs
    const curve = lean * P * 3.5 * (1 - Math.exp(-s / 3))
    const w = Math.max(1, Math.round(w0 * (1 - k * 0.72)))
    const x = snap(x0 + curve - (w * P) / 2)
    const y = y0 - (s + 1) * P
    out.push({ x, y, w: w * P - 1, h: P - 1, fill: s % 3 === 0 ? tone[1] : tone[0] })
    if (nodeEvery && s % nodeEvery === nodeEvery - 1 && k < 0.9) {
      out.push({ x: x - P / 2, y: y + P / 2, w: (w + 1) * P - 1, h: P / 2, fill: tone[1] })
      const side = (s / nodeEvery) % 2 ? 1 : -1
      out.push({ x: side > 0 ? x + w * P + P / 2 : x - P, y, w: P / 2, h: P / 2, fill: tone[0] })
    }
    if (s % 4 === 1 && k < 0.92) {
      out.push({ x: x + w * P, y: y - P / 2, w: P - 1, h: P / 2, fill: tone[0] })
      out.push({ x: x + w * P + P, y: y - P, w: P - 1, h: P / 2, fill: tone[0] })
    }
    if (s % 4 === 3 && k < 0.92) {
      out.push({ x: x - P, y: y - P / 2, w: P - 1, h: P / 2, fill: tone[1] })
      out.push({ x: x - 2 * P, y: y - P, w: P - 1, h: P / 2, fill: tone[1] })
    }
  }
  return out
}

function plantsMarkup() {
  let svg = ''
  let css = '@keyframes sw{0%,100%{transform:skewX(-2.2deg)}50%{transform:skewX(2.2deg)}}'
  css += '.sw{transform-box:fill-box;transform-origin:50% 100%;animation:sw 9s ease-in-out infinite}'
  let idx = 0
  PLANTS.forEach(pl => {
    const segs = Math.max(6, Math.round((VH * pl.fh) / P))
    const baseX = Math.round(VW * pl.fx)
    let g = ''
    ;(pl.branches || []).forEach(b => {
      const bSegs = Math.max(4, Math.round(segs * b.frac))
      const bw = Math.max(1, Math.round((pl.w || 2) * 0.6))
      const cells = stemCells(baseX, FLOOR - b.from * P, bSegs, bw, b.lean, [pl.tone[1], mix(pl.tone[1], '#0b0710', 0.25)], pl.nodeEvery)
      g += `<g class="sw" style="animation-delay:-${n(idx * 2.3)}s">${paths(cells)}</g>`
      idx++
    })
    g += `<g class="sw" style="animation-delay:-${n(idx * 2.3)}s">${paths(stemCells(baseX, FLOOR, segs, pl.w || 2, 0, pl.tone, pl.nodeEvery || 0))}</g>`
    idx++
    svg += `<g style="filter:drop-shadow(0 0 4px ${pl.tone[0]})">${g}</g>`
  })
  return { svg, css }
}

const CREEPERS = [
  { fx: 0.315, len: 9, seed: 1.1, tone: ['#36d98c', '#1a8a5c'], flower: '#ff6ad5' },
  { fx: 0.43, len: 8, seed: 2.9, tone: ['#4ee6a6', '#1d9068'], flower: '#7ff5dc' },
  { fx: 0.535, len: 7, seed: 5.3, tone: ['#36d98c', '#167a50'], flower: '#ffd166' },
  { fx: 0.645, len: 9, seed: 3.7, tone: ['#5cf08a', '#249a52'], flower: '#ff6ad5' },
]

function creepersMarkup() {
  const cells = []
  for (const cr of CREEPERS) {
    const x0 = snap(VW * cr.fx)
    for (let i = 0; i < cr.len; i++) {
      const x = x0 + i * P
      const lift = Math.round((Math.sin(i * 0.9 + cr.seed) + 1) * 0.75) * (P / 2)
      const y = FLOOR - P - lift
      cells.push({ x, y, w: P - 1, h: P / 2 + lift, fill: i % 2 ? cr.tone[1] : cr.tone[0] })
      if (i % 2 === 0) {
        const hgt = 1 + Math.round((Math.sin(i * 1.7 + cr.seed * 2) + 1) * 1)
        for (let h = 1; h <= hgt; h++) {
          cells.push({ x, y: y - h * P + P / 2, w: P / 2, h: P - 1, fill: h === hgt ? cr.tone[0] : cr.tone[1] })
          if (h === hgt) cells.push({ x: x + P / 2, y: y - h * P + P / 2, w: P / 2, h: P / 2, fill: cr.tone[0] })
        }
        if ((i / 2) % 3 === 1) cells.push({ x, y: y - (hgt + 1) * P + P, w: P / 2, h: P / 2, fill: cr.flower })
      }
    }
  }
  return paths(cells)
}

const ROCKS = [
  { fx: 0.885, w: 13, h: 7, seed: 3, crab: true },
  { fx: 0.83, w: 6, h: 3, seed: 9 },
  { fx: 0.355, w: 5, h: 3, seed: 5 },
  { fx: 0.41, w: 3, h: 2, seed: 15 },
  { fx: 0.495, w: 4, h: 2, seed: 13 },
  { fx: 0.60, w: 7, h: 3, seed: 21 },
  { fx: 0.70, w: 3, h: 2, seed: 17 },
]

function rocksMarkup() {
  const cells = []
  let crabSpot = null
  for (const rk of ROCKS) {
    const rx = Math.round(VW * rk.fx - (rk.w * P) / 2)
    const ry = FLOOR - rk.h * P
    for (let cy = 0; cy < rk.h; cy++) {
      for (let cx = 0; cx < rk.w; cx++) {
        const nx = (cx + 0.5 - rk.w / 2) / (rk.w / 2)
        const ny = (cy + 0.5 - rk.h) / rk.h
        const bump = 0.08 * Math.sin(cx * 1.7 + rk.seed) + 0.06 * Math.cos(cy * 2.3 + rk.seed)
        if (nx * nx + ny * ny > 1 + bump) continue
        const light = -nx * 0.5 - ny * 0.8
        const fill = light > 0.55 ? '#5a4472' : light > 0.15 ? '#46345a' : light > -0.25 ? '#352644' : '#251a31'
        const moss = cy < rk.h * 0.35 && Math.sin(cx * 2.1 + rk.seed * 3) > 0.55
        cells.push({ x: rx + cx * P, y: ry + cy * P, w: P - 1, h: P - 1, fill: moss ? '#2a7a5a' : fill })
      }
    }
    if (rk.crab) crabSpot = { x: rx + (rk.w * P) / 2, y: ry + P * 0.6 }
  }
  return { svg: paths(cells), crabSpot }
}

const CRAB = [
  'F...U...........U...F',
  'F...U...........U...F',
  'FF.UU...........UU.FF',
  '.PPPP...........PPPP.',
  '.PPPP...........PPPP.',
  '..AA.............AA..',
  '...AA...e...e...AA...',
  '....AA..E...E..AA....',
  '......BBBBBBBBB......',
  '.....BBBBBBBBBBB.....',
  '....BBBBBBBBBBBBB....',
  '....DBBBBBBBBBBBD....',
  '.....DDDDDDDDDDD.....',
  '....g.g.g...g.g.g....',
  '...g.g.g.....g.g.g...',
]

function crabMarkup(spot) {
  const C = Math.round(P * 0.7)
  const cw = CRAB[0].length * C
  const ch = CRAB.length * C
  const ox = Math.round(spot.x - cw / 2)
  const oy = Math.round(spot.y - ch)
  const r = rng(77)
  const fixed = []
  const tipL = []
  const baseL = []
  const tipR = []
  const baseR = []
  const shine = []
  const glyphs = []
  CRAB.forEach((row, ry) => {
    const gx = []
    let gs = ''
    for (let c = 0; c < row.length; c++) {
      const k = row[c]
      if (k === '.') continue
      const fill = k === 'B' ? (ry === 8 ? '#ff7a5c' : '#ff4d3d')
        : k === 'D' ? '#b8302a'
        : k === 'E' ? '#140a18'
        : k === 'e' || k === 'A' ? '#e8452f'
        : k === 'g' ? '#a8281f'
        : k === 'P' ? '#ff4d3d'
        : ry === 0 ? '#ff9a7a'
        : '#ff5a3c'
      const cell = { x: ox + c * C, y: oy + ry * C, w: C - 1, h: C - 1, fill }
      if (k === 'U') {
        const left = c < 10
        if (ry < 2) (left ? tipL : tipR).push(cell)
        else (left ? baseL : baseR).push(cell)
      } else {
        fixed.push(cell)
      }
      if (k === 'E') shine.push({ x: cell.x + C * 0.5, y: cell.y + C * 0.15, w: Math.max(1, C * 0.3), h: Math.max(1, C * 0.3), fill: '#ffffff' })
      if (k === 'B') {
        gx.push(n(cell.x + (C - 1) / 2))
        gs += pick(r)
      }
    }
    if (gs) glyphs.push(`<text x="${gx.join(' ')}" y="${n(oy + ry * C + (C - 1) / 2)}">${gs}</text>`)
  })
  let css = '@keyframes bob{0%,100%{transform:translateY(-4px)}50%{transform:translateY(4px)}}'
  css += '.crab{animation:bob 11s ease-in-out infinite;filter:drop-shadow(0 0 5px #ff4d3d)}'
  css += `@keyframes tl{0%,100%{transform:translateX(0px)}50%{transform:translateX(-${3 * C}px)}}`
  css += `@keyframes bl{0%,100%{transform:translateX(0px)}50%{transform:translateX(-${C}px)}}`
  css += `@keyframes tr{0%,100%{transform:translateX(0px)}50%{transform:translateX(${3 * C}px)}}`
  css += `@keyframes br{0%,100%{transform:translateX(0px)}50%{transform:translateX(${C}px)}}`
  css += '.tl{animation:tl 4.5s steps(6,end) infinite}.bl{animation:bl 4.5s steps(2,end) infinite}'
  css += '.tr{animation:tr 4.5s steps(6,end) infinite}.br{animation:br 4.5s steps(2,end) infinite}'
  css += `.cg{font-size:${Math.max(5, Math.round(C * 0.7))}px;fill:#28080a;fill-opacity:.6}`
  const svg = `<g class="crab">${paths(fixed)}<g class="tl">${paths(tipL)}</g><g class="bl">${paths(baseL)}</g><g class="tr">${paths(tipR)}</g><g class="br">${paths(baseR)}</g>${paths(shine)}<g class="cg">${glyphs.join('')}</g></g>`
  return { svg, css }
}

// ---------- water ----------

const BANDS = [
  { x: 0.05, y: 0.55, rx: 0.55, ry: 0.55, rot: -0.6, c: '#8a2be2', a: 0.85 },
  { x: 0.40, y: 0.38, rx: 0.70, ry: 0.16, rot: 0.32, c: '#7828c8', a: 0.75 },
  { x: 0.20, y: 0.15, rx: 0.45, ry: 0.22, rot: -0.2, c: '#a3248a', a: 0.45 },
  { x: 0.75, y: 0.75, rx: 0.40, ry: 0.18, rot: 0.15, c: '#6e1ea0', a: 0.35 },
]

function waterMarkup() {
  let defs = ''
  let svg = `<rect width="${VW}" height="${VH}" fill="#0b0710"/>`
  let css = '@keyframes drift{0%,100%{transform:translate(0px,0px)}50%{transform:translate(60px,-30px)}}'
  BANDS.forEach((b, i) => {
    defs += `<radialGradient id="b${i}"><stop offset="0" stop-color="${b.c}" stop-opacity="${b.a}"/><stop offset=".45" stop-color="${b.c}" stop-opacity="${n(b.a * 0.45)}"/><stop offset="1" stop-color="${b.c}" stop-opacity="0"/></radialGradient>`
    const deg = n(b.rot * 180 / Math.PI)
    svg += `<g class="bd${i}"><ellipse cx="${n(b.x * VW)}" cy="${n(b.y * VH)}" rx="${n(b.rx * VW)}" ry="${n(b.ry * VH)}" transform="rotate(${deg} ${n(b.x * VW)} ${n(b.y * VH)})" fill="url(#b${i})" style="mix-blend-mode:screen"/></g>`
    css += `.bd${i}{animation:drift ${40 + i * 9}s ease-in-out ${-i * 7}s infinite}`
  })
  defs += '<linearGradient id="fold" x1="0.45" y1="0" x2="1" y2="0.6"><stop offset="0" stop-color="#0b0710" stop-opacity="0"/><stop offset="1" stop-color="#0b0710" stop-opacity=".75"/></linearGradient>'
  svg += `<rect width="${VW}" height="${VH}" fill="url(#fold)"/>`
  defs += '<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>'
  svg += `<rect width="${VW}" height="${VH}" filter="url(#grain)" opacity=".06"/>`
  const ripples = [[420, 320, 0], [1180, 520, 2.7], [800, 700, 5.3]]
  css += '@keyframes rp{from{transform:scale(.3);opacity:.45}to{transform:scale(7);opacity:0}}.rp{transform-box:fill-box;transform-origin:center}'
  ripples.forEach(([x, y, d], i) => {
    svg += `<rect class="rp rp${i}" x="${x - 20}" y="${y - 20}" width="40" height="40" fill="none" stroke="#ff2bd6" stroke-width="2" vector-effect="non-scaling-stroke" opacity="0"/>`
    css += `.rp${i}{animation:rp 8s ease-out ${d}s infinite}`
  })
  return { defs, svg, css }
}

// ---------- assemble ----------

const WATER = waterMarkup()
const PLANT = plantsMarkup()
const CREEP = creepersMarkup()
const ROCK = rocksMarkup()
const CRABM = crabMarkup(ROCK.crabSpot)

const KOI_MARKUP = KOI.map((k, i) => koiMarkup(k, i))

const BASE_CSS = '.gl,.cg{font-family:monospace;font-weight:bold;text-anchor:middle;dominant-baseline:central}'
  + '.gl{fill:#140a18;fill-opacity:.8}'
  + '@keyframes wag{0%,100%{transform:skewY(9deg)}50%{transform:skewY(-9deg)}}'
  + '.tail{transform-box:fill-box;transform-origin:100% 50%;animation:wag 1.3s ease-in-out infinite}'
  + '.fast .tail{animation-duration:.7s}'
  + WATER.css + PLANT.css + CRABM.css

function wrap(css, fish) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="xMidYMax slice" shape-rendering="crispEdges"><style>${BASE_CSS}${css}</style><defs>${WATER.defs}</defs>${WATER.svg}${PLANT.svg}${CREEP}${ROCK.svg}${CRABM.svg}${fish}</svg>`
}

// The plan's koi are listed biggest first (KOI order), so big ones swim underneath.
function fishMarkup(plan, extraClass) {
  return plan.map(({ idx }, s) => `<g class="m${s}${extraClass}">${KOI_MARKUP[idx]}</g>`).join('')
}

export function idleScene() {
  return wrap('', '')
}

export function swimScene(plan) {
  return wrap(swimCss(plan), fishMarkup(plan, ''))
}

export function leaveScene(plan, elapsedSeconds) {
  const { css, seconds } = leaveCss(plan, elapsedSeconds)
  return { svg: wrap(css, fishMarkup(plan, ' fast')), seconds }
}
