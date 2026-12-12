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
    about: 'The classic grey baseplate. Climb the rainbow stairs, jump up the floating steps and explore. Nothing to do but hang out.',
    genre: 'Sandbox', likes: 94,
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
    about: 'Jump from island to island across the sky and reach the flag on the highest island. Fall off and you go back to the start.',
    genre: 'Obby', likes: 91,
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
    about: 'A little block city with roads, tall buildings, parks and street lamps. Walk around and explore every street.',
    genre: 'Town and City', likes: 88,
    sky: '#a8d4ff', fog: [70, 300],
    spawn: [20, 0.3, 20],
    thumb: { eye: [48, 26, 62], target: [10, 8, 10] },
    parts: list
  }
}

const maps = [makeBaseplate(), makeIslands(), makeTown()]
const ids = ['baseplate', 'islands', 'town']
const genres = [['Social', 'Hangout'], ['Obby & Platformer', 'Classic Obby'], ['Roleplay & Avatar Sim', 'Town and City']]
maps.forEach((m, i) => {
  m.id = ids[i]
  m.tpl = i
  m.genre = genres[i][0]
  m.sub = genres[i][1]
})

const stage = {
  name: 'Stage', sky: '#000000', clear: 0, fog: [200, 400], spawn: [0, 0, 0],
  parts: []
}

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

const black = hex('#1b1b1b')
const defaultLook = { head: '#f5cd30', torso: '#0d69ac', larm: '#f5cd30', rarm: '#f5cd30', lleg: '#a4bd47', rleg: '#a4bd47' }
let look = Object.assign({}, defaultLook)
const sunDir = norm([0.45, 0.8, 0.35])

let drawList = []

function cube(m, c) {
  drawList.push([m, c])
}

function drawGuy(x, y, z, face, swing, air) {
  const root = mul(trans(x, y, z), rotY(face))
  const put = (m, c) => cube(mul(root, m), c)
  put(mul(trans(0, 3, 0), scl(2, 2, 1)), hex(look.torso))
  put(mul(trans(0, 4.6, 0), scl(1.2, 1.2, 1.2)), hex(look.head))
  put(mul(trans(-0.25, 4.75, 0.61), scl(0.16, 0.26, 0.02)), black)
  put(mul(trans(0.25, 4.75, 0.61), scl(0.16, 0.26, 0.02)), black)
  put(mul(trans(0, 4.3, 0.61), scl(0.45, 0.08, 0.02)), black)
  for (const s of [-1, 1]) {
    const leg = air ? 0.3 * s : swing * s
    put(mul(trans(0.5 * s, 2, 0), mul(rotX(leg), mul(trans(0, -1, 0), scl(1, 2, 1)))), hex(s < 0 ? look.rleg : look.lleg))
    const arm = air ? -2.9 : -swing * s
    put(mul(trans(1.5 * s, 3.5, 0), mul(rotX(arm), mul(trans(0, -0.5, 0), scl(1, 2, 1)))), hex(s < 0 ? look.rarm : look.larm))
  }
}

function render(eye, target, w, h, shadow) {
  gl.viewport(0, 0, w, h)
  const sky = scene.sky
  const a = scene.map.clear === 0 ? 0 : 1
  gl.clearColor(sky[0] * a, sky[1] * a, sky[2] * a, a)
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
const drag = { id: null, x: 0, y: 0 }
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
  if (plr.y < -90) {
    fallSound()
    spawn()
  }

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

const $ = id => document.getElementById(id)

let who = ''

function load(key, def) {
  try {
    const v = localStorage.getItem('rotori_' + (who ? 'u_' + who + '_' : '') + key)
    return v === null ? def : JSON.parse(v)
  } catch (e) {
    return def
  }
}

function save(key, v) {
  try { localStorage.setItem('rotori_' + (who ? 'u_' + who + '_' : '') + key, JSON.stringify(v)) } catch (e) {}
}

let settings = {}
let recent = []
let visits = {}
let favs = {}
let votes = {}
let hearts = {}

function orient(land) {
  try { if (window.Android) window.Android.setLandscape(land) } catch (e) {}
}

let toastTimer = 0
function toast(t) {
  const el = $('toast')
  el.textContent = t
  el.classList.remove('hidden')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2200)
}

function shareText(t) {
  try {
    if (window.Android) return window.Android.share(t)
    if (navigator.share) return navigator.share({ text: t })
  } catch (e) {}
  toast('Sharing works in the app')
}

let audio = null
function fallSound() {
  if (!settings.sound) return
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)()
    const o = audio.createOscillator(), g = audio.createGain()
    const t = audio.currentTime
    o.type = 'square'
    o.frequency.setValueAtTime(520, t)
    o.frequency.exponentialRampToValueAtTime(140, t + 0.28)
    g.gain.setValueAtTime(0.12, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3)
    o.connect(g).connect(audio.destination)
    o.start(t)
    o.stop(t + 0.32)
  } catch (e) {}
}

function fit() {
  const k = Math.min(window.devicePixelRatio || 1, settings.gfx)
  view.width = Math.floor(innerWidth * k)
  view.height = Math.floor(innerHeight * k)
}

const shotDefs = [
  {
    icon: { eye: [7, 5.5, 9], target: [0, 3.6, 1], guy: [0, 1, 0] },
    shots: [
      { eye: [22, 14, 26], target: [6, 2, -2], guy: [0, 1, 0] },
      { eye: [24, 12, 8], target: [38, 6, -12], guy: [37, 6, -12] },
      { eye: [-12, 18, 30], target: [-30, 12, 48], guy: [-30, 16.5, 48, true] }
    ],
    tall: { eye: [28, 13, 6], target: [43, 8, -12], guy: [43, 10, -12, true] }
  },
  {
    icon: { eye: [6, 4.5, 8], target: [0, 3, 0], guy: [0, 0, 0] },
    shots: [
      { eye: [-26, 22, -28], target: [12, 4, 20], guy: [0, 0, 0] },
      { eye: [12, 22, 42], target: [26, 10, 66], guy: [26, 11, 66] },
      { eye: [30, 36, 112], target: [10, 22, 140], guy: [12, 22, 138] }
    ],
    tall: { eye: [6, 8, -14], target: [21, 5, 8], guy: [20.6, 5, 7.7, true] }
  },
  {
    icon: { eye: [25, 5.5, 27], target: [20, 3.5, 20], guy: [20, 0.3, 20] },
    shots: [
      { eye: [48, 26, 62], target: [10, 8, 10], guy: [20, 0.3, 20] },
      { eye: [-8, 3, 20], target: [40, 8, 20], guy: [12, 0.3, 20] },
      { eye: [70, 70, 70], target: [0, 0, 0], guy: [20, 0.3, 20] }
    ],
    tall: { eye: [21, 2.4, 32], target: [20, 14, 0], guy: [20, 0.3, 24] }
  }
]

function snap(def, w, h) {
  const g = def.guy
  plr.x = g[0]; plr.y = g[1]; plr.z = g[2]
  plr.face = Math.atan2(def.eye[0] - g[0], def.eye[2] - g[2])
  view.width = w
  view.height = h
  drawGuy(g[0], g[1], g[2], plr.face, g[3] ? 0 : 0.5, !!g[3])
  render(def.eye, def.target, w, h, shadowFor())
  return view.toDataURL('image/jpeg', 0.82)
}

const pics = []

function makePics() {
  maps.forEach((m, i) => {
    const d = shotDefs[i]
    loadScene(m)
    pics[i] = {
      icon: snap(d.icon, 256, 256),
      shots: d.shots.map(s => snap(s, 640, 360)),
      tall: snap(d.tall, 405, 720)
    }
  })
}

let worlds = []

function loadData() {
  look = Object.assign({}, defaultLook, load('look', {}))
  settings = Object.assign({ name: who || 'Player', sens: 1, gfx: 1.5, sound: 1, bg: 0 }, load('settings', {}))
  recent = load('recentIds', [])
  visits = load('visitsById', {})
  favs = load('favs', {})
  votes = load('votes', {})
  hearts = load('hearts', {})
  worlds = load('customWorlds', []).map((w, i) => ({
    id: w.id || 'w' + i + '_' + String(w.name || '').replace(/\W/g, ''),
    name: String(w.name || 'My World').slice(0, 28),
    template: Math.max(0, Math.min(2, Number(w.template) || 0)),
    created: w.created || '12/11/2026'
  }))
}

function allGames() {
  const list = maps.slice()
  for (const w of worlds) {
    const base = maps[w.template]
    list.push(Object.assign({}, base, {
      id: w.id,
      name: w.name,
      desc: 'A world made in Rotori Build.',
      about: `${w.name} was made in Rotori Build, starting from the ${base.name} map.`,
      genre: 'My Creation',
      sub: base.name,
      likes: 0,
      custom: true,
      created: w.created
    }))
  }
  return list
}

let games = []
function refreshGames() { games = allGames() }
function game_(id) { return games.find(g => g.id === id) }
function picsOf(g) { return pics[g.tpl] }

function rating(g) {
  const v = votes[g.id] || 0
  if (g.custom) return v === 1 ? '100%' : v === -1 ? '0%' : '--'
  return Math.max(0, Math.min(100, g.likes + v)) + '%'
}

function rateNum(g) {
  const r = parseInt(rating(g))
  return isNaN(r) ? -1 : r
}

const upIcon = '<svg viewBox="0 0 24 24"><path d="M2 10h4v11H2zm6 11h9.5a2 2 0 0 0 2-1.6l1.4-7A2 2 0 0 0 19 10h-5.5l.9-4.3A1.8 1.8 0 0 0 11.5 4L8 10z"/></svg>'

function wideCard(g) {
  const el = document.createElement('div')
  el.className = 'card'
  el.innerHTML = `<img src="${picsOf(g).shots[0]}" alt=""><div class="name"></div><div class="meta">${upIcon}<span>${rating(g)} Rating</span></div>`
  el.querySelector('.name').textContent = g.name
  el.addEventListener('click', () => openSheet(g.id))
  return el
}

function sqCard(g) {
  const el = document.createElement('div')
  el.className = 'card sq'
  el.innerHTML = `<img src="${picsOf(g).icon}" alt=""><div class="name"></div><div class="meta">${upIcon}<span>${rating(g)}</span></div>`
  el.querySelector('.name').textContent = g.name
  el.addEventListener('click', () => openSheet(g.id))
  return el
}

function rankRow(g, n, sub) {
  const el = document.createElement('button')
  el.className = 'rankRow'
  el.innerHTML = `${n ? `<span class="num">${n}</span>` : ''}<img src="${picsOf(g).icon}" alt=""><div class="txt"><b></b><div class="meta">${sub}</div></div>`
  el.querySelector('b').textContent = g.name
  el.addEventListener('click', () => openSheet(g.id))
  return el
}

function fill(id, items) {
  const el = $(id)
  el.innerHTML = ''
  items.forEach(x => el.appendChild(x))
  return items.length
}

function fillHome() {
  fill('recList', games.filter(g => !g.custom).map(wideCard))
  const cont = recent.map(game_).filter(Boolean)
  $('contSort').classList.toggle('hidden', !fill('contList', cont.map(sqCard)))
  $('mineSort').classList.toggle('hidden', !fill('mineList', games.filter(g => g.custom).map(sqCard)))

  const top = games.filter(g => rateNum(g) >= 0).sort((a, b) => rateNum(b) - rateNum(a))
  fill('topList', top.map((g, i) => rankRow(g, i + 1, `${upIcon}<span>${rating(g)} Rating</span>`)))
  const played = games.filter(g => visits[g.id]).sort((a, b) => visits[b.id] - visits[a.id])
  if (!fill('playedList', played.map((g, i) => rankRow(g, i + 1, `<span>${visits[g.id]} visit${visits[g.id] === 1 ? '' : 's'}</span>`)))) {
    $('playedList').innerHTML = '<div class="emptyLine">Games you play show up here.</div>'
  }
}

function showSub(name) {
  document.querySelectorAll('.subtabs button').forEach(b => b.classList.toggle('on', b.dataset.sub === name))
  $('sub-foryou').classList.toggle('hidden', name !== 'foryou')
  $('sub-charts').classList.toggle('hidden', name !== 'charts')
}

document.querySelectorAll('.subtabs button').forEach(b => b.addEventListener('click', () => showSub(b.dataset.sub)))

const moments = [
  { id: 'baseplate', cap: 'Almost at the top of the rainbow stairs' },
  { id: 'islands', cap: 'One more jump to the next island' },
  { id: 'town', cap: 'Block Town looks huge from down here' }
]

const heart = '<svg viewBox="0 0 24 24" class="line"><path d="M12 20s-7.5-4.6-8.8-9.4C2.4 7.4 4.4 4.5 7.4 4.5c2 0 3.5 1.2 4.6 2.8 1.1-1.6 2.6-2.8 4.6-2.8 3 0 5 2.9 4.2 6.1C19.5 15.4 12 20 12 20z"/></svg>'
const shareIcon = '<svg viewBox="0 0 24 24" class="line"><path d="M14 5v4C7 9 4 13 3.5 19c2-3 5-4.5 10.5-4.5V19l7-7z"/></svg>'

function fillMoments() {
  const feed = $('feed')
  feed.innerHTML = ''
  moments.forEach((mo, i) => {
    const g = game_(mo.id)
    const el = document.createElement('div')
    el.className = 'moment'
    el.innerHTML = `
      <img src="${picsOf(g).tall}" alt="">
      <div class="shade"></div>
      <div class="mSide">
        <button class="${hearts[i] ? 'on' : ''}" data-act="heart">${heart}<span>Like</span></button>
        <button data-act="share">${shareIcon}<span>Share</span></button>
      </div>
      <div class="mInfo">
        <div class="mUser"><span class="mark"><span></span></span>Rotori</div>
        <div class="mCap"></div>
        <div class="mGame">
          <img src="${picsOf(g).icon}" alt="">
          <div class="txt"><b></b><div class="meta">${upIcon}<span>${rating(g)}</span></div></div>
          <button class="join">Join</button>
        </div>
      </div>`
    el.querySelector('.mCap').textContent = mo.cap
    el.querySelector('.mGame b').textContent = g.name
    el.querySelector('.join').addEventListener('click', () => join(g.id))
    el.querySelector('.mGame img').addEventListener('click', () => openSheet(g.id))
    el.querySelector('[data-act=heart]').addEventListener('click', e => {
      hearts[i] = !hearts[i]
      save('hearts', hearts)
      e.currentTarget.classList.toggle('on', !!hearts[i])
    })
    el.querySelector('[data-act=share]').addEventListener('click', () => shareText(`Come play ${g.name} on Rotori!`))
    feed.appendChild(el)
  })
}

let tpl = 0

function fillBuild() {
  fill('templates', maps.map((m, i) => {
    const b = document.createElement('button')
    b.className = 'tpl' + (i === tpl ? ' on' : '')
    b.innerHTML = `<img src="${pics[i].icon}" alt=""><span></span>`
    b.querySelector('span').textContent = m.name
    b.addEventListener('click', () => { tpl = i; fillBuild() })
    return b
  }))
  const mine = games.filter(g => g.custom)
  if (!fill('myWorlds', mine.map(g => rankRow(g, 0, `<span>From ${g.sub}</span>`)))) {
    $('myWorlds').innerHTML = '<div class="emptyLine">Worlds you create show up here.</div>'
  }
}

function today() {
  const d = new Date()
  return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`
}

$('createForm').addEventListener('submit', e => {
  e.preventDefault()
  const name = $('worldName').value.trim().slice(0, 28)
  if (!name) {
    toast('Give your world a name first')
    return
  }
  const w = { id: 'w' + Date.now(), name, template: tpl, created: today() }
  worlds.push(w)
  save('customWorlds', worlds)
  $('worldName').value = ''
  $('worldName').blur()
  refreshGames()
  fillBuild()
  toast(`${name} created`)
  openSheet(w.id)
})

const bodyParts = [['head', 'Head'], ['torso', 'Torso'], ['larm', 'Left Arm'], ['rarm', 'Right Arm'], ['lleg', 'Left Leg'], ['rleg', 'Right Leg']]
const palette = [
  '#f5cd30', '#fdea8d', '#cc8e69', '#a05f35', '#7c5c46', '#563c2b',
  '#ffffff', '#a3a2a5', '#635f62', '#1b2a35', '#c4281c', '#ff66cc',
  '#da8541', '#e29b40', '#4b974b', '#a4bd47', '#287f47', '#00ffff',
  '#0d69ac', '#6e99ca', '#2154b9', '#6b327c', '#b480ff', '#111111'
]
const backgrounds = [
  'linear-gradient(#3d6ef2, #1a2c6b)',
  'linear-gradient(#2a2c33, #16171b)',
  'linear-gradient(#ff9a5a, #a8355a)',
  'linear-gradient(#61d39c, #1d6655)',
  'linear-gradient(#b980ff, #47287f)',
  'linear-gradient(#ffd86b, #c2782a)',
  'linear-gradient(#9fdcff, #3f86c9)'
]
let pickPart = 'torso'
let avSpin = 0.5

function drawAvatar() {
  loadScene(stage)
  view.width = 540
  view.height = 680
  drawGuy(0, 0, 0, avSpin, 0, false)
  render([0, 3.2, 8.6], [0, 2.7, 0], 540, 680, null)
  $('avImg').src = view.toDataURL('image/png')

  view.width = 160
  view.height = 160
  drawGuy(0, 0, 0, 0.35, 0, false)
  render([0, 4.75, 3], [0, 4.55, 0], 160, 160, null)
  const head = view.toDataURL('image/png')
  document.querySelectorAll('img.head').forEach(img => { img.src = head })
}

function fillMe() {
  $('meStage').style.background = backgrounds[settings.bg] || backgrounds[0]
  fill('bgSwatches', backgrounds.map((bg, i) => {
    const b = document.createElement('button')
    b.style.background = bg
    b.className = i === settings.bg ? 'on' : ''
    b.addEventListener('click', () => { settings.bg = i; saveSettings(); fillMe() })
    return b
  }))
  fill('partBtns', bodyParts.map(([key, label]) => {
    const b = document.createElement('button')
    b.textContent = label
    b.className = key === pickPart ? 'on' : ''
    b.addEventListener('click', () => { pickPart = key; fillMe() })
    return b
  }))
  fill('swatches', palette.map(c => {
    const b = document.createElement('button')
    b.style.background = c
    b.className = look[pickPart] === c ? 'on' : ''
    b.addEventListener('click', () => {
      look[pickPart] = c
      save('look', look)
      fillMe()
      drawAvatar()
    })
    return b
  }))
  const played = Object.keys(visits).filter(k => visits[k] && game_(k))
  $('statGames').textContent = played.length
  $('statVisits').textContent = played.reduce((n, k) => n + visits[k], 0)
  const favGames = games.filter(g => favs[g.id])
  $('statFavs').textContent = favGames.length
  if (!fill('favList', favGames.map(sqCard))) $('favList').innerHTML = '<div class="emptyLine">Tap Favorite on a game to save it here.</div>'
}

$('rotL').addEventListener('click', () => { avSpin -= 0.6; drawAvatar() })
$('rotR').addEventListener('click', () => { avSpin += 0.6; drawAvatar() })
$('avReset').addEventListener('click', () => {
  look = Object.assign({}, defaultLook)
  save('look', look)
  fillMe()
  drawAvatar()
})

function showName() {
  document.querySelectorAll('.uname').forEach(el => { el.textContent = settings.name })
  const acc = accounts()[who]
  const handle = acc ? acc.name : 'player'
  document.querySelectorAll('.handle').forEach(el => { el.textContent = handle })
}

let tab = 'home'

function openTab(name) {
  tab = name
  document.querySelectorAll('.nav').forEach(b => b.classList.toggle('on', b.dataset.tab === name))
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('hidden', t.id !== 'tab-' + name))
  $('content').classList.toggle('full', name === 'moments')
  $('content').scrollTop = 0
  if (name === 'home') fillHome()
  if (name === 'moments') fillMoments()
  if (name === 'build') fillBuild()
  if (name === 'me') fillMe()
}

document.querySelectorAll('.nav').forEach(b => b.addEventListener('click', () => openTab(b.dataset.tab)))

document.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.goto === 'charts') showSub('charts')
  else openTab(b.dataset.goto)
}))

$('addFriends').addEventListener('click', () => toast("Friends need online play, which Rotori doesn't have yet"))

let cur = null
let slide = 0

const howTo = 'How to Play:\nMove with the joystick on the left side of the screen.\nDrag on the right side to turn the camera.\nTap the jump button to jump, or hold it to keep jumping.\nFall off the map and you respawn at the start.'

function openSheet(id) {
  const g = game_(id)
  if (!g) return
  cur = g
  const p = picsOf(g)
  $('gIcon').src = p.icon
  $('gTitle').textContent = g.name
  fill('slides', p.shots.map(src => {
    const img = document.createElement('img')
    img.src = src
    return img
  }))
  $('slides').scrollLeft = 0
  slide = 0
  fill('dots', p.shots.map((s, i) => {
    const d = document.createElement('span')
    if (i === 0) d.className = 'on'
    return d
  }))
  updateVotes()
  updateFav()
  $('evImg').src = p.shots[1]
  $('evDate').textContent = 'Sat, Dec 12'
  $('evTitle').textContent = 'ROTORI 1.2'
  $('evSub').textContent = 'New home, Moments, Build and Me tabs'
  $('gDesc').textContent = `${g.about}\n\n${howTo}`
  $('gDesc').classList.remove('full')
  $('moreBtn').textContent = 'more'
  const rows = [
    ['Visits', visits[g.id] || 0],
    ['Content Maturity', 'Minimal'],
    ['Developer', g.custom ? settings.name : 'Rotori Studios'],
    ['Server Size', 1],
    ['Genre', g.genre],
    ['Subgenre', g.sub],
    ['Created', g.custom ? g.created : '12/11/2026'],
    ['Updated', g.custom ? g.created : '12/12/2026'],
    ['Voice Chat', 'Not Supported'],
    ['Camera', 'Not Supported']
  ]
  fill('info', rows.map(([k, v]) => {
    const r = document.createElement('div')
    r.className = 'infoRow'
    r.innerHTML = '<span></span><b></b>'
    r.querySelector('span').textContent = k
    r.querySelector('b').textContent = v
    return r
  }))
  fill('alsoList', games.filter(x => x.id !== g.id).map(sqCard))
  $('menuDelete').classList.toggle('hidden', !g.custom)
  $('dotsMenu').classList.add('hidden')
  $('sheetBody').scrollTop = 0
  $('sheetDim').classList.remove('hidden')
  $('sheet').classList.add('open')
}

function closeSheet() {
  $('sheet').classList.remove('open')
  $('sheetDim').classList.add('hidden')
  $('dotsMenu').classList.add('hidden')
  openTab(tab)
}

function sheetOpen() {
  return $('sheet').classList.contains('open')
}

$('sheetClose').addEventListener('click', closeSheet)
$('sheetDim').addEventListener('click', closeSheet)

$('slides').addEventListener('scroll', () => {
  const el = $('slides')
  const i = Math.round(el.scrollLeft / el.clientWidth)
  if (i === slide) return
  slide = i
  document.querySelectorAll('#dots span').forEach((d, k) => d.classList.toggle('on', k === i))
})

function updateVotes() {
  const v = votes[cur.id] || 0
  $('likePct').textContent = rating(cur)
  $('upBtn').classList.toggle('on', v === 1)
  $('downBtn').classList.toggle('on', v === -1)
}

function vote(n) {
  votes[cur.id] = votes[cur.id] === n ? 0 : n
  save('votes', votes)
  updateVotes()
}

$('upBtn').addEventListener('click', () => vote(1))
$('downBtn').addEventListener('click', () => vote(-1))

function updateFav() {
  const on = !!favs[cur.id]
  $('favBtn').classList.toggle('on', on)
  $('favBtn').querySelector('span').textContent = on ? 'Favorited' : 'Favorite'
  $('menuFav').querySelector('span').textContent = on ? 'Unfavorite' : 'Favorite'
}

function toggleFav() {
  favs[cur.id] = !favs[cur.id]
  if (!favs[cur.id]) delete favs[cur.id]
  save('favs', favs)
  updateFav()
}

$('favBtn').addEventListener('click', toggleFav)
$('menuFav').addEventListener('click', () => { toggleFav(); $('dotsMenu').classList.add('hidden') })

function shareGame() {
  shareText(`Come play ${cur.name} on Rotori!`)
  $('dotsMenu').classList.add('hidden')
}

$('shareBtn').addEventListener('click', shareGame)
$('menuShare').addEventListener('click', shareGame)

$('menuDelete').addEventListener('click', () => {
  const name = cur.name
  worlds = worlds.filter(w => w.id !== cur.id)
  save('customWorlds', worlds)
  recent = recent.filter(x => x !== cur.id)
  save('recentIds', recent)
  refreshGames()
  closeSheet()
  toast(`${name} deleted`)
})

$('dotsBtn').addEventListener('click', () => $('dotsMenu').classList.toggle('hidden'))

$('moreBtn').addEventListener('click', () => {
  const full = $('gDesc').classList.toggle('full')
  $('moreBtn').textContent = full ? 'less' : 'more'
})

$('playBtn').addEventListener('click', () => join(cur.id))

function fillSearch() {
  const q = $('searchInput').value.trim().toLowerCase()
  const found = games.filter(g => !q || g.name.toLowerCase().includes(q) || g.genre.toLowerCase().includes(q))
  if (!fill('searchList', found.map(g => rankRow(g, 0, `${upIcon}<span>${rating(g)}</span>`)))) {
    $('searchList').innerHTML = '<div class="emptyLine">No results. Try another word.</div>'
  }
}

$('searchOpen').addEventListener('click', () => {
  $('search').classList.remove('hidden')
  $('searchInput').value = ''
  fillSearch()
  $('searchInput').focus()
})
$('searchInput').addEventListener('input', fillSearch)
$('searchBack').addEventListener('click', () => { $('searchInput').blur(); $('search').classList.add('hidden') })
$('searchList').addEventListener('click', () => $('search').classList.add('hidden'))

$('bellOpen').addEventListener('click', () => $('bell').classList.remove('hidden'))
$('bellBack').addEventListener('click', () => $('bell').classList.add('hidden'))

function drawer(on) {
  $('drawer').classList.toggle('open', on)
  $('drawerDim').classList.toggle('hidden', !on)
  if (!on) $('nameInput').blur()
}

$('menuOpen').addEventListener('click', () => drawer(true))
$('drawerDim').addEventListener('click', () => drawer(false))

function saveSettings() {
  save('settings', settings)
}

$('nameInput').addEventListener('change', () => {
  const v = $('nameInput').value.trim().slice(0, 20)
  settings.name = v || 'Player'
  $('nameInput').value = settings.name
  saveSettings()
  showName()
})

$('sensInput').addEventListener('input', () => {
  settings.sens = parseFloat($('sensInput').value)
  saveSettings()
})

function markSeg(id, attr, val) {
  document.querySelectorAll(`#${id} button`).forEach(b => b.classList.toggle('on', parseFloat(b.dataset[attr]) === val))
}

document.querySelectorAll('#gfx button').forEach(b => b.addEventListener('click', () => {
  settings.gfx = parseFloat(b.dataset.q)
  saveSettings()
  markSeg('gfx', 'q', settings.gfx)
}))

document.querySelectorAll('#snd button').forEach(b => b.addEventListener('click', () => {
  settings.sound = parseFloat(b.dataset.s)
  saveSettings()
  markSeg('snd', 's', settings.sound)
}))

const app = $('app')
const gameEl = $('game')
let playing = null
let paused = false

function join(id) {
  const g = game_(id)
  if (!g) return
  playing = g
  visits[id] = (visits[id] || 0) + 1
  save('visitsById', visits)
  recent = [id].concat(recent.filter(x => x !== id)).slice(0, 10)
  save('recentIds', recent)

  orient(true)
  $('loadImg').src = picsOf(g).icon
  $('loadTitle').textContent = g.name
  $('loading').classList.remove('hidden')

  setTimeout(() => {
    loadScene(g)
    spawn()
    $('chatLog').innerHTML = ''
    sysMsg(`Welcome to ${g.name}!`)
    sysMsg(`${settings.name} joined the game.`)
    app.classList.add('hidden')
    $('sheet').classList.add('hidden')
    $('sheetDim').classList.add('hidden')
    gameEl.classList.remove('hidden')
    $('pause').classList.add('hidden')
    fit()
    running = true
    paused = false
    last = performance.now()
    requestAnimationFrame(loop)
    setTimeout(() => $('loading').classList.add('hidden'), 300)
  }, 1400)
}

function leave() {
  running = false
  paused = false
  stick.id = drag.id = null
  stick.dx = stick.dy = 0
  jumpHeld = false
  $('stick').style.display = 'none'
  $('chatInput').blur()
  orient(false)
  gameEl.classList.add('hidden')
  app.classList.remove('hidden')
  $('sheet').classList.remove('hidden')
  openTab(tab)
  openSheet(playing.id)
}

function pause(on) {
  paused = on
  $('pause').classList.toggle('hidden', !on)
  stick.id = drag.id = null
  stick.dx = stick.dy = 0
  jumpHeld = false
  $('stick').style.display = 'none'
}

$('menuBtn').addEventListener('click', () => pause(true))
$('resumeBtn').addEventListener('click', () => pause(false))
$('resetBtn').addEventListener('click', () => { pause(false); fallSound(); spawn() })
$('leaveBtn').addEventListener('click', leave)

function addLine(html) {
  const log = $('chatLog')
  const line = document.createElement('div')
  line.innerHTML = html
  log.appendChild(line)
  while (log.children.length > 40) log.removeChild(log.firstChild)
  log.scrollTop = log.scrollHeight
}

function esc(t) {
  return t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
}

function sysMsg(t) {
  addLine(`<span class="sys">${esc(t)}</span>`)
}

$('chatBtn').addEventListener('click', () => {
  const closed = $('chat').classList.toggle('closed')
  $('chatBtn').classList.toggle('on', !closed)
  if (!closed) $('chatInput').focus()
})

$('chatForm').addEventListener('submit', e => {
  e.preventDefault()
  const t = $('chatInput').value.trim()
  if (t) addLine(`<b>${esc(settings.name)}:</b> ${esc(t)}`)
  $('chatInput').value = ''
  $('chatInput').blur()
})

window.handleBack = function () {
  if (running) {
    pause(!paused)
    return true
  }
  if (!$('dotsMenu').classList.contains('hidden')) {
    $('dotsMenu').classList.add('hidden')
    return true
  }
  for (const id of ['search', 'bell']) {
    if (!$(id).classList.contains('hidden')) {
      $(id).classList.add('hidden')
      return true
    }
  }
  if ($('drawer').classList.contains('open')) {
    drawer(false)
    return true
  }
  if (sheetOpen()) {
    closeSheet()
    return true
  }
  if (tab !== 'home') {
    openTab('home')
    return true
  }
  if (!$('sub-charts').classList.contains('hidden')) {
    showSub('foryou')
    return true
  }
  return false
}

function loop(t) {
  if (!running) return
  const dt = Math.min((t - last) / 1000 || 0, 1 / 30)
  last = t
  if (!paused) step(dt)
  frameScene(view.width, view.height)
  requestAnimationFrame(loop)
}

const stickEl = $('stick')
const knob = $('knob')
const jumpEl = $('jump')

function showStick() {
  stickEl.style.display = 'block'
  stickEl.style.left = stick.x - 60 + 'px'
  stickEl.style.top = stick.y - 60 + 'px'
  knob.style.transform = `translate(${stick.dx}px, ${stick.dy}px)`
}

function turnCam(dx, dy) {
  cam.yaw -= dx * 0.009 * settings.sens
  cam.pitch = Math.min(1.35, Math.max(-0.15, cam.pitch + dy * 0.007 * settings.sens))
}

gameEl.addEventListener('touchstart', e => {
  if (paused || e.target.closest('button, input, #pause')) return
  e.preventDefault()
  $('chatInput').blur()
  for (const t of e.changedTouches) {
    if (t.clientX < innerWidth * 0.45 && stick.id === null) {
      stick.id = t.identifier
      stick.x = t.clientX; stick.y = t.clientY
      stick.dx = stick.dy = 0
      showStick()
    } else if (drag.id === null) {
      drag.id = t.identifier
      drag.x = t.clientX; drag.y = t.clientY
    }
  }
}, { passive: false })

gameEl.addEventListener('touchmove', e => {
  if (paused) return
  e.preventDefault()
  for (const t of e.changedTouches) {
    if (t.identifier === stick.id) {
      let dx = t.clientX - stick.x, dy = t.clientY - stick.y
      const l = Math.hypot(dx, dy)
      if (l > 50) { dx *= 50 / l; dy *= 50 / l }
      stick.dx = dx; stick.dy = dy
      showStick()
    } else if (t.identifier === drag.id) {
      turnCam(t.clientX - drag.x, t.clientY - drag.y)
      drag.x = t.clientX; drag.y = t.clientY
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
    if (t.identifier === drag.id) drag.id = null
  }
}
gameEl.addEventListener('touchend', endTouch)
gameEl.addEventListener('touchcancel', endTouch)

jumpEl.addEventListener('touchstart', e => { e.preventDefault(); jumpHeld = true; jumpEl.classList.add('down') }, { passive: false })
jumpEl.addEventListener('touchend', e => { e.preventDefault(); jumpHeld = false; jumpEl.classList.remove('down') }, { passive: false })
jumpEl.addEventListener('touchcancel', () => { jumpHeld = false; jumpEl.classList.remove('down') })

let mouseDown = false, mx0 = 0, my0 = 0
view.addEventListener('mousedown', e => { mouseDown = true; mx0 = e.clientX; my0 = e.clientY })
addEventListener('mouseup', () => { mouseDown = false })
addEventListener('mousemove', e => {
  if (!mouseDown || paused) return
  turnCam(e.clientX - mx0, e.clientY - my0)
  mx0 = e.clientX; my0 = e.clientY
})
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return
  keys[e.key.toLowerCase()] = true
})
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false })
view.addEventListener('wheel', e => { cam.dist = Math.min(40, Math.max(6, cam.dist + e.deltaY * 0.02)) })

addEventListener('resize', () => { if (running) fit() })


function sha256(msg) {
  const k = [], h = []
  const frac = x => ((x - Math.floor(x)) * 4294967296) | 0
  for (let n = 2, found = 0; found < 64; n++) {
    let prime = true
    for (let f = 2; f * f <= n; f++) if (n % f === 0) { prime = false; break }
    if (!prime) continue
    if (found < 8) h[found] = frac(Math.pow(n, 1 / 2))
    k[found] = frac(Math.pow(n, 1 / 3))
    found++
  }
  const bytes = new TextEncoder().encode(msg)
  const len = bytes.length
  const total = ((len + 9 + 63) >> 6) << 4
  const words = new Array(total).fill(0)
  for (let i = 0; i < len; i++) words[i >> 2] |= bytes[i] << (24 - (i % 4) * 8)
  words[len >> 2] |= 0x80 << (24 - (len % 4) * 8)
  words[total - 1] = len * 8
  const w = new Array(64)
  for (let i = 0; i < total; i += 16) {
    let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7]
    for (let j = 0; j < 64; j++) {
      if (j < 16) {
        w[j] = words[i + j] | 0
      } else {
        const x = w[j - 15], y = w[j - 2]
        const s0 = (x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ (x >>> 3)
        const s1 = (y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ (y >>> 10)
        w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0
      }
      const S1 = (e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)
      const ch = (e & f) ^ (~e & g)
      const t1 = (hh + S1 + ch + k[j] + w[j]) | 0
      const S0 = (a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const t2 = (S0 + maj) | 0
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0
    }
    h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0
    h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0
  }
  return h.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('')
}

function hashPass(pass, salt) {
  let out = salt + ':' + pass
  for (let i = 0; i < 3000; i++) out = sha256(salt + out)
  return out
}

function rawGet(key, def) {
  try {
    const v = localStorage.getItem('rotori_' + key)
    return v === null ? def : JSON.parse(v)
  } catch (e) {
    return def
  }
}

function rawSet(key, v) {
  try { localStorage.setItem('rotori_' + key, JSON.stringify(v)) } catch (e) {}
}

function accounts() {
  return rawGet('accounts', {})
}

const oldKeys = ['look', 'settings', 'recentIds', 'visitsById', 'favs', 'votes', 'hearts', 'customWorlds']

function moveOldData(user) {
  for (const key of oldKeys) {
    try {
      const v = localStorage.getItem('rotori_' + key)
      if (v !== null) localStorage.setItem('rotori_u_' + user + '_' + key, v)
    } catch (e) {}
  }
}

function checkName(name) {
  if (name.length < 3 || name.length > 20) return 'Usernames must be 3 to 20 characters.'
  if (!/^[A-Za-z0-9_]+$/.test(name)) return 'Only letters, numbers and _ are allowed.'
  if (name.startsWith('_') || name.endsWith('_')) return "Usernames can't start or end with _."
  if ((name.match(/_/g) || []).length > 1) return 'Usernames can have at most one _.'
  if (accounts()[name.toLowerCase()]) return 'This username is already taken.'
  return ''
}

function checkPass(pass, name) {
  if (pass.length < 8) return 'Passwords must be at least 8 characters.'
  if (name && pass.toLowerCase().includes(name.toLowerCase())) return "Your password can't contain your username."
  return ''
}

function salt() {
  const a = new Uint8Array(16)
  try { crypto.getRandomValues(a) } catch (e) { for (let i = 0; i < 16; i++) a[i] = Math.random() * 256 }
  return Array.from(a, x => x.toString(16).padStart(2, '0')).join('')
}

function authPage(name) {
  for (const id of ['welcome', 'signup', 'login']) $(id).classList.toggle('hidden', id !== name)
  for (const id of ['suName', 'suPass', 'liName', 'liPass']) $(id).value = ''
  for (const id of ['suNameErr', 'suPassErr', 'liErr']) $(id).textContent = ''
  document.querySelectorAll('.field').forEach(f => f.classList.remove('bad'))
  for (const id of ['suPass', 'liPass']) $(id).type = 'password'
  document.querySelectorAll('.eye').forEach(b => b.classList.remove('on'))
}

function fillWelcome() {
  const tiles = []
  for (let r = 0; r < 4; r++) pics.forEach(p => tiles.push(p.shots[r % 3], p.icon))
  $('mosaic').innerHTML = tiles.map(src => `<img src="${src}" alt="">`).join('')
}

function enter(user) {
  who = user
  rawSet('session', user)
  loadData()
  $('nameInput').value = settings.name
  $('sensInput').value = settings.sens
  refreshGames()
  drawAvatar()
  showName()
  markSeg('gfx', 'q', settings.gfx)
  markSeg('snd', 's', settings.sound)
  for (const id of ['welcome', 'signup', 'login']) $(id).classList.add('hidden')
  app.classList.remove('hidden')
  showSub('foryou')
  openTab('home')
}

function logOut() {
  drawer(false)
  if (sheetOpen()) closeSheet()
  rawSet('session', '')
  who = ''
  app.classList.add('hidden')
  authPage('welcome')
}

$('goSignup').addEventListener('click', () => authPage('signup'))
$('goLogin').addEventListener('click', () => authPage('login'))
$('suBack').addEventListener('click', () => authPage('welcome'))
$('liBack').addEventListener('click', () => authPage('welcome'))
$('toLogin').addEventListener('click', () => authPage('login'))
$('toSignup').addEventListener('click', () => authPage('signup'))
$('logOut').addEventListener('click', logOut)

document.querySelectorAll('.eye').forEach(b => b.addEventListener('click', () => {
  const input = b.parentElement.querySelector('input')
  const show = input.type === 'password'
  input.type = show ? 'text' : 'password'
  b.classList.toggle('on', show)
}))

function liveCheck() {
  const name = $('suName').value.trim()
  const pass = $('suPass').value
  const nErr = name ? checkName(name) : ''
  const pErr = pass ? checkPass(pass, name) : ''
  $('suNameErr').textContent = nErr
  $('suPassErr').textContent = pErr
  $('suName').parentElement.classList.toggle('bad', !!nErr)
  $('suPass').parentElement.classList.toggle('bad', !!pErr)
}

$('suName').addEventListener('input', liveCheck)
$('suPass').addEventListener('input', liveCheck)

$('signupForm').addEventListener('submit', e => {
  e.preventDefault()
  const name = $('suName').value.trim()
  const pass = $('suPass').value
  const nErr = checkName(name)
  const pErr = checkPass(pass, name)
  liveCheck()
  if (nErr || pErr) {
    if (!name) $('suNameErr').textContent = 'Pick a username.'
    if (!pass) $('suPassErr').textContent = 'Pick a password.'
    return
  }
  const all = accounts()
  const first = Object.keys(all).length === 0
  const user = name.toLowerCase()
  const s = salt()
  all[user] = { name, salt: s, hash: hashPass(pass, s), created: today() }
  rawSet('accounts', all)
  if (first) moveOldData(user)
  who = user
  const st = load('settings', {})
  if (!st.name || st.name === 'Player') {
    st.name = name
    save('settings', st)
  }
  $('suName').blur()
  $('suPass').blur()
  enter(user)
  toast(`Welcome to Rotori, ${name}!`)
})

$('loginForm').addEventListener('submit', e => {
  e.preventDefault()
  const user = $('liName').value.trim().toLowerCase()
  const pass = $('liPass').value
  const acc = accounts()[user]
  if (!user || !pass) {
    $('liErr').textContent = 'Enter your username and password.'
    return
  }
  if (!acc || hashPass(pass, acc.salt) !== acc.hash) {
    $('liErr').textContent = 'Incorrect username or password.'
    return
  }
  $('liName').blur()
  $('liPass').blur()
  enter(user)
})

$('forgot').addEventListener('click', () => {
  $('liErr').textContent = "Accounts are only saved on this phone right now, so passwords can't be reset yet. Make a new account if you forgot it."
})

const oldBack = window.handleBack
window.handleBack = function () {
  if (!$('signup').classList.contains('hidden') || !$('login').classList.contains('hidden')) {
    authPage('welcome')
    return true
  }
  if (!$('welcome').classList.contains('hidden')) return false
  return oldBack()
}

orient(false)
makePics()
fillWelcome()
$('chat').classList.add('closed')
const session = rawGet('session', '')
if (session && accounts()[session]) enter(session)
else {
  app.classList.add('hidden')
  authPage('welcome')
}
