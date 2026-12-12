const view = document.getElementById('view')
const gl = view.getContext('webgl', { antialias: true })

function hex(c) {
  if (Array.isArray(c)) return c
  const n = parseInt(c.slice(1), 16)
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]
}

function shade(c, k) {
  const v = hex(c)
  return [v[0] * k, v[1] * k, v[2] * k]
}

function rng(seed) {
  return function () {
    seed |= 0
    seed = seed + 0x6D2B79F5 | 0
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

const vsrc = `
attribute vec3 pos;
attribute vec3 nrm;
attribute vec3 col;
uniform mat4 proj;
uniform mat4 viewm;
uniform mat4 model;
varying vec3 vN;
varying vec3 vW;
varying vec3 vC;
void main() {
  vec4 w = model * vec4(pos, 1.0);
  vW = w.xyz;
  vN = mat3(model) * nrm;
  vC = col;
  gl_Position = proj * viewm * w;
}`

const fsrc = `
precision mediump float;
uniform float alpha;
uniform vec3 sky;
uniform vec3 cam;
uniform vec2 fog;
uniform vec3 sun;
varying vec3 vN;
varying vec3 vW;
varying vec3 vC;
void main() {
  vec3 n = normalize(vN);
  float d = max(dot(n, sun), 0.0);
  float h = 0.5 + 0.5 * n.y;
  vec3 c = vC * (0.32 + 0.28 * h + 0.55 * d);
  float dist = length(vW - cam);
  if (n.y > 0.9) {
    vec2 f = fract(vW.xz) - 0.5;
    float s = smoothstep(0.34, 0.26, length(f));
    c *= 1.0 - 0.07 * s * (1.0 - smoothstep(12.0, 35.0, dist));
  }
  float k = clamp((dist - fog.x) / (fog.y - fog.x), 0.0, 1.0);
  gl_FragColor = vec4(mix(c, sky, k), alpha);
}`

function compile(type, src) {
  const s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.log(gl.getShaderInfoLog(s))
  return s
}

const prog = gl.createProgram()
gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsrc))
gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsrc))
gl.linkProgram(prog)
gl.useProgram(prog)

const loc = {}
for (const a of ['pos', 'nrm', 'col']) loc[a] = gl.getAttribLocation(prog, a)
for (const u of ['proj', 'viewm', 'model', 'alpha', 'sky', 'cam', 'fog', 'sun']) loc[u] = gl.getUniformLocation(prog, u)

function ident() {
  const m = new Float32Array(16)
  m[0] = m[5] = m[10] = m[15] = 1
  return m
}

function mul(a, b) {
  const o = new Float32Array(16)
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]
      o[c * 4 + r] = s
    }
  return o
}

function trans(x, y, z) {
  const m = ident()
  m[12] = x; m[13] = y; m[14] = z
  return m
}

function scl(x, y, z) {
  const m = ident()
  m[0] = x; m[5] = y; m[10] = z
  return m
}

function rotY(a) {
  const m = ident(), c = Math.cos(a), s = Math.sin(a)
  m[0] = c; m[2] = -s; m[8] = s; m[10] = c
  return m
}

function rotX(a) {
  const m = ident(), c = Math.cos(a), s = Math.sin(a)
  m[5] = c; m[6] = s; m[9] = -s; m[10] = c
  return m
}

function persp(fov, asp, n, f) {
  const m = new Float32Array(16), t = 1 / Math.tan(fov / 2)
  m[0] = t / asp; m[5] = t
  m[10] = (f + n) / (n - f); m[11] = -1
  m[14] = 2 * f * n / (n - f)
  return m
}

function norm(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

function lookAt(e, t) {
  const z = norm([e[0] - t[0], e[1] - t[1], e[2] - t[2]])
  const x = norm(cross([0, 1, 0], z))
  const y = cross(z, x)
  const m = new Float32Array(16)
  m[0] = x[0]; m[1] = y[0]; m[2] = z[0]
  m[4] = x[1]; m[5] = y[1]; m[6] = z[1]
  m[8] = x[2]; m[9] = y[2]; m[10] = z[2]
  m[12] = -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2])
  m[13] = -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2])
  m[14] = -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2])
  m[15] = 1
  return m
}

const sides = [
  [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
  [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
  [[0, 0, -1], [0, 1, 0], [1, 0, 0]]
]
const corners = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]

function pushBox(out, p, s, c) {
  for (const [n, u, v] of sides) {
    for (const [a, b] of corners) {
      for (let i = 0; i < 3; i++) out.push(p[i] + (n[i] + u[i] * a + v[i] * b) * 0.5 * s[i])
      out.push(n[0], n[1], n[2], c[0], c[1], c[2])
    }
  }
}

const cubeData = []
pushBox(cubeData, [0, 0, 0], [1, 1, 1], [1, 1, 1])
const cubeBuf = gl.createBuffer()
gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf)
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cubeData), gl.STATIC_DRAW)

function bindBuf(buf, withColor) {
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.enableVertexAttribArray(loc.pos)
  gl.vertexAttribPointer(loc.pos, 3, gl.FLOAT, false, 36, 0)
  gl.enableVertexAttribArray(loc.nrm)
  gl.vertexAttribPointer(loc.nrm, 3, gl.FLOAT, false, 36, 12)
  if (withColor) {
    gl.enableVertexAttribArray(loc.col)
    gl.vertexAttribPointer(loc.col, 3, gl.FLOAT, false, 36, 24)
  } else {
    gl.disableVertexAttribArray(loc.col)
  }
}

function part(x, y, z, sx, sy, sz, c, nc) {
  return { p: [x, y, z], s: [sx, sy, sz], c: hex(c), nc: !!nc }
}

function tree(list, x, y, z, k = 1) {
  list.push(part(x, y + 2.5 * k, z, 1.2 * k, 5 * k, 1.2 * k, '#6a4a2f'))
  list.push(part(x, y + 6.5 * k, z, 5 * k, 4 * k, 5 * k, '#3f8f3f'))
  list.push(part(x, y + 9 * k, z, 3 * k, 1.5 * k, 3 * k, '#4ea24a'))
}

function makeBaseplate() {
  const list = []
  const r = rng(7)
  list.push(part(0, -0.5, 0, 300, 1, 300, '#6c6c70'))
  list.push(part(0, 0.5, 0, 6, 1, 6, '#a3a2a5'))
  const colors = ['#c4281c', '#0d69ac', '#f5cd30', '#4b974b', '#da8541', '#6b327c', '#ffffff']
  for (let i = 0; i < 10; i++) {
    const h = i + 1
    list.push(part(22 + i * 3, h / 2, -12, 3, h, 8, colors[i % colors.length]))
  }
  list.push(part(52, 5, -12, 6, 10, 8, '#a3a2a5'))
  for (let i = 0; i < 26; i++) {
    const s = 3 + Math.floor(r() * 4)
    const x = (r() - 0.5) * 200, z = (r() - 0.5) * 200
    if (Math.abs(x) < 15 && Math.abs(z) < 15) continue
    list.push(part(x, s / 2, z, s, s, s, colors[Math.floor(r() * colors.length)]))
  }
  for (let i = 0; i < 6; i++) list.push(part(-30, 2 + i * 4, 30 + i * 6, 5, 1, 5, colors[i]))
  for (let i = 0; i < 8; i++) tree(list, -60 + r() * 30, 0, -60 + r() * 30)
  return {
    name: 'Baseplate',
    desc: 'The classic. Walk, jump, climb.',
    sky: '#9fcfff', fog: [90, 330],
    spawn: [0, 1, 0],
    thumb: { eye: [22, 14, 26], target: [6, 2, -2] },
    parts: list
  }
}

function makeIslands() {
  const list = []
  const r = rng(21)
  const isl = [
    [0, 0, 0, 30, 26],
    [48, 5, 18, 20, 20],
    [26, 11, 66, 24, 18],
    [-24, 16, 96, 18, 18],
    [10, 22, 140, 32, 26]
  ]
  for (const [x, y, z, w, d] of isl) {
    list.push(part(x, y - 0.5, z, w, 1, d, '#4b974b'))
    list.push(part(x, y - 3, z, w - 2, 4, d - 2, '#7c5c3b'))
    list.push(part(x, y - 6.5, z, w - 8, 3, d - 8, '#6d6e6c'))
    list.push(part(x, y - 9, z, w - 14, 2, d - 14, '#5d5e5c'))
    for (let i = 0; i < 2; i++) tree(list, x + (r() - 0.5) * (w - 8), y, z + (r() - 0.5) * (d - 8), 0.9 + r() * 0.3)
    for (let i = 0; i < 5; i++) {
      const fc = ['#f2f3f3', '#f5cd30', '#c4281c', '#b480ff'][Math.floor(r() * 4)]
      list.push(part(x + (r() - 0.5) * (w - 4), y + 0.3, z + (r() - 0.5) * (d - 4), 0.6, 0.6, 0.6, fc, true))
    }
  }
  for (let i = 0; i < isl.length - 1; i++) {
    const a = isl[i], b = isl[i + 1]
    const n = 7
    for (let k = 1; k < n; k++) {
      const t = k / n
      const x = a[0] + (b[0] - a[0]) * t
      const y = a[1] + (b[1] - a[1]) * t
      const z = a[2] + (b[2] - a[2]) * t
      const inA = Math.abs(x - a[0]) < a[3] / 2 + 2 && Math.abs(z - a[2]) < a[4] / 2 + 2
      const inB = Math.abs(x - b[0]) < b[3] / 2 + 2 && Math.abs(z - b[2]) < b[4] / 2 + 2
      if (inA || inB) continue
      list.push(part(x, y - 0.5, z, 4, 1, 4, '#a0744a'))
    }
  }
  const top = isl[isl.length - 1]
  list.push(part(top[0], top[1] + 0.5, top[2], 6, 1, 6, '#f5cd30'))
  list.push(part(top[0], top[1] + 4, top[2] - 2.5, 0.5, 6, 0.5, '#e0e0e0'))
  list.push(part(top[0] + 1.5, top[1] + 6.2, top[2] - 2.5, 2.6, 1.6, 0.2, '#c4281c', true))
  return {
    name: 'Sky Islands',
    desc: 'Hop across floating islands.',
    sky: '#8ec9ff', fog: [70, 280],
    spawn: [0, 0, 0],
    thumb: { eye: [-26, 22, -28], target: [12, 4, 20] },
    parts: list
  }
}

function makeTown() {
  const list = []
  const r = rng(5)
  list.push(part(0, -0.5, 0, 340, 1, 340, '#5a9a4a'))
  for (let k = -4; k <= 3; k++) {
    const c = k * 40 + 20
    list.push(part(0, 0.1, c, 330, 0.2, 10, '#3d3d40'))
    list.push(part(c, 0.11, 0, 10, 0.22, 330, '#3d3d40'))
    for (let t = -160; t <= 160; t += 8) {
      const near = Math.abs(((t - 20) % 40 + 40) % 40) < 7 || Math.abs(((t - 20) % 40 + 40) % 40) > 33
      if (near) continue
      list.push(part(t, 0.21, c, 4, 0.02, 0.4, '#e8c547', true))
      list.push(part(c, 0.23, t, 0.4, 0.02, 4, '#e8c547', true))
    }
  }
  const walls = ['#c9c2b5', '#a65f4a', '#7d8b99', '#d9d4c7', '#8a6f5a', '#e0b98a', '#6f7f6b', '#b5a28c']
  for (let i = -3; i <= 3; i++) {
    for (let j = -3; j <= 3; j++) {
      const cx = i * 40, cz = j * 40
      list.push(part(cx, 0.3, cz, 30, 0.6, 30, '#b9b9b9'))
      if ((i === 0 && j === 0) || (i === 1 && j === -1)) {
        list.push(part(cx, 0.7, cz, 26, 0.2, 26, '#5fae4f'))
        tree(list, cx - 7, 0.8, cz - 7)
        tree(list, cx + 7, 0.8, cz + 6, 1.2)
        tree(list, cx - 6, 0.8, cz + 8, 0.9)
        list.push(part(cx + 4, 1.3, cz - 6, 5, 0.4, 1.6, '#7a5230'))
        list.push(part(cx + 4, 2.1, cz - 6.7, 5, 1.2, 0.3, '#7a5230'))
        continue
      }
      const two = r() < 0.5
      const spots = two ? [[cx - 7, cz], [cx + 7, cz]] : [[cx, cz]]
      for (const [bx, bz] of spots) {
        const w = two ? 10 + Math.floor(r() * 3) : 14 + Math.floor(r() * 10)
        const d = 12 + Math.floor(r() * 12)
        const floors = 3 + Math.floor(r() * (two ? 5 : 9))
        const h = floors * 4 + 1
        const wc = walls[Math.floor(r() * walls.length)]
        const y0 = 0.6
        list.push(part(bx, y0 + h / 2, bz, w, h, d, wc))
        list.push(part(bx, y0 + h + 0.3, bz, w + 0.6, 0.6, d + 0.6, shade(wc, 0.7)))
        list.push(part(bx, y0 + 2.5, bz + d / 2 + 0.06, 2.4, 5, 0.12, '#3a2a20', true))
        for (let f = 1; f < floors; f++) {
          const wy = y0 + f * 4 + 2
          list.push(part(bx, wy, bz + d / 2 + 0.06, w - 2, 1.8, 0.12, '#86b6dc', true))
          list.push(part(bx, wy, bz - d / 2 - 0.06, w - 2, 1.8, 0.12, '#86b6dc', true))
          list.push(part(bx + w / 2 + 0.06, wy, bz, 0.12, 1.8, d - 2, '#86b6dc', true))
          list.push(part(bx - w / 2 - 0.06, wy, bz, 0.12, 1.8, d - 2, '#86b6dc', true))
        }
      }
    }
  }
  for (let i = -3; i <= 3; i++) {
    for (let j = -3; j <= 3; j++) {
      const x = i * 40 + 13.5, z = j * 40 + 13.5
      list.push(part(x, 4.6, z, 0.4, 8, 0.4, '#2e2e30'))
      list.push(part(x, 8.9, z, 1.2, 0.6, 1.2, '#f3e6a0'))
    }
  }
  return {
    name: 'Block Town',
    desc: 'Explore a little city.',
    sky: '#a8d4ff', fog: [70, 300],
    spawn: [20, 0.3, 20],
    thumb: { eye: [48, 26, 62], target: [10, 8, 10] },
    parts: list
  }
}

const maps = [makeBaseplate(), makeIslands(), makeTown()]

let scene = null

function loadScene(map) {
  if (scene) gl.deleteBuffer(scene.buf)
  const data = []
  for (const p of map.parts) pushBox(data, p.p, p.s, p.c)
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
  const solids = map.parts.filter(p => !p.nc).map(p => ({
    min: [p.p[0] - p.s[0] / 2, p.p[1] - p.s[1] / 2, p.p[2] - p.s[2] / 2],
    max: [p.p[0] + p.s[0] / 2, p.p[1] + p.s[1] / 2, p.p[2] + p.s[2] / 2]
  }))
  scene = { map, buf, count: data.length / 9, solids, sky: hex(map.sky) }
}

const skin = hex('#f5cd30'), shirt = hex('#0d69ac'), pants = hex('#a4bd47'), black = hex('#1b1b1b')
const sunDir = norm([0.45, 0.8, 0.35])

let drawList = []

function cube(m, c) {
  drawList.push([m, c])
}

function drawGuy(x, y, z, face, swing, air) {
  const root = mul(trans(x, y, z), rotY(face))
  const put = (m, c) => cube(mul(root, m), c)
  put(mul(trans(0, 3, 0), scl(2, 2, 1)), shirt)
  put(mul(trans(0, 4.6, 0), scl(1.2, 1.2, 1.2)), skin)
  put(mul(trans(-0.25, 4.75, 0.61), scl(0.16, 0.26, 0.02)), black)
  put(mul(trans(0.25, 4.75, 0.61), scl(0.16, 0.26, 0.02)), black)
  put(mul(trans(0, 4.3, 0.61), scl(0.45, 0.08, 0.02)), black)
  for (const s of [-1, 1]) {
    const leg = air ? 0.3 * s : swing * s
    put(mul(trans(0.5 * s, 2, 0), mul(rotX(leg), mul(trans(0, -1, 0), scl(1, 2, 1)))), pants)
    const arm = air ? -2.9 : -swing * s
    put(mul(trans(1.5 * s, 3.5, 0), mul(rotX(arm), mul(trans(0, -0.5, 0), scl(1, 2, 1)))), skin)
  }
}

function render(eye, target, w, h, shadow) {
  gl.viewport(0, 0, w, h)
  const sky = scene.sky
  gl.clearColor(sky[0], sky[1], sky[2], 1)
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
  gl.enable(gl.DEPTH_TEST)
  gl.uniformMatrix4fv(loc.proj, false, persp(1.15, w / h, 0.3, 1000))
  gl.uniformMatrix4fv(loc.viewm, false, lookAt(eye, target))
  gl.uniform3fv(loc.sky, sky)
  gl.uniform3fv(loc.cam, eye)
  gl.uniform2fv(loc.fog, scene.map.fog)
  gl.uniform3fv(loc.sun, sunDir)
  gl.uniform1f(loc.alpha, 1)

  bindBuf(scene.buf, true)
  gl.uniformMatrix4fv(loc.model, false, ident())
  gl.drawArrays(gl.TRIANGLES, 0, scene.count)

  bindBuf(cubeBuf, false)
  for (const [m, c] of drawList) {
    gl.vertexAttrib3f(loc.col, c[0], c[1], c[2])
    gl.uniformMatrix4fv(loc.model, false, m)
    gl.drawArrays(gl.TRIANGLES, 0, 36)
  }
  drawList = []

  if (shadow) {
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    gl.depthMask(false)
    gl.vertexAttrib3f(loc.col, 0, 0, 0)
    gl.uniform1f(loc.alpha, shadow.a)
    gl.uniformMatrix4fv(loc.model, false, shadow.m)
    gl.drawArrays(gl.TRIANGLES, 0, 36)
    gl.depthMask(true)
    gl.disable(gl.BLEND)
  }
}

const plr = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 0, ground: false, walk: 0, swing: 0 }
const cam = { yaw: 0.6, pitch: 0.35, dist: 16 }
const r = 0.95, tall = 5.2

function spawn() {
  const s = scene.map.spawn
  plr.x = s[0]; plr.y = s[1] + 0.5; plr.z = s[2]
  plr.vx = plr.vy = plr.vz = 0
  plr.face = Math.PI
  cam.yaw = Math.PI * 0.15 + plr.face + Math.PI
}

function hits(b) {
  return plr.x - r < b.max[0] && plr.x + r > b.min[0] &&
    plr.y < b.max[1] && plr.y + tall > b.min[1] &&
    plr.z - r < b.max[2] && plr.z + r > b.min[2]
}

function moveFlat(axis, d) {
  if (!d) return
  const key = axis === 0 ? 'x' : 'z'
  plr[key] += d
  for (const b of scene.solids) {
    if (!hits(b)) continue
    const up = b.max[1] - plr.y
    if (plr.ground && up > 0 && up <= 1.1) {
      plr.y = b.max[1]
      continue
    }
    plr[key] = d > 0 ? b.min[axis] - r - 0.001 : b.max[axis] + r + 0.001
  }
}

function moveUp(d) {
  plr.y += d
  plr.ground = false
  for (const b of scene.solids) {
    if (!hits(b)) continue
    if (d < 0) {
      plr.y = b.max[1]
      plr.ground = true
    } else {
      plr.y = b.min[1] - tall - 0.001
    }
    plr.vy = 0
  }
}

function groundBelow() {
  let best = -Infinity
  for (const b of scene.solids) {
    if (plr.x < b.min[0] || plr.x > b.max[0] || plr.z < b.min[2] || plr.z > b.max[2]) continue
    if (b.max[1] <= plr.y + 0.01 && b.max[1] > best) best = b.max[1]
  }
  return best
}

function ray(o, d, far) {
  let best = far
  for (const b of scene.solids) {
    let t0 = 0, t1 = best, ok = true
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-6) {
        if (o[i] < b.min[i] || o[i] > b.max[i]) { ok = false; break }
        continue
      }
      let a = (b.min[i] - o[i]) / d[i], c = (b.max[i] - o[i]) / d[i]
      if (a > c) [a, c] = [c, a]
      t0 = Math.max(t0, a)
      t1 = Math.min(t1, c)
      if (t0 > t1) { ok = false; break }
    }
    if (ok && t0 > 0 && t0 < best) best = t0
  }
  return best
}

const stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 }
const look = { id: null, x: 0, y: 0 }
const keys = {}
let jumpHeld = false

function moveInput() {
  let mx = stick.dx / 50, my = -stick.dy / 50
  if (keys.w || keys.arrowup) my += 1
  if (keys.s || keys.arrowdown) my -= 1
  if (keys.d || keys.arrowright) mx += 1
  if (keys.a || keys.arrowleft) mx -= 1
  const l = Math.hypot(mx, my)
  if (l > 1) { mx /= l; my /= l }
  return [mx, my]
}

function wrap(a) {
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}

function step(dt) {
  const [mx, my] = moveInput()
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw)
  const rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw)
  const dx = fx * my + rx * mx, dz = fz * my + rz * mx
  const amt = Math.min(1, Math.hypot(dx, dz))
  if (amt > 0.05) plr.face += wrap(Math.atan2(dx, dz) - plr.face) * Math.min(1, dt * 14)
  plr.vx = dx * 16
  plr.vz = dz * 16
  if ((jumpHeld || keys[' ']) && plr.ground) {
    plr.vy = 50
    plr.ground = false
  }
  plr.vy = Math.max(plr.vy - 196.2 * dt, -160)

  const fast = Math.max(Math.abs(plr.vx), Math.abs(plr.vy), Math.abs(plr.vz)) * dt
  const n = Math.max(1, Math.ceil(fast / 0.4))
  const h = dt / n
  for (let i = 0; i < n; i++) {
    moveFlat(0, plr.vx * h)
    moveFlat(2, plr.vz * h)
    moveUp(plr.vy * h)
  }
  if (plr.y < -90) spawn()

  const moving = amt > 0.05 && plr.ground
  if (moving) plr.walk += dt * 11 * amt
  const want = moving ? Math.sin(plr.walk) * 0.9 * amt : 0
  plr.swing += (want - plr.swing) * Math.min(1, dt * 18)
}

function camera() {
  const t = [plr.x, plr.y + 4.5, plr.z]
  const cp = Math.cos(cam.pitch)
  const d = [Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp]
  let dist = cam.dist
  const hit = ray(t, d, dist + 0.5)
  if (hit < dist + 0.5) dist = Math.max(1.2, hit - 0.5)
  return [[t[0] + d[0] * dist, t[1] + d[1] * dist, t[2] + d[2] * dist], t]
}

function shadowFor() {
  const g = groundBelow()
  if (g === -Infinity) return null
  const gap = plr.y - g
  if (gap > 40) return null
  return {
    a: 0.28 * (1 - gap / 40),
    m: mul(trans(plr.x, g + 0.03, plr.z), mul(rotY(plr.face), scl(2.6, 0.02, 1.4)))
  }
}

function frameScene(w, h) {
  drawGuy(plr.x, plr.y, plr.z, plr.face, plr.swing, !plr.ground && Math.abs(plr.vy) > 2)
  const [eye, target] = camera()
  render(eye, target, w, h, shadowFor())
}

let running = false
let last = 0

function loop(t) {
  if (!running) return
  const dt = Math.min((t - last) / 1000 || 0, 1 / 30)
  last = t
  step(dt)
  frameScene(view.width, view.height)
  requestAnimationFrame(loop)
}

function fit() {
  const k = Math.min(window.devicePixelRatio || 1, 2)
  view.width = Math.floor(innerWidth * k)
  view.height = Math.floor(innerHeight * k)
}

const menu = document.getElementById('menu')
const game = document.getElementById('game')
const title = document.getElementById('title')

function play(i) {
  loadScene(maps[i])
  spawn()
  title.textContent = maps[i].name
  menu.classList.add('hidden')
  game.classList.remove('hidden')
  fit()
  running = true
  last = performance.now()
  requestAnimationFrame(loop)
}

function leave() {
  running = false
  stick.id = look.id = null
  stick.dx = stick.dy = 0
  jumpHeld = false
  document.getElementById('stick').style.display = 'none'
  game.classList.add('hidden')
  menu.classList.remove('hidden')
}

window.handleBack = function () {
  if (running) {
    leave()
    return true
  }
  return false
}

function thumbs() {
  const row = document.getElementById('games')
  maps.forEach((m, i) => {
    loadScene(m)
    spawn()
    const s = m.spawn
    plr.face = Math.atan2(m.thumb.eye[0] - s[0], m.thumb.eye[2] - s[2])
    view.width = 480
    view.height = 270
    drawGuy(plr.x, plr.y, plr.z, plr.face, 0, false)
    render(m.thumb.eye, m.thumb.target, 480, 270, shadowFor())
    const url = view.toDataURL('image/jpeg', 0.85)
    const card = document.createElement('div')
    card.className = 'card'
    card.innerHTML = `<img src="${url}"><div class="name">${m.name}</div><div class="desc">${m.desc}</div>`
    card.addEventListener('click', () => play(i))
    row.appendChild(card)
  })
}

const stickEl = document.getElementById('stick')
const knob = document.getElementById('knob')
const jumpEl = document.getElementById('jump')

function showStick() {
  stickEl.style.display = 'block'
  stickEl.style.left = stick.x - 60 + 'px'
  stickEl.style.top = stick.y - 60 + 'px'
  knob.style.transform = `translate(${stick.dx}px, ${stick.dy}px)`
}

game.addEventListener('touchstart', e => {
  e.preventDefault()
  for (const t of e.changedTouches) {
    if (t.target.closest('button')) continue
    if (t.clientX < innerWidth * 0.45 && stick.id === null) {
      stick.id = t.identifier
      stick.x = t.clientX; stick.y = t.clientY
      stick.dx = stick.dy = 0
      showStick()
    } else if (look.id === null) {
      look.id = t.identifier
      look.x = t.clientX; look.y = t.clientY
    }
  }
}, { passive: false })

game.addEventListener('touchmove', e => {
  e.preventDefault()
  for (const t of e.changedTouches) {
    if (t.identifier === stick.id) {
      let dx = t.clientX - stick.x, dy = t.clientY - stick.y
      const l = Math.hypot(dx, dy)
      if (l > 50) { dx *= 50 / l; dy *= 50 / l }
      stick.dx = dx; stick.dy = dy
      showStick()
    } else if (t.identifier === look.id) {
      cam.yaw -= (t.clientX - look.x) * 0.009
      cam.pitch = Math.min(1.35, Math.max(-0.15, cam.pitch + (t.clientY - look.y) * 0.007))
      look.x = t.clientX; look.y = t.clientY
    }
  }
}, { passive: false })

function endTouch(e) {
  for (const t of e.changedTouches) {
    if (t.identifier === stick.id) {
      stick.id = null
      stick.dx = stick.dy = 0
      stickEl.style.display = 'none'
    }
    if (t.identifier === look.id) look.id = null
  }
}
game.addEventListener('touchend', endTouch)
game.addEventListener('touchcancel', endTouch)

jumpEl.addEventListener('touchstart', e => { e.preventDefault(); jumpHeld = true; jumpEl.classList.add('down') }, { passive: false })
jumpEl.addEventListener('touchend', e => { e.preventDefault(); jumpHeld = false; jumpEl.classList.remove('down') }, { passive: false })
jumpEl.addEventListener('touchcancel', () => { jumpHeld = false; jumpEl.classList.remove('down') })

document.getElementById('back').addEventListener('click', leave)
document.getElementById('reset').addEventListener('click', () => spawn())

let mouseDown = false, mx0 = 0, my0 = 0
view.addEventListener('mousedown', e => { mouseDown = true; mx0 = e.clientX; my0 = e.clientY })
addEventListener('mouseup', () => { mouseDown = false })
addEventListener('mousemove', e => {
  if (!mouseDown) return
  cam.yaw -= (e.clientX - mx0) * 0.009
  cam.pitch = Math.min(1.35, Math.max(-0.15, cam.pitch + (e.clientY - my0) * 0.007))
  mx0 = e.clientX; my0 = e.clientY
})
addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true })
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false })
view.addEventListener('wheel', e => { cam.dist = Math.min(40, Math.max(6, cam.dist + e.deltaY * 0.02)) })

addEventListener('resize', () => { if (running) fit() })

thumbs()
