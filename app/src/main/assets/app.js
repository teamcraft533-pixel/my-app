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
  try {
    localStorage.setItem('rotori_' + (who ? 'u_' + who + '_' : '') + key, JSON.stringify(v))
    return true
  } catch (e) {
    return false
  }
}

let settings = {}
let recent = []
let visits = {}
let favs = {}
let votes = {}
let follows = {}
let owned = {}
let coins = 0
let outfits = []
let moments = []
let dms = {}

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

function esc(t) {
  return String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
}

function strSeed(s) {
  let h = 7
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 2654435761)
  return h >>> 0
}

function short(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace('.0', '') + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace('.0', '') + 'K'
  return String(n)
}

function today() {
  const d = new Date()
  return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`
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
  },
  {
    icon: { eye: [5, 5, 7], target: [0, 3.4, 0], guy: [0, 0, 0] },
    shots: [
      { eye: [-14, 12, -12], target: [0, 0, 30], guy: [0, 0, 0] },
      { eye: [34, 26, 30], target: [0, 0, 80], guy: [0, 0, 0] },
      { eye: [-40, 14, 90], target: [0, 2, 130], guy: [0, 0, 0] }
    ],
    tall: { eye: [3, 7, -12], target: [0, 3, 22], guy: [0, 0, 0, true] }
  },
  {
    icon: { eye: [14, 5.5, 18], target: [10, 3.6, 12], guy: [10, 0, 12] },
    shots: [
      { eye: [28, 14, 38], target: [0, 4, 0], guy: [10, 0, 12] },
      { eye: [0, 34, 86], target: [0, 0, 0], guy: [10, 0, 12] },
      { eye: [-14, 5, 52], target: [-30, 1, 30], guy: [-22, 0, 40] }
    ],
    tall: { eye: [13, 3, 24], target: [0, 7, 0], guy: [9, 0, 15] }
  },
  {
    icon: { eye: [13, 6.6, 5], target: [8.5, 4.6, 0], guy: [8.5, 1, 0] },
    shots: [
      { eye: [44, 34, 44], target: [0, 32, 0], guy: [8.5, 1, 0] },
      { eye: [30, 8, 28], target: [0, 14, 0], guy: [8.5, 1, 0] },
      { eye: [22, 96, 24], target: [0, 80, 0], guy: [2, 81, 2] }
    ],
    tall: { eye: [18, 3, 18], target: [0, 40, 0], guy: [8.5, 1, 0] }
  }
]

function snap(def, w, h) {
  const g = def.guy
  plr.x = g[0]; plr.y = g[1]; plr.z = g[2]
  plr.face = Math.atan2(def.eye[0] - g[0], def.eye[2] - g[2])
  view.width = w
  view.height = h
  drawGuy(g[0], g[1], g[2], plr.face, g[3] ? 0 : 0.5, !!g[3], snapLook)
  render(def.eye, def.target, w, h, shadowFor())
  return view.toDataURL('image/jpeg', 0.82)
}

const pics = []
let snapLook = null

function makePics() {
  snapLook = Object.assign({}, defaultLook, { top: 'tee', bottom: 'jeans', acc: { hat: 'cap' } })
  maps.forEach((m, i) => {
    const d = shotDefs[i]
    loadScene(m)
    pics[i] = {
      icon: snap(d.icon, 256, 256),
      shots: d.shots.map(s => snap(s, 640, 360)),
      tall: snap(d.tall, 405, 720)
    }
  })
  snapLook = null
}

const slots = [
  { id: 'hat', name: 'Head', kind: 'acc' },
  { id: 'face', name: 'Face', kind: 'acc' },
  { id: 'neck', name: 'Neck', kind: 'acc' },
  { id: 'back', name: 'Back', kind: 'acc' },
  { id: 'top', name: 'Top', kind: 'cloth' },
  { id: 'bottom', name: 'Bottom', kind: 'cloth' }
]

const items = [
  { id: 'hair', name: 'Brown Hair', slot: 'hat', price: 0, boxes: [[0, 5.18, -0.05, 1.32, 0.42, 1.34, '#5a3a22'], [0, 4.55, -0.62, 1.32, 1.2, 0.16, '#5a3a22'], [0.62, 4.9, -0.1, 0.12, 0.7, 1.1, '#5a3a22'], [-0.62, 4.9, -0.1, 0.12, 0.7, 1.1, '#5a3a22']] },
  { id: 'blonde', name: 'Long Blonde Hair', slot: 'hat', price: 0, boxes: [[0, 5.2, -0.05, 1.34, 0.42, 1.36, '#f0cf6a'], [0, 4.1, -0.64, 1.36, 2.2, 0.18, '#f0cf6a'], [0.64, 4.6, -0.1, 0.14, 1.4, 1.1, '#f0cf6a'], [-0.64, 4.6, -0.1, 0.14, 1.4, 1.1, '#f0cf6a']] },
  { id: 'cap', name: 'Blue Cap', slot: 'hat', price: 0, boxes: [[0, 5.33, 0, 1.28, 0.42, 1.28, '#2154b9'], [0, 5.17, 0.8, 1.1, 0.08, 0.6, '#2154b9']] },
  { id: 'fedora', name: 'White Fedora', slot: 'hat', price: 25, boxes: [[0, 5.22, 0, 2, 0.08, 2, '#f2f2f2'], [0, 5.52, 0, 1.2, 0.56, 1.2, '#f2f2f2'], [0, 5.33, 0, 1.23, 0.15, 1.23, '#1b1b1b']] },
  { id: 'tophat', name: 'Top Hat', slot: 'hat', price: 40, boxes: [[0, 5.23, 0, 1.9, 0.08, 1.9, '#1b1b1b'], [0, 5.85, 0, 1.15, 1.2, 1.15, '#1b1b1b'], [0, 5.4, 0, 1.17, 0.2, 1.17, '#c4281c']] },
  { id: 'santa', name: 'Santa Hat', slot: 'hat', price: 15, boxes: [[0, 5.24, 0, 1.36, 0.22, 1.36, '#ffffff'], [0, 5.55, 0, 1.15, 0.45, 1.15, '#c4281c'], [0.1, 5.9, -0.1, 0.75, 0.35, 0.75, '#c4281c'], [0.25, 6.15, -0.25, 0.35, 0.35, 0.35, '#ffffff']] },
  { id: 'viking', name: 'Viking Helmet', slot: 'hat', price: 35, boxes: [[0, 5.3, 0, 1.32, 0.38, 1.32, '#8a8a8a'], [0.82, 5.45, 0, 0.32, 0.3, 0.3, '#f2e6c8'], [-0.82, 5.45, 0, 0.32, 0.3, 0.3, '#f2e6c8'], [0.95, 5.78, 0, 0.22, 0.42, 0.22, '#f2e6c8'], [-0.95, 5.78, 0, 0.22, 0.42, 0.22, '#f2e6c8']] },
  { id: 'crown', name: 'Gold Crown', slot: 'hat', price: 90, boxes: [[0, 5.35, 0, 1.3, 0.3, 1.3, '#f5cd30'], [0.5, 5.65, 0.5, 0.22, 0.32, 0.22, '#f5cd30'], [-0.5, 5.65, 0.5, 0.22, 0.32, 0.22, '#f5cd30'], [0.5, 5.65, -0.5, 0.22, 0.32, 0.22, '#f5cd30'], [-0.5, 5.65, -0.5, 0.22, 0.32, 0.22, '#f5cd30'], [0, 5.38, 0.66, 0.2, 0.2, 0.04, '#c4281c']] },
  { id: 'shades', name: 'Cool Shades', slot: 'face', price: 20, boxes: [[0, 4.82, 0.62, 1.12, 0.1, 0.04, '#111111'], [0.27, 4.73, 0.63, 0.42, 0.24, 0.04, '#111111'], [-0.27, 4.73, 0.63, 0.42, 0.24, 0.04, '#111111']] },
  { id: 'glasses', name: 'Round Glasses', slot: 'face', price: 8, boxes: [[0, 4.85, 0.62, 1.1, 0.06, 0.04, '#3a2a20'], [0.27, 4.75, 0.625, 0.36, 0.3, 0.03, '#d8ecff'], [-0.27, 4.75, 0.625, 0.36, 0.3, 0.03, '#d8ecff'], [0.27, 4.75, 0.63, 0.12, 0.2, 0.03, '#1b1b1b'], [-0.27, 4.75, 0.63, 0.12, 0.2, 0.03, '#1b1b1b']] },
  { id: 'mask', name: 'Ninja Mask', slot: 'face', price: 30, boxes: [[0, 4.25, 0.61, 1.22, 0.5, 0.04, '#222428']] },
  { id: 'scarf', name: 'Red Scarf', slot: 'neck', price: 12, boxes: [[0, 4.08, 0, 1.5, 0.3, 1.2, '#c4281c'], [0.35, 3.7, 0.56, 0.3, 0.6, 0.08, '#c4281c']] },
  { id: 'bowtie', name: 'Bow Tie', slot: 'neck', price: 6, boxes: [[0.18, 3.85, 0.53, 0.3, 0.22, 0.06, '#c4281c'], [-0.18, 3.85, 0.53, 0.3, 0.22, 0.06, '#c4281c'], [0, 3.85, 0.54, 0.12, 0.12, 0.06, '#8f1d14']] },
  { id: 'chain', name: 'Gold Chain', slot: 'neck', price: 50, boxes: [[0, 3.82, 0.52, 0.9, 0.08, 0.04, '#f5cd30'], [0.42, 3.6, 0.52, 0.08, 0.4, 0.04, '#f5cd30'], [-0.42, 3.6, 0.52, 0.08, 0.4, 0.04, '#f5cd30'], [0, 3.32, 0.53, 0.3, 0.3, 0.05, '#f5cd30']] },
  { id: 'cape', name: 'Hero Cape', slot: 'back', price: 35, boxes: [[0, 2.85, -0.58, 1.9, 2.6, 0.1, '#c4281c'], [0, 3.95, -0.4, 2, 0.15, 0.4, '#c4281c']] },
  { id: 'backpack', name: 'Green Backpack', slot: 'back', price: 18, boxes: [[0, 3.1, -0.82, 1.4, 1.5, 0.6, '#287f47'], [0, 2.7, -1.14, 1, 0.6, 0.08, '#1f6337']] },
  { id: 'wings', name: 'Angel Wings', slot: 'back', price: 75, boxes: [[1.15, 3.6, -0.75, 1.5, 1.8, 0.12, '#ffffff'], [-1.15, 3.6, -0.75, 1.5, 1.8, 0.12, '#ffffff'], [1.7, 4.1, -0.78, 0.6, 1, 0.1, '#f2f2f2'], [-1.7, 4.1, -0.78, 0.6, 1, 0.1, '#f2f2f2']] },
  { id: 'tee', name: 'Blue T-Shirt', slot: 'top', price: 0, torso: '#0d69ac' },
  { id: 'suit', name: 'White Suit', slot: 'top', price: 30, torso: '#f2f2f2', arms: '#f2f2f2', boxes: [[0, 3.15, 0.51, 0.28, 1.5, 0.02, '#1b1b1b'], [0, 3.9, 0.51, 0.7, 0.2, 0.02, '#1b1b1b']] },
  { id: 'hoodie', name: 'Black Hoodie', slot: 'top', price: 15, torso: '#2a2a2e', arms: '#2a2a2e', boxes: [[0, 2.45, 0.51, 1.2, 0.5, 0.02, '#1f1f22'], [0, 4.05, -0.45, 1.3, 0.4, 0.2, '#2a2a2e']] },
  { id: 'jersey', name: 'Red Jersey', slot: 'top', price: 10, torso: '#c4281c', boxes: [[0, 3.2, 0.51, 0.5, 0.7, 0.02, '#ffffff']] },
  { id: 'jeans', name: 'Blue Jeans', slot: 'bottom', price: 0, legs: '#2154b9' },
  { id: 'blackpants', name: 'Black Pants', slot: 'bottom', price: 5, legs: '#1b1b1b' },
  { id: 'whitepants', name: 'White Pants', slot: 'bottom', price: 10, legs: '#f2f2f2' },
  { id: 'khakis', name: 'Khakis', slot: 'bottom', price: 8, legs: '#c7a46b' }
]
items.forEach(it => { itemById[it.id] = it })

const presets = [
  { name: 'Boy', look: { head: '#cc8e69', torso: '#0d69ac', larm: '#cc8e69', rarm: '#cc8e69', lleg: '#2154b9', rleg: '#2154b9', top: 'hoodie', bottom: 'jeans', acc: { hat: 'hair' } } },
  { name: 'Girl', look: { head: '#fdea8d', torso: '#ff66cc', larm: '#fdea8d', rarm: '#fdea8d', lleg: '#1b1b1b', rleg: '#1b1b1b', top: 'jersey', bottom: 'blackpants', acc: { hat: 'blonde' } } }
]

const friendList = [
  { id: 'f1', name: 'Mason', user: 'blockymason', game: 'baseplate', look: { head: '#cc8e69', torso: '#0d69ac', larm: '#cc8e69', rarm: '#cc8e69', lleg: '#1b1b1b', rleg: '#1b1b1b', top: 'hoodie', bottom: 'blackpants', acc: { hat: 'cap' } }, hello: 'yo you on?' },
  { id: 'f2', name: 'skyhopper', user: 'skyhopper22', game: 'islands', look: { head: '#f5cd30', torso: '#4b974b', larm: '#f5cd30', rarm: '#f5cd30', lleg: '#a4bd47', rleg: '#a4bd47', acc: { hat: 'viking', back: 'cape' } }, hello: 'race me to the flag on sky islands' },
  { id: 'f3', name: 'Nova', user: 'nova_rae', game: null, look: { head: '#fdea8d', torso: '#b480ff', larm: '#fdea8d', rarm: '#fdea8d', lleg: '#f2f2f2', rleg: '#f2f2f2', top: null, bottom: 'whitepants', acc: { hat: 'blonde', face: 'glasses' } }, hello: 'did you see the new lava map' },
  { id: 'f4', name: 'Tilt', user: 'tiltedtower', game: 'lava', look: { head: '#a05f35', torso: '#1b1b1b', larm: '#a05f35', rarm: '#a05f35', lleg: '#1b1b1b', rleg: '#1b1b1b', top: 'suit', bottom: 'whitepants', acc: { hat: 'fedora' } }, hello: 'gg' },
  { id: 'f5', name: 'Jay', user: 'jaybuilds', offline: true, look: { head: '#563c2b', torso: '#da8541', larm: '#563c2b', rarm: '#563c2b', lleg: '#7c5c46', rleg: '#7c5c46', bottom: 'khakis', acc: { hat: 'santa', neck: 'scarf' } }, hello: 'merry christmas' }
]

const groupChats = [
  { id: 'g1', name: 'Sky Islands Crew', user: '4 members', hello: 'who is racing to the flag?' },
  { id: 'g2', name: 'Block Town RP', user: '7 members', hello: 'meet at the park in 5' }
]

let worlds = []

function loadData() {
  look = Object.assign({}, defaultLook, { top: null, bottom: null, acc: {} }, load('look', {}))
  look.acc = Object.assign({}, look.acc)
  settings = Object.assign({ name: who || 'Player', sens: 1, gfx: 1.5, sound: 1, bg: 0 }, load('settings', {}))
  recent = load('recentIds', [])
  visits = load('visitsById', {})
  favs = load('favs', {})
  votes = load('votes', {})
  follows = load('follows', {})
  owned = load('owned', {})
  coins = load('coins', 100)
  outfits = load('outfits', [])
  moments = load('moments', [])
  dms = load('dms', {})
  worlds = load('customWorlds', []).map((w, i) => ({
    id: w.id || 'w' + i + '_' + String(w.name || '').replace(/\W/g, ''),
    name: String(w.name || 'My World').slice(0, 28),
    template: Math.max(0, Math.min(maps.length - 1, Number(w.template) || 0)),
    created: w.created || '12/11/2026'
  }))
  undoList = []
  redoList = []
}

function allGames() {
  const list = maps.slice()
  for (const w of worlds) {
    const base = maps[w.template]
    list.push(Object.assign({}, base, {
      id: w.id,
      name: w.name,
      about: `${w.name} was made in Rotori Create, starting from the ${base.name} map.`,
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

const statCache = {}
function stat(g) {
  if (g.custom) return { active: 0, visits: visits[g.id] || 0, votes: votes[g.id] ? 1 : 0, size: 1, fresh: 0 }
  if (!statCache[g.id]) {
    const r = rng(strSeed(g.id))
    statCache[g.id] = {
      active: Math.floor(20 + r() * 380),
      visits: Math.floor(4000 + r() * 90000),
      votes: Math.floor(60 + r() * 900),
      size: [10, 12, 20, 30][Math.floor(r() * 4)],
      fresh: r()
    }
  }
  const s = statCache[g.id]
  return Object.assign({}, s, { visits: s.visits + (visits[g.id] || 0), votes: s.votes + (votes[g.id] ? 1 : 0) })
}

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
const userIcon = '<svg viewBox="0 0 24 24"><circle cx="12" cy="7.5" r="4"/><path d="M4 21c.4-5 3.6-8 8-8s7.6 3 8 8z"/></svg>'
const chevR = '<svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7-1.4-1.4 5.6-5.6-5.6-5.6z"/></svg>'
const infoIcon = '<svg viewBox="0 0 24 24" class="line"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8h.01"/></svg>'

let heads = {}

function headShot(lk) {
  view.width = 160
  view.height = 160
  drawGuy(0, 0, 0, 0.35, 0, false, lk)
  render([0, 4.85, 3.1], [0, 4.6, 0], 160, 160, null)
  return view.toDataURL('image/png')
}

let botLooks = []

function makeHeads() {
  loadScene(stage)
  friendList.forEach(f => { heads[f.id] = headShot(Object.assign({}, defaultLook, f.look)) })
  const r = rng(99)
  const skins = ['#f5cd30', '#cc8e69', '#fdea8d', '#a05f35', '#563c2b', '#ffffff']
  const hats = ['cap', 'hair', 'blonde', 'santa', 'fedora', null, 'viking', 'tophat']
  const tops = ['tee', 'hoodie', 'jersey', 'suit', null]
  botLooks = []
  for (let i = 0; i < 12; i++) {
    const skin = skins[Math.floor(r() * skins.length)]
    const lk = Object.assign({}, defaultLook, {
      head: skin, larm: skin, rarm: skin,
      torso: palette[Math.floor(r() * palette.length)],
      top: tops[Math.floor(r() * tops.length)],
      bottom: ['jeans', 'blackpants', 'khakis', null][Math.floor(r() * 4)],
      acc: { hat: hats[Math.floor(r() * hats.length)], face: r() < 0.2 ? 'shades' : null }
    })
    botLooks.push(headShot(lk))
  }
}

function friendIn(g) {
  return friendList.find(f => f.game === g.id)
}

function wideCard(g) {
  const el = document.createElement('div')
  el.className = 'card'
  const f = friendIn(g)
  const meta = f
    ? `<img class="head mini" src="${heads[f.id]}" alt=""><span>${esc(f.name)}</span>`
    : `${upIcon}<span>${rating(g)} Rating</span>`
  el.innerHTML = `<img src="${picsOf(g).shots[0]}" alt=""><div class="name"></div><div class="meta">${meta}</div>`
  el.querySelector('.name').textContent = g.name
  el.addEventListener('click', () => openSheet(g.id))
  return el
}

function sqCard(g) {
  const el = document.createElement('div')
  el.className = 'card sq'
  const s = stat(g)
  el.innerHTML = `<img src="${picsOf(g).icon}" alt=""><div class="name"></div><div class="meta">${upIcon}<span>${rating(g)}</span>${g.custom ? '' : `${userIcon}<span>${s.active}</span>`}</div>`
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

function fill(id, list) {
  const el = typeof id === 'string' ? $(id) : id
  el.innerHTML = ''
  list.forEach(x => el.appendChild(x))
  return list.length
}

function fillFriends() {
  const row = []
  const add = document.createElement('button')
  add.className = 'friend'
  add.innerHTML = `<span class="bubble"><svg viewBox="0 0 24 24" class="line"><circle cx="10" cy="7.5" r="3.5"/><path d="M3.5 20c.5-4 3.2-6 6.5-6 1.6 0 3 .4 4.1 1.3"/><path d="M18 14v6M15 17h6"/></svg><b class="badge">${friendList.length}</b></span><span class="fName">Add Friends</span>`
  add.addEventListener('click', () => toast("Adding friends needs online play, which Rotori doesn't have yet"))
  row.push(add)
  const order = friendList.slice().sort((a, b) => (a.offline ? 2 : a.game ? 0 : 1) - (b.offline ? 2 : b.game ? 0 : 1))
  for (const f of order) {
    const g = f.game ? game_(f.game) : null
    const el = document.createElement('button')
    el.className = 'friend'
    el.innerHTML = `<span class="bubble"><img class="head fill" src="${heads[f.id]}" alt=""></span>${f.offline ? '' : `<i class="dot ${g ? 'green' : 'blue'}"></i>`}<span class="fName"></span><span class="fSub"></span>`
    el.querySelector('.fName').textContent = f.name
    el.querySelector('.fSub').textContent = g ? g.name : f.offline ? 'Offline' : 'Online'
    el.addEventListener('click', () => g ? openSheet(g.id) : openDm(f.id))
    row.push(el)
  }
  fill('friendRow', row)
  $('friendCount').textContent = `(${friendList.length})`
}

function fillHome() {
  fillFriends()
  fill('recList', games.filter(g => !g.custom).map(wideCard))
  const cont = recent.map(game_).filter(Boolean)
  $('contSort').classList.toggle('hidden', !fill('contList', cont.map(sqCard)))
  $('mineSort').classList.toggle('hidden', !fill('mineList', games.filter(g => g.custom).map(sqCard)))
  fillCharts()
}

const sorts = {
  continue: { name: 'Continue', list: () => recent.map(game_).filter(Boolean), empty: 'Games you play show up here.' },
  favorites: { name: 'Favorites', list: () => games.filter(g => favs[g.id]), empty: 'Tap Favorite on a game to save it here.' },
  playing: { name: 'Top Playing Now', sub: 'Results for all devices and locations', info: 'Games with the most people playing right now.', list: () => games.filter(g => !g.custom).sort((a, b) => stat(b).active - stat(a).active) },
  upcoming: { name: 'Up-and-Coming', info: 'Newer games that are picking up players.', list: () => games.filter(g => !g.custom).sort((a, b) => stat(b).fresh - stat(a).fresh) },
  popular: { name: 'Most Popular', info: 'Games with the most visits of all time.', list: () => games.filter(g => !g.custom).sort((a, b) => stat(b).visits - stat(a).visits) },
  rated: { name: 'Top Rated', info: 'Games with the highest like ratio.', list: () => games.filter(g => rateNum(g) >= 0).sort((a, b) => rateNum(b) - rateNum(a)) }
}

function fillCharts() {
  const box = $('sub-charts')
  box.innerHTML = ''
  for (const key of ['playing', 'upcoming', 'popular', 'rated']) {
    const s = sorts[key]
    const head = document.createElement('div')
    head.className = 'chartHead'
    head.innerHTML = `<button class="sortTitle link"><span></span>${chevR}</button><button class="icon infoBtn">${infoIcon}</button>`
    head.querySelector('span').textContent = s.name
    head.querySelector('.link').addEventListener('click', () => openList(key))
    head.querySelector('.infoBtn').addEventListener('click', () => toast(s.info))
    box.appendChild(head)
    if (s.sub) {
      const sub = document.createElement('div')
      sub.className = 'chartSub'
      sub.textContent = s.sub
      box.appendChild(sub)
    }
    const row = document.createElement('div')
    row.className = 'row'
    fill(row, s.list().map(sqCard))
    box.appendChild(row)
  }
}

function showSub(name) {
  document.querySelectorAll('.subtabs button').forEach(b => b.classList.toggle('on', b.dataset.sub === name))
  $('sub-foryou').classList.toggle('hidden', name !== 'foryou')
  $('sub-charts').classList.toggle('hidden', name !== 'charts')
  $('content').scrollTop = 0
}

document.querySelectorAll('.subtabs button').forEach(b => b.addEventListener('click', () => showSub(b.dataset.sub)))
$('contMore').addEventListener('click', () => openList('continue'))
$('friendsTitle').addEventListener('click', () => openProfile())

let listKey = 'continue'

function openList(key) {
  listKey = key
  const s = sorts[key]
  $('listName').textContent = s.name
  $('listTitle').textContent = s.name
  const list = s.list()
  if (!fill('listGrid', list.map(sqCard))) $('listGrid').innerHTML = `<div class="emptyLine">${s.empty || 'Nothing here yet.'}</div>`
  $('listPage').classList.remove('hidden')
  $('listPage').scrollTop = 0
}

$('listBack').addEventListener('click', () => $('listPage').classList.add('hidden'))
$('listDrop').addEventListener('click', () => {
  picker(Object.keys(sorts).map(k => [k, sorts[k].name]), listKey, k => openList(k))
})

function picker(options, cur, done) {
  const sh = $('sortSheet')
  sh.innerHTML = ''
  for (const [key, label] of options) {
    const b = document.createElement('button')
    b.innerHTML = `<span></span><i class="radio${key === cur ? ' on' : ''}"></i>`
    b.querySelector('span').textContent = label
    b.addEventListener('click', () => { closePicker(); done(key) })
    sh.appendChild(b)
  }
  sh.classList.remove('hidden')
  $('sortDim').classList.remove('hidden')
}

function closePicker() {
  $('sortSheet').classList.add('hidden')
  $('sortDim').classList.add('hidden')
}

$('sortDim').addEventListener('click', closePicker)

function fillMoments() {
  const grid = $('momentGrid')
  grid.innerHTML = ''
  moments.forEach((mo, i) => {
    const g = game_(mo.game)
    const el = document.createElement('button')
    el.className = 'momentTile'
    el.innerHTML = `<img src="${mo.img}" alt=""><span></span>`
    el.querySelector('span').textContent = g ? g.name : 'Rotori'
    el.addEventListener('click', () => openMoment(i))
    grid.appendChild(el)
  })
  $('momentEmpty').classList.toggle('hidden', moments.length > 0)
}

let momentAt = 0

function ago(t) {
  const m = Math.floor((Date.now() - t) / 60000)
  if (m < 1) return 'Just now'
  if (m < 60) return m + 'm ago'
  if (m < 1440) return Math.floor(m / 60) + 'h ago'
  return Math.floor(m / 1440) + 'd ago'
}

function openMoment(i) {
  const mo = moments[i]
  if (!mo) return
  momentAt = i
  const g = game_(mo.game)
  $('mvImg').src = mo.img
  $('mvGame').classList.toggle('hidden', !g)
  if (g) {
    $('mvIcon').src = picsOf(g).icon
    $('mvName').textContent = g.name
  }
  $('mvWhen').textContent = ago(mo.when)
  $('momentView').classList.remove('hidden')
}

$('mvBack').addEventListener('click', () => $('momentView').classList.add('hidden'))
$('mvDelete').addEventListener('click', () => {
  moments.splice(momentAt, 1)
  save('moments', moments)
  $('momentView').classList.add('hidden')
  fillMoments()
  toast('Moment deleted')
})
$('mvJoin').addEventListener('click', () => {
  const mo = moments[momentAt]
  $('momentView').classList.add('hidden')
  if (mo) join(mo.game)
})
$('mvIcon').addEventListener('click', () => {
  const mo = moments[momentAt]
  $('momentView').classList.add('hidden')
  if (mo) openSheet(mo.game)
})
$('momentAdd').addEventListener('click', () => toast('Open a game, tap the menu and pick Capture Moment'))
$('momentMore').addEventListener('click', () => $('momentMenu').classList.toggle('hidden'))
$('momentClear').addEventListener('click', () => {
  $('momentMenu').classList.add('hidden')
  if (!moments.length) return toast('No moments to delete')
  moments = []
  save('moments', moments)
  fillMoments()
  toast('All moments deleted')
})

function capture() {
  frameScene(view.width, view.height)
  const c = document.createElement('canvas')
  const w = 480
  c.width = w
  c.height = Math.round(w * view.height / view.width)
  c.getContext('2d').drawImage(view, 0, 0, c.width, c.height)
  const img = c.toDataURL('image/jpeg', 0.72)
  moments.unshift({ img, game: playing.id, when: Date.now() })
  moments = moments.slice(0, 12)
  while (!save('moments', moments) && moments.length > 1) moments.pop()
  toast('Moment captured')
}

function chatsAll() {
  return friendList.concat(groupChats)
}

function lastLine(c) {
  const log = dms[c.id]
  if (log && log.length) return log[log.length - 1]
  return { me: false, t: c.hello, at: 0 }
}

function fillChat() {
  const q = $('chatFind').value.trim().toLowerCase()
  const list = $('chatList')
  list.innerHTML = ''
  const rows = chatsAll().filter(c => !q || c.name.toLowerCase().includes(q))
  rows.sort((a, b) => lastLine(b).at - lastLine(a).at)
  for (const c of rows) {
    const line = lastLine(c)
    const row = document.createElement('button')
    row.className = 'chatRow'
    const pic = heads[c.id] ? `<img class="av" src="${heads[c.id]}" alt="">` : `<span class="av grp">${esc(c.name[0])}</span>`
    const g = c.game ? game_(c.game) : null
    row.innerHTML = `${pic}<div class="txt"><b></b><span></span></div><span class="time"></span>`
    row.querySelector('b').textContent = c.name
    row.querySelector('.txt span').textContent = (line.me ? 'You: ' : '') + line.t
    row.querySelector('.time').textContent = line.at ? ago(line.at) : g ? 'In game' : ''
    row.addEventListener('click', () => openDm(c.id))
    list.appendChild(row)
  }
  if (!rows.length) list.innerHTML = '<div class="emptyLine padX">No chats found.</div>'
}

$('chatFind').addEventListener('input', fillChat)
$('chatNew').addEventListener('click', () => toast('Pick a friend from the list to start chatting'))

let dmWith = null

function openDm(id) {
  const c = chatsAll().find(x => x.id === id)
  if (!c) return
  dmWith = c
  $('dmName').textContent = c.name
  $('dmHandle').textContent = c.user.includes('members') ? c.user : '@' + c.user
  $('dmHead').src = heads[c.id] || ''
  $('dmHead').classList.toggle('hidden', !heads[c.id])
  drawDm()
  $('dm').classList.remove('hidden')
}

function drawDm() {
  const log = $('dmLog')
  log.innerHTML = ''
  const lines = [{ me: false, t: dmWith.hello }].concat(dms[dmWith.id] || [])
  for (const l of lines) {
    const b = document.createElement('div')
    b.className = 'msg' + (l.me ? ' me' : '')
    b.textContent = l.t
    log.appendChild(b)
  }
  log.scrollTop = log.scrollHeight
}

$('dmForm').addEventListener('submit', e => {
  e.preventDefault()
  const t = $('dmInput').value.trim()
  if (!t) return
  dms[dmWith.id] = (dms[dmWith.id] || []).concat({ me: true, t, at: Date.now() }).slice(-60)
  save('dms', dms)
  $('dmInput').value = ''
  drawDm()
})
$('dmBack').addEventListener('click', () => {
  $('dmInput').blur()
  $('dm').classList.add('hidden')
  if (tab === 'chat') fillChat()
})
$('dmStart').addEventListener('click', () => toast('Parties need online play, coming later'))
$('dmPlus').addEventListener('click', () => toast('Sending pictures comes later'))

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
  if (!fill('myWorlds', mine.map(g => rankRow(g, 0, `<span>From ${esc(g.sub)}</span>`)))) {
    $('myWorlds').innerHTML = '<div class="emptyLine">Worlds you create show up here.</div>'
  }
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

$('buildBack').addEventListener('click', () => $('build').classList.add('hidden'))

const bodyParts = [['head', 'Head'], ['torso', 'Torso'], ['larm', 'Left Arm'], ['rarm', 'Right Arm'], ['lleg', 'Left Leg'], ['rleg', 'Right Leg']]
const palette = [
  '#f5cd30', '#fdea8d', '#cc8e69', '#a05f35', '#7c5c46', '#563c2b',
  '#ffffff', '#a3a2a5', '#635f62', '#1b2a35', '#c4281c', '#ff66cc',
  '#da8541', '#e29b40', '#4b974b', '#a4bd47', '#287f47', '#00ffff',
  '#0d69ac', '#6e99ca', '#2154b9', '#6b327c', '#b480ff', '#111111'
]
const backgrounds = [
  'linear-gradient(#5b5f66, #26282d)',
  'linear-gradient(#3d6ef2, #1a2c6b)',
  'linear-gradient(#2a2c33, #16171b)',
  'linear-gradient(#ff9a5a, #a8355a)',
  'linear-gradient(#61d39c, #1d6655)',
  'linear-gradient(#b980ff, #47287f)',
  'linear-gradient(#ffd86b, #c2782a)',
  'linear-gradient(#9fdcff, #3f86c9)'
]
const mannequin = { head: '#a3a2a5', torso: '#a3a2a5', larm: '#a3a2a5', rarm: '#a3a2a5', lleg: '#a3a2a5', rleg: '#a3a2a5', acc: {} }
const cats = ['All', 'Avatars', 'Backgrounds', 'Body', 'Clothing', 'Accessories']

let cat = 'All'
let slotPick = { Clothing: 'top', Accessories: 'hat' }
let pickPart = 'torso'
let avSpin = 0.5
let meMode = 'custom'
let trying = null
let undoList = []
let redoList = []
const itemPic = {}

function isOwned(it) {
  return it.price === 0 || !!owned[it.id]
}

function wearing(it) {
  if (it.slot === 'top' || it.slot === 'bottom') return look[it.slot] === it.id
  return look.acc[it.slot] === it.id
}

function shownLook() {
  if (!trying) return look
  const lk = JSON.parse(JSON.stringify(look))
  if (trying.slot === 'top' || trying.slot === 'bottom') lk[trying.slot] = trying.id
  else lk.acc[trying.slot] = trying.id
  return lk
}

function itemShot(it) {
  const lk = JSON.parse(JSON.stringify(mannequin))
  if (it.slot === 'top' || it.slot === 'bottom') lk[it.slot] = it.id
  else lk.acc[it.slot] = it.id
  const cams = {
    hat: [[1.6, 5.6, 3.2], [0, 5.1, 0]],
    face: [[0.8, 5, 3.2], [0, 4.7, 0]],
    neck: [[0.8, 4.4, 4], [0, 3.9, 0]],
    back: [[-3, 4, -5.4], [0, 3.2, 0]],
    top: [[1.6, 3.8, 6.6], [0, 3.2, 0]],
    bottom: [[1.6, 2.4, 6.4], [0, 1.6, 0]]
  }
  const [eye, target] = cams[it.slot]
  view.width = 180
  view.height = 180
  drawGuy(0, 0, 0, 0, 0, false, lk)
  render(eye, target, 180, 180, null)
  return view.toDataURL('image/png')
}

function makeItemPics() {
  if (itemPic.done) return
  loadScene(stage)
  items.forEach(it => { itemPic[it.id] = itemShot(it) })
  itemPic.done = true
}

let drawQueued = false

function drawAvatar(headsToo) {
  loadScene(stage)
  view.width = 540
  view.height = 640
  drawGuy(0, 0, 0, avSpin, 0, false, shownLook())
  render([0, 3.3, 9.6], [0, 2.9, 0], 540, 640, null)
  $('avImg').src = view.toDataURL('image/png')
  if (headsToo === false) return
  myHead = headShot(look)
  document.querySelectorAll('img.myHead').forEach(img => { img.src = myHead })
}

let myHead = ''

function queueDraw() {
  if (drawQueued) return
  drawQueued = true
  requestAnimationFrame(() => { drawQueued = false; drawAvatar(false) })
}

function pushLook() {
  undoList.push(JSON.stringify(look))
  if (undoList.length > 30) undoList.shift()
  redoList = []
}

function saveLook() {
  save('look', look)
  fillMe()
  drawAvatar()
}

function wear(it) {
  pushLook()
  const slot = it.slot
  if (slot === 'top' || slot === 'bottom') look[slot] = look[slot] === it.id ? null : it.id
  else look.acc[slot] = look.acc[slot] === it.id ? null : it.id
  saveLook()
}

$('undoBtn').addEventListener('click', () => {
  if (!undoList.length) return toast('Nothing to undo')
  redoList.push(JSON.stringify(look))
  look = JSON.parse(undoList.pop())
  saveLook()
})

$('redoBtn').addEventListener('click', () => {
  if (!redoList.length) return toast('Nothing to redo')
  undoList.push(JSON.stringify(look))
  look = JSON.parse(redoList.pop())
  saveLook()
})

function itemTile(it, opts) {
  opts = opts || {}
  const el = document.createElement('button')
  el.className = 'itemTile' + (wearing(it) && !opts.market ? ' on' : '')
  el.innerHTML = `<span class="pic"><img src="${itemPic[it.id] || ''}" alt="">${wearing(it) && !opts.market ? '<i class="details">Details</i>' : ''}</span><b></b>${opts.price || !isOwned(it) ? `<span class="cost">${coinSvg}${it.price || 'Free'}</span>` : ''}`
  el.querySelector('b').textContent = it.name
  el.addEventListener('click', e => {
    if (e.target.classList.contains('details') || opts.market || !isOwned(it)) openItem(it)
    else wear(it)
  })
  return el
}

const coinSvg = '<svg viewBox="0 0 24 24" class="line coin"><path d="M12 2.8 20 7.4v9.2L12 21.2 4 16.6V7.4z"/><circle cx="12" cy="12" r="3.4"/></svg>'

function section(title, nodes, cls) {
  const wrap = document.createDocumentFragment()
  const h = document.createElement('div')
  h.className = 'sortTitle small'
  h.textContent = title
  wrap.appendChild(h)
  const g = document.createElement('div')
  g.className = cls || 'itemGrid'
  nodes.forEach(n => g.appendChild(n))
  wrap.appendChild(g)
  return wrap
}

function fillMe() {
  makeItemPics()
  $('meStage').style.background = backgrounds[settings.bg] || backgrounds[0]
  document.querySelectorAll('.coins').forEach(el => { el.textContent = coins })
  document.querySelectorAll('.modeSeg button').forEach(b => b.classList.toggle('on', b.dataset.mode === meMode))
  $('customPane').classList.toggle('hidden', meMode !== 'custom')
  $('marketPane').classList.toggle('hidden', meMode !== 'market')
  if (meMode === 'market') return fillMarket()

  fill('catTabs', cats.map(c => {
    const b = document.createElement('button')
    b.textContent = c
    if (c === cat) b.className = 'on'
    b.addEventListener('click', () => { cat = c; fillMe() })
    return b
  }))

  const slotBox = $('slotRow')
  slotBox.innerHTML = ''
  const kind = cat === 'Clothing' ? 'cloth' : cat === 'Accessories' ? 'acc' : null
  slotBox.classList.toggle('hidden', !kind)
  if (kind) {
    for (const s of slots.filter(x => x.kind === kind)) {
      const cur = s.kind === 'cloth' ? look[s.id] : look.acc[s.id]
      const b = document.createElement('button')
      b.className = 'slot' + (slotPick[cat] === s.id ? ' on' : '')
      b.innerHTML = `<span>${cur && itemPic[cur] ? `<img src="${itemPic[cur]}" alt="">` : '<svg viewBox="0 0 24 24"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg>'}</span><b></b>`
      b.querySelector('b').textContent = s.name
      b.addEventListener('click', () => { slotPick[cat] = s.id; fillMe() })
      slotBox.appendChild(b)
    }
  }

  const body = $('catBody')
  body.innerHTML = ''

  if (cat === 'All') {
    const worn = items.filter(wearing)
    body.appendChild(section('Wearing', worn.map(it => itemTile(it))))
    if (!worn.length) body.lastChild.innerHTML = '<div class="emptyLine">Nothing on yet. Pick something below.</div>'
    body.appendChild(section('Your Items', items.filter(it => isOwned(it) && !wearing(it)).map(it => itemTile(it))))
    const more = items.filter(it => !isOwned(it))
    if (more.length) body.appendChild(section('You May Also Like', more.slice(0, 6).map(it => itemTile(it))))
  }

  if (cat === 'Avatars') {
    const tiles = []
    const add = document.createElement('button')
    add.className = 'itemTile'
    add.innerHTML = '<span class="pic plus"><svg viewBox="0 0 24 24"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg></span><b>Save Outfit</b>'
    add.addEventListener('click', () => {
      if (outfits.length >= 8) return toast('You can save up to 8 outfits')
      loadScene(stage)
      outfits.push({ name: 'Outfit ' + (outfits.length + 1), look: JSON.parse(JSON.stringify(look)), pic: headShot(look) })
      save('outfits', outfits)
      toast('Outfit saved')
      fillMe()
      drawAvatar()
    })
    tiles.push(add)
    const all = presets.map(p => ({ name: p.name, look: p.look })).concat(outfits.map((o, i) => Object.assign({ mine: i }, o)))
    loadScene(stage)
    for (const o of all) {
      const b = document.createElement('button')
      b.className = 'itemTile'
      b.innerHTML = `<span class="pic"><img src="${o.pic || headShot(Object.assign({}, defaultLook, o.look))}" alt="">${o.mine !== undefined ? '<i class="x">✕</i>' : ''}</span><b></b>`
      b.querySelector('b').textContent = o.name
      b.addEventListener('click', e => {
        if (e.target.classList.contains('x')) {
          outfits.splice(o.mine, 1)
          save('outfits', outfits)
          fillMe()
          return
        }
        pushLook()
        look = Object.assign({}, defaultLook, { top: null, bottom: null }, JSON.parse(JSON.stringify(o.look)))
        look.acc = look.acc || {}
        saveLook()
      })
      tiles.push(b)
    }
    body.appendChild(section('Avatars', tiles))
    drawAvatar(false)
  }

  if (cat === 'Backgrounds') {
    const sw = document.createElement('div')
    sw.className = 'bgGrid'
    backgrounds.forEach((bg, i) => {
      const b = document.createElement('button')
      b.style.background = bg
      b.className = i === settings.bg ? 'on' : ''
      b.addEventListener('click', () => { settings.bg = i; saveSettings(); fillMe() })
      sw.appendChild(b)
    })
    body.appendChild(sw)
  }

  if (cat === 'Body') {
    const chips = document.createElement('div')
    chips.className = 'chips'
    bodyParts.forEach(([key, label]) => {
      const b = document.createElement('button')
      b.textContent = label
      b.className = key === pickPart ? 'on' : ''
      b.addEventListener('click', () => { pickPart = key; fillMe() })
      chips.appendChild(b)
    })
    body.appendChild(chips)
    const sw = document.createElement('div')
    sw.className = 'swatches'
    palette.forEach(c => {
      const b = document.createElement('button')
      b.style.background = c
      b.className = look[pickPart] === c ? 'on' : ''
      b.addEventListener('click', () => {
        pushLook()
        look[pickPart] = c
        saveLook()
      })
      sw.appendChild(b)
    })
    body.appendChild(sw)
    const note = document.createElement('p')
    note.className = 'muted'
    note.textContent = 'Clothes cover body colors. Take off a top or bottom to see them.'
    body.appendChild(note)
    const reset = document.createElement('button')
    reset.className = 'ghost'
    reset.textContent = 'Reset to default'
    reset.addEventListener('click', () => {
      pushLook()
      look = Object.assign({}, defaultLook, { top: null, bottom: null, acc: {} })
      saveLook()
    })
    body.appendChild(reset)
  }

  if (kind) {
    const slot = slotPick[cat]
    const mine = items.filter(it => it.slot === slot && isOwned(it))
    const other = items.filter(it => it.slot === slot && !isOwned(it))
    body.appendChild(section('Your Items', mine.map(it => itemTile(it))))
    if (!mine.length) body.lastChild.innerHTML = '<div class="emptyLine">You don\'t own any yet.</div>'
    if (other.length) body.appendChild(section('You May Also Like', other.map(it => itemTile(it))))
  }
}

function fillMarket() {
  const pane = $('marketPane')
  pane.innerHTML = ''
  const rec = items.filter(it => it.price > 0 && !owned[it.id])
  pane.appendChild(section('Recommended For You', rec.slice(0, 6).map(it => itemTile(it, { market: true, price: true }))))
  if (!rec.length) pane.lastChild.innerHTML = '<div class="emptyLine">You own everything in the shop!</div>'
  const head = document.createElement('div')
  head.className = 'chartHead'
  head.innerHTML = '<div class="sortTitle small">Trending Items</div><button class="seeAll">See All</button>'
  pane.appendChild(head)
  const trend = items.slice().sort((a, b) => strSeed(a.id + 'x') - strSeed(b.id + 'x'))
  const row = document.createElement('div')
  row.className = 'itemRow'
  fill(row, trend.map(it => itemTile(it, { market: true, price: true })))
  pane.appendChild(row)
  head.querySelector('.seeAll').addEventListener('click', () => {
    row.className = 'itemGrid'
    head.querySelector('.seeAll').remove()
  })
  const note = document.createElement('p')
  note.className = 'muted earn'
  note.textContent = 'You get 5 Rotos every time you play a game.'
  pane.appendChild(note)
}

document.querySelectorAll('.modeSeg button').forEach(b => b.addEventListener('click', () => {
  meMode = b.dataset.mode
  fillMe()
}))

$('itemFind').addEventListener('click', () => toast('Swipe the tabs to browse every item'))
$('avSet').addEventListener('click', () => { meMode = 'custom'; cat = 'Body'; fillMe() })
$('profileOpen').addEventListener('click', () => openProfile())

let itemOpen = null

function openItem(it) {
  itemOpen = it
  $('itImg').src = itemPic[it.id]
  $('itName').textContent = it.name
  $('itSlot').textContent = slots.find(s => s.id === it.slot).name + ' · By Rotori'
  $('itPrice').innerHTML = isOwned(it) ? 'You own this' : `${coinSvg}<span>${it.price}</span>`
  $('itBuy').textContent = isOwned(it) ? (wearing(it) ? 'Take Off' : 'Wear') : 'Buy'
  $('itTry').classList.toggle('hidden', isOwned(it))
  $('itemSheet').classList.remove('hidden')
  $('itemDim').classList.remove('hidden')
}

function closeItem() {
  $('itemSheet').classList.add('hidden')
  $('itemDim').classList.add('hidden')
  if (trying) {
    trying = null
    if (tab === 'me') drawAvatar(false)
  }
}

$('itemDim').addEventListener('click', closeItem)

$('itTry').addEventListener('click', () => {
  trying = trying ? null : itemOpen
  $('itTry').textContent = trying ? 'Stop Trying' : 'Try On'
  if (tab !== 'me') openTab('me')
  drawAvatar(false)
})

$('itBuy').addEventListener('click', () => {
  const it = itemOpen
  if (isOwned(it)) {
    closeItem()
    wear(it)
    return
  }
  if (coins < it.price) return toast(`You need ${it.price - coins} more Rotos. Play games to earn more.`)
  coins -= it.price
  owned[it.id] = true
  save('coins', coins)
  save('owned', owned)
  trying = null
  closeItem()
  toast(`You bought ${it.name}`)
  if (!wearing(it)) wear(it)
  else fillMe()
})

let stageDrag = null
$('meStage').addEventListener('pointerdown', e => {
  if (e.target.closest('button')) return
  stageDrag = e.clientX
})
addEventListener('pointermove', e => {
  if (stageDrag === null) return
  avSpin += (e.clientX - stageDrag) * 0.015
  stageDrag = e.clientX
  queueDraw()
})
addEventListener('pointerup', () => { stageDrag = null })
addEventListener('pointercancel', () => { stageDrag = null })

function openProfile() {
  const played = Object.keys(visits).filter(k => visits[k] && game_(k))
  $('statGames').textContent = played.length
  $('statVisits').textContent = played.reduce((n, k) => n + visits[k], 0)
  const favGames = games.filter(g => favs[g.id])
  $('statFavs').textContent = favGames.length
  if (!fill('favList', favGames.map(sqCard))) $('favList').innerHTML = '<div class="emptyLine">Tap Favorite on a game to save it here.</div>'
  fill('profFriends', friendList.map(f => {
    const g = f.game ? game_(f.game) : null
    const el = document.createElement('button')
    el.className = 'rankRow'
    el.innerHTML = `<img class="round64" src="${heads[f.id]}" alt=""><div class="txt"><b></b><div class="meta"></div></div>`
    el.querySelector('b').textContent = f.name
    el.querySelector('.meta').textContent = g ? 'Playing ' + g.name : f.offline ? 'Offline' : 'Online'
    el.addEventListener('click', () => openDm(f.id))
    return el
  }))
  $('profile').classList.remove('hidden')
  $('profile').scrollTop = 0
}

$('profileBack').addEventListener('click', () => $('profile').classList.add('hidden'))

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
  $('homeTop').classList.toggle('hidden', name !== 'home')
  $('content').classList.toggle('flush', name === 'me')
  $('content').scrollTop = 0
  if (name === 'home') fillHome()
  if (name === 'moments') fillMoments()
  if (name === 'chat') fillChat()
  if (name === 'me') { fillMe(); drawAvatar(false) }
}

document.querySelectorAll('.nav').forEach(b => b.addEventListener('click', () => openTab(b.dataset.tab)))

let cur = null
let slide = 0

const howTo = 'How to Play:\nMove with the joystick on the left side of the screen.\nDrag on the right side to turn the camera.\nTap the jump button to jump, or hold it to keep jumping.\nFall off the map and you respawn at the start.'

function closeMenus() {
  document.querySelectorAll('.popMenu').forEach(m => m.classList.add('hidden'))
}

function openSheet(id) {
  const g = game_(id)
  if (!g) return
  closeMenus()
  cur = g
  const p = picsOf(g)
  const s = stat(g)
  $('gIcon').src = p.icon
  $('gTitle').textContent = g.name
  $('gDev').textContent = g.custom ? settings.name : 'Rotori Studios'
  fill('slides', p.shots.map(src => {
    const img = document.createElement('img')
    img.src = src
    return img
  }))
  $('slides').scrollLeft = 0
  slide = 0
  fill('dots', p.shots.map((x, i) => {
    const d = document.createElement('span')
    if (i === 0) d.className = 'on'
    return d
  }))
  $('gStats').innerHTML = [
    ['Rating', rating(g)],
    ['Active', short(s.active)],
    ['Visits', short(s.visits)],
    ['Maturity', 'Minimal']
  ].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')
  updateVotes()
  updateFav()
  $('gDesc').textContent = `${g.about}\n\n${howTo}`
  $('gDesc').classList.remove('full')
  $('moreBtn').classList.remove('up')
  const rows = [
    ['Content Maturity', 'Minimal', () => toast('Minimal: fine for everyone')],
    ['Developer', g.custom ? settings.name : 'Rotori Studios', () => { closeSheet(); if (g.custom) openProfile(); else searchFor('') }],
    ['Server Size', s.size],
    ['Genre', g.sub || g.genre],
    ['Created', g.custom ? g.created : '11/28/2026'],
    ['Updated', g.custom ? g.created : '12/13/2026'],
    ['Voice Chat', 'Not Supported'],
    ['Camera', 'Not Supported'],
    ['Servers', '', () => openServers()]
  ]
  fill('info', rows.map(([k, v, tap]) => {
    const r = document.createElement(tap ? 'button' : 'div')
    r.className = 'infoRow'
    r.innerHTML = `<span></span><b></b>${tap ? chevR : ''}`
    r.querySelector('span').textContent = k
    r.querySelector('b').textContent = v
    if (tap) r.addEventListener('click', tap)
    return r
  }))
  fill('alsoList', games.filter(x => x.id !== g.id && !x.custom).map(sqCard))
  $('menuDelete').classList.toggle('hidden', !g.custom)
  $('menuFollow').querySelector('span').textContent = follows[g.id] ? 'Unfollow' : 'Follow'
  const f = friendIn(g)
  $('fmHead').classList.toggle('hidden', !f)
  if (f) $('fmHead').src = heads[f.id]
  $('sheetBody').scrollTop = 0
  $('sheet').classList.add('open')
}

function closeSheet() {
  $('sheet').classList.remove('open')
  closeMenus()
  openTab(tab)
}

function sheetOpen() {
  return $('sheet').classList.contains('open')
}

$('sheetClose').addEventListener('click', closeSheet)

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
  $('voteCount').textContent = stat(cur).votes + ' VOTES'
  $('upBtn').classList.toggle('on', v === 1)
  $('downBtn').classList.toggle('on', v === -1)
}

function vote(n) {
  votes[cur.id] = votes[cur.id] === n ? 0 : n
  save('votes', votes)
  updateVotes()
  $('gStats').querySelector('b').textContent = rating(cur)
}

$('upBtn').addEventListener('click', () => vote(1))
$('downBtn').addEventListener('click', () => vote(-1))

function updateFav() {
  $('menuFav').querySelector('span').textContent = favs[cur.id] ? 'Unfavorite' : 'Favorite'
}

$('menuFav').addEventListener('click', () => {
  favs[cur.id] = !favs[cur.id]
  if (!favs[cur.id]) delete favs[cur.id]
  save('favs', favs)
  updateFav()
  closeMenus()
  toast(favs[cur.id] ? 'Added to Favorites' : 'Removed from Favorites')
})

$('menuFollow').addEventListener('click', () => {
  follows[cur.id] = !follows[cur.id]
  if (!follows[cur.id]) delete follows[cur.id]
  save('follows', follows)
  $('menuFollow').querySelector('span').textContent = follows[cur.id] ? 'Unfollow' : 'Follow'
  closeMenus()
  toast(follows[cur.id] ? `You'll get updates for ${cur.name}` : `Unfollowed ${cur.name}`)
})

function invite() {
  closeMenus()
  shareText(`Come play ${cur.name} with me on Rotori!`)
}

$('menuInvite').addEventListener('click', invite)
$('fmInvite').addEventListener('click', invite)
$('menuShare').addEventListener('click', () => { closeMenus(); shareText(`Check out ${cur.name} on Rotori!`) })
$('menuReport').addEventListener('click', () => { closeMenus(); toast('Thanks, we got your report') })

$('fmJoin').addEventListener('click', () => {
  closeMenus()
  const f = friendIn(cur)
  if (!f) return toast('None of your friends are in this game right now')
  join(cur.id)
})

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

$('dotsBtn').addEventListener('click', () => {
  const m = $('dotsMenu')
  const show = m.classList.contains('hidden')
  closeMenus()
  m.classList.toggle('hidden', !show)
})

$('friendBtn').addEventListener('click', () => {
  const m = $('friendMenu')
  const show = m.classList.contains('hidden')
  closeMenus()
  m.classList.toggle('hidden', !show)
})

$('sheetBody').addEventListener('click', closeMenus)

$('moreBtn').addEventListener('click', () => {
  const full = $('gDesc').classList.toggle('full')
  $('moreBtn').classList.toggle('up', full)
})

$('playBtn').addEventListener('click', () => join(cur.id))

const serverSorts = [['rec', 'Recommended For You'], ['ping', 'Best Connection (Ping)'], ['most', 'Most Players'], ['few', 'Fewest Players']]
let serverSort = 'rec'
let serverRoll = 0
let excludeFull = false

function makeServers(g) {
  const s = stat(g)
  const r = rng(strSeed(g.id) + serverRoll * 31)
  const count = g.custom ? 0 : 4 + Math.floor(r() * 5)
  const list = []
  for (let i = 0; i < count; i++) {
    const full = r() < 0.3
    const n = full ? s.size : 1 + Math.floor(r() * (s.size - 1))
    const hex4 = () => Math.floor(r() * 65536).toString(16).padStart(4, '0')
    list.push({
      id: hex4() + '-' + hex4(),
      players: n,
      size: s.size,
      ping: 20 + Math.floor(r() * 160),
      region: r() < 0.8 ? 'United States' : 'Canada',
      faces: Array.from({ length: Math.min(n, 5) }, () => Math.floor(r() * botLooks.length)),
      rank: r()
    })
  }
  return list
}

function serverCard(sv, friend) {
  const el = document.createElement('div')
  el.className = 'srvCard'
  const shown = friend ? [heads[friend.id]].concat(sv.faces.slice(1).map(i => botLooks[i])) : sv.faces.map(i => botLooks[i])
  const extra = sv.players - shown.length
  const faces = shown.map(src => `<img src="${src}" alt="">`).join('') + (extra > 0 ? `<span class="more">+${extra}</span>` : '')
  el.innerHTML = `
    <div class="faces">${faces}</div>
    <div class="cap">${sv.players} of ${sv.size} people max</div>
    <div class="bar"><i style="width:${Math.round(sv.players / sv.size * 100)}%"></i></div>
    ${friend ? `<div class="inSrv">Friends in this server:<b>${esc(friend.name)}</b></div>` : ''}
    <button class="srvJoin">Join</button>
    <div class="srvId">ID: ${sv.id}<br>Region: ${sv.region}</div>`
  el.querySelector('.srvJoin').addEventListener('click', () => {
    if (sv.players >= sv.size && !friend) return toast('This server is full')
    $('servers').classList.add('hidden')
    join(cur.id)
  })
  return el
}

function fillServers() {
  const g = cur
  const list = makeServers(g)
  const f = friendIn(g)
  $('friendServers').classList.toggle('hidden', !f)
  if (f) {
    const fs = Object.assign({}, list[0] || { id: 'a1f3-77c0', size: stat(g).size, region: 'United States', faces: [0, 1, 2, 3, 4], ping: 40 })
    fs.players = Math.max(fs.players || 0, 3)
    fill('friendSrvList', [serverCard(fs, f)])
  }
  let other = list.slice(f ? 1 : 0)
  if (excludeFull) other = other.filter(sv => sv.players < sv.size)
  if (serverSort === 'rec') other.sort((a, b) => a.rank - b.rank)
  if (serverSort === 'ping') other.sort((a, b) => a.ping - b.ping)
  if (serverSort === 'most') other.sort((a, b) => b.players - a.players)
  if (serverSort === 'few') other.sort((a, b) => a.players - b.players)
  if (!fill('srvList', other.map(sv => serverCard(sv)))) {
    $('srvList').innerHTML = `<div class="emptyLine">${g.custom ? 'Your world only has private servers.' : 'No servers match right now. Try Refresh.'}</div>`
  }
  $('sortName').textContent = serverSorts.find(x => x[0] === serverSort)[1]
  $('exFull').checked = excludeFull
}

function openServers() {
  closeMenus()
  serverRoll = 0
  $('servers').classList.remove('hidden')
  $('servers').scrollTop = 0
  $('serverBody').classList.add('hidden')
  $('serverSpin').classList.remove('hidden')
  setTimeout(() => {
    fillServers()
    $('serverSpin').classList.add('hidden')
    $('serverBody').classList.remove('hidden')
  }, 500)
}

$('serversBack').addEventListener('click', () => $('servers').classList.add('hidden'))
$('privBtn').addEventListener('click', () => {
  $('servers').classList.add('hidden')
  toast('Starting your private server')
  join(cur.id)
})
document.querySelectorAll('[data-refresh]').forEach(b => b.addEventListener('click', () => {
  serverRoll++
  fillServers()
}))
$('sortBtn').addEventListener('click', () => picker(serverSorts, serverSort, k => { serverSort = k; fillServers() }))
$('exFull').addEventListener('change', () => { excludeFull = $('exFull').checked; fillServers() })

function fillSearch() {
  const q = $('searchInput').value.trim().toLowerCase()
  const found = games.filter(g => !q || g.name.toLowerCase().includes(q) || (g.sub || '').toLowerCase().includes(q) || g.genre.toLowerCase().includes(q))
  if (!fill('searchList', found.map(g => rankRow(g, 0, `${upIcon}<span>${rating(g)}</span>${g.custom ? '' : `${userIcon}<span>${stat(g).active}</span>`}`)))) {
    $('searchList').innerHTML = '<div class="emptyLine">No results. Try another word.</div>'
  }
}

function searchFor(q) {
  $('search').classList.remove('hidden')
  $('searchInput').value = q
  fillSearch()
  $('searchInput').focus()
}

document.querySelectorAll('.searchBtn').forEach(b => b.addEventListener('click', () => searchFor('')))
$('searchInput').addEventListener('input', fillSearch)
$('searchBack').addEventListener('click', () => { $('searchInput').blur(); $('search').classList.add('hidden') })
$('searchList').addEventListener('click', () => $('search').classList.add('hidden'))

document.querySelectorAll('.coinBtn').forEach(b => b.addEventListener('click', () => {
  closeAllPages()
  meMode = 'market'
  openTab('me')
}))

const notes = [
  { id: 'n15', t: 'Rotori 1.5 is here', s: 'New game pages, servers, charts, Moments and an avatar shop.' },
  { id: 'n100', t: 'You got 100 Rotos', s: 'Spend them on hats, clothes and more in the Marketplace.' },
  { id: 'nsnow', t: 'New games', s: 'Lava Run, Snowy Village and Tower of Steps just dropped.' }
]

function unreadNotes() {
  const read = load('notesRead', {})
  return notes.filter(n => !read[n.id]).length
}

function showBadges() {
  const n = unreadNotes()
  document.querySelectorAll('.bellBtn .badge').forEach(b => {
    b.textContent = n
    b.classList.toggle('hidden', !n)
  })
}

document.querySelectorAll('.bellBtn').forEach(b => b.addEventListener('click', () => {
  $('noteList').innerHTML = notes.map(n => `<div class="noteRow"><span class="mark"><span></span></span><div><b>${esc(n.t)}</b><span>${esc(n.s)}</span></div></div>`).join('')
  const read = {}
  notes.forEach(n => { read[n.id] = true })
  save('notesRead', read)
  showBadges()
  $('bell').classList.remove('hidden')
}))
$('bellBack').addEventListener('click', () => $('bell').classList.add('hidden'))

function drawer(on) {
  $('drawer').classList.toggle('open', on)
  $('drawerDim').classList.toggle('hidden', !on)
  if (!on) $('nameInput').blur()
}

document.querySelectorAll('.menuBtn').forEach(b => b.addEventListener('click', () => drawer(true)))
$('drawerDim').addEventListener('click', () => drawer(false))
$('dProfile').addEventListener('click', () => { drawer(false); openProfile() })
$('dCreate').addEventListener('click', () => { drawer(false); fillBuild(); $('build').classList.remove('hidden') })
$('dFavs').addEventListener('click', () => { drawer(false); openList('favorites') })
$('dMarket').addEventListener('click', () => { drawer(false); closeAllPages(); meMode = 'market'; openTab('me') })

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

const pages = ['momentView', 'dm', 'servers', 'listPage', 'search', 'bell', 'build', 'profile']

function closeAllPages() {
  pages.forEach(id => $(id).classList.add('hidden'))
  if (sheetOpen()) {
    $('sheet').classList.remove('open')
    closeMenus()
  }
}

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
  coins += 5
  save('coins', coins)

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
    pages.forEach(p => $(p).classList.add('hidden'))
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
  toast('You earned 5 Rotos for playing')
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
$('captureBtn').addEventListener('click', () => {
  $('pause').classList.add('hidden')
  capture()
  pause(false)
})

function addLine(html) {
  const log = $('chatLog')
  const line = document.createElement('div')
  line.innerHTML = html
  log.appendChild(line)
  while (log.children.length > 40) log.removeChild(log.firstChild)
  log.scrollTop = log.scrollHeight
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
  const menu = [...document.querySelectorAll('.popMenu')].find(m => !m.classList.contains('hidden'))
  if (menu) {
    closeMenus()
    return true
  }
  if (!$('sortSheet').classList.contains('hidden')) {
    closePicker()
    return true
  }
  if (!$('itemSheet').classList.contains('hidden')) {
    closeItem()
    return true
  }
  if ($('drawer').classList.contains('open')) {
    drawer(false)
    return true
  }
  for (const id of pages) {
    if (!$(id).classList.contains('hidden')) {
      $(id).classList.add('hidden')
      if (id === 'dm' && tab === 'chat') fillChat()
      return true
    }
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
  showBadges()
  markSeg('gfx', 'q', settings.gfx)
  markSeg('snd', 's', settings.sound)
  for (const id of ['welcome', 'signup', 'login']) $(id).classList.add('hidden')
  app.classList.remove('hidden')
  showSub('foryou')
  meMode = 'custom'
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
makeHeads()
fillWelcome()
$('chat').classList.add('closed')
const session = rawGet('session', '')
if (session && accounts()[session]) enter(session)
else {
  app.classList.add('hidden')
  authPage('welcome')
}
