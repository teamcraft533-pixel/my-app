/* Rotori 1.4 UI pack — overrides for Home / Moments / Chat / Me */

(function () {
  const $ = id => document.getElementById(id)

  // —— Category chips on Home ——
  const categories = [
    'All', 'Obby', 'Hangout', 'Town', 'Racing', 'Adventure', 'Social', 'Classic'
  ]
  let cat = 'All'

  function matchCat(g, c) {
    if (c === 'All') return true
    const hay = ((g.genre || '') + ' ' + (g.sub || '') + ' ' + (g.name || '')).toLowerCase()
    return hay.includes(c.toLowerCase())
  }

  function fillCats() {
    const el = $('cats')
    if (!el) return
    el.innerHTML = ''
    categories.forEach(c => {
      const b = document.createElement('button')
      b.textContent = c
      if (c === cat) b.className = 'on'
      b.addEventListener('click', () => {
        cat = c
        fillCats()
        fillHome()
      })
      el.appendChild(b)
    })
  }

  // Keep original fillHome, then enhance
  const _fillHome = typeof fillHome === 'function' ? fillHome : null

  window.fillHome = function fillHome() {
    fillCats()

    // Standout row: top-liked non-custom maps
    const stand = (typeof games !== 'undefined' ? games : [])
      .filter(g => !g.custom)
      .slice()
      .sort((a, b) => (b.likes || 0) - (a.likes || 0))
      .slice(0, 6)
    if (typeof fill === 'function' && typeof sqCard === 'function') {
      fill('standList', stand.map(sqCard))
    }

    // Filtered recommended
    const pool = (typeof games !== 'undefined' ? games : []).filter(g => !g.custom && matchCat(g, cat))
    if (typeof fill === 'function' && typeof wideCard === 'function') {
      fill('recList', pool.map(wideCard))
    }

    // Continue + Made By You (same as original)
    if (typeof recent !== 'undefined' && typeof game_ === 'function' && typeof sqCard === 'function') {
      const cont = recent.map(game_).filter(Boolean)
      if ($('contSort')) $('contSort').classList.toggle('hidden', !fill('contList', cont.map(sqCard)))
    }
    if (typeof games !== 'undefined' && typeof sqCard === 'function') {
      if ($('mineSort')) $('mineSort').classList.toggle('hidden', !fill('mineList', games.filter(g => g.custom).map(sqCard)))
    }

    // Charts: Top Rated + Trending + Most Played
    if (typeof games !== 'undefined' && typeof rateNum === 'function' && typeof rankRow === 'function') {
      const top = games.filter(g => rateNum(g) >= 0).sort((a, b) => rateNum(b) - rateNum(a))
      const upIcon = typeof window.upIcon !== 'undefined' ? window.upIcon : ''
      fill('topList', top.map((g, i) => rankRow(g, i + 1, `${upIcon}<span>${typeof rating === 'function' ? rating(g) : '' } Rating</span>`)))

      // Trending: mix of likes + recent visits
      const trend = games.slice().sort((a, b) => {
        const va = (a.likes || 0) + ((typeof visits !== 'undefined' && visits[a.id]) || 0) * 2
        const vb = (b.likes || 0) + ((typeof visits !== 'undefined' && visits[b.id]) || 0) * 2
        return vb - va
      })
      fill('trendList', trend.map((g, i) => rankRow(g, i + 1, `<span>${g.likes || 0}% liked</span>`)))

      const played = games.filter(g => typeof visits !== 'undefined' && visits[g.id]).sort((a, b) => visits[b.id] - visits[a.id])
      if (!fill('playedList', played.map((g, i) => rankRow(g, i + 1, `<span>${visits[g.id]} visit${visits[g.id] === 1 ? '' : 's'}</span>`)))) {
        if ($('playedList')) $('playedList').innerHTML = '<div class="emptyLine">Games you play show up here.</div>'
      }
    }
  }

  // —— Moments with reaction counts ——
  const _fillMoments = typeof fillMoments === 'function' ? fillMoments : null
  const extraMoments = [
    { id: 'baseplate', cap: 'Racing the rainbow stairs at sunset' },
    { id: 'islands', cap: 'Almost fell — last island run' },
    { id: 'town', cap: 'Night walk through Block Town' },
    { id: 'baseplate', cap: 'New parkour route on the grey plate' },
    { id: 'islands', cap: 'Flag claimed on Sky Islands' }
  ]
  const reactCounts = [128, 94, 76, 51, 203, 88, 42, 19]

  window.fillMoments = function fillMoments() {
    const feed = $('feed')
    if (!feed) return
    feed.innerHTML = ''
    const list = (typeof moments !== 'undefined' ? moments.slice() : []).concat(extraMoments)
    list.forEach((mo, i) => {
      const g = typeof game_ === 'function' ? game_(mo.id) : null
      if (!g) return
      const el = document.createElement('div')
      el.className = 'moment'
      const heartSvg = typeof heart !== 'undefined' ? heart : '<svg viewBox="0 0 24 24" class="line"><path d="M12 20s-7.5-4.6-8.8-9.4C2.4 7.4 4.4 4.5 7.4 4.5c2 0 3.5 1.2 4.6 2.8 1.1-1.6 2.6-2.8 4.6-2.8 3 0 5 2.9 4.2 6.1C19.5 15.4 12 20 12 20z"/></svg>'
      const shareSvg = typeof shareIcon !== 'undefined' ? shareIcon : ''
      const liked = typeof hearts !== 'undefined' && hearts[i]
      const count = reactCounts[i % reactCounts.length] + (liked ? 1 : 0)
      el.innerHTML = `
        <img src="${typeof picsOf === 'function' ? picsOf(g).tall : ''}" alt="">
        <div class="shade"></div>
        <div class="mSide">
          <button class="${liked ? 'on' : ''}" data-act="heart">${heartSvg}<span>${count}</span></button>
          <button data-act="share">${shareSvg}<span>Share</span></button>
        </div>
        <div class="mInfo">
          <div class="mUser"><span class="mark"><span></span></span>Rotori</div>
          <div class="mCap"></div>
          <div class="mGame">
            <img src="${typeof picsOf === 'function' ? picsOf(g).icon : ''}" alt="">
            <div class="txt"><b></b><div class="meta"></div></div>
            <button class="join">Join</button>
          </div>
        </div>`
      el.querySelector('.mCap').textContent = mo.cap
      el.querySelector('.mGame b').textContent = g.name
      const meta = el.querySelector('.meta')
      if (meta && typeof rating === 'function') meta.innerHTML = `${typeof upIcon !== 'undefined' ? upIcon : ''}<span>${rating(g)}</span>`
      el.querySelector('.join').addEventListener('click', () => typeof join === 'function' && join(g.id))
      el.querySelector('.mGame img').addEventListener('click', () => typeof openSheet === 'function' && openSheet(g.id))
      el.querySelector('[data-act=heart]').addEventListener('click', e => {
        if (typeof hearts !== 'undefined') {
          hearts[i] = !hearts[i]
          if (typeof save === 'function') save('hearts', hearts)
        }
        e.currentTarget.classList.toggle('on')
        const span = e.currentTarget.querySelector('span')
        if (span) span.textContent = reactCounts[i % reactCounts.length] + (e.currentTarget.classList.contains('on') ? 1 : 0)
      })
      el.querySelector('[data-act=share]').addEventListener('click', () => {
        if (typeof shareText === 'function') shareText(`Come play ${g.name} on Rotori!`)
      })
      feed.appendChild(el)
    })
  }

  // —— Chat demo list ——
  const demoChats = [
    { name: 'Rotori Studio', msg: 'Welcome to Rotori 1.4!', time: 'now', unread: true },
    { name: 'Sky Islands Crew', msg: 'Who is racing to the flag?', time: '2m', unread: true },
    { name: 'Block Town RP', msg: 'Meet at the park in 5', time: '18m', unread: false },
    { name: 'Obby Practice', msg: 'New course drops later', time: '1h', unread: false },
    { name: 'Friends', msg: 'Add friends when online play is ready', time: 'Yesterday', unread: false }
  ]

  function fillChat() {
    const list = $('chatList')
    const empty = $('chatEmpty')
    if (!list) return
    list.innerHTML = ''
    demoChats.forEach(c => {
      const row = document.createElement('button')
      row.className = 'chatRow'
      row.innerHTML = `
        <img class="av head" alt="">
        <div class="txt"><b></b><span></span></div>
        <span class="time"></span>
        ${c.unread ? '<span class="dot"></span>' : ''}`
      row.querySelector('b').textContent = c.name
      row.querySelector('span').textContent = c.msg
      row.querySelector('.time').textContent = c.time
      row.addEventListener('click', () => {
        if (typeof toast === 'function') toast('Demo chat — real messaging comes with online play')
      })
      list.appendChild(row)
    })
    // Copy avatar heads onto chat rows
    const headSrc = document.querySelector('img.head')?.src
    if (headSrc) list.querySelectorAll('img.av').forEach(img => { img.src = headSrc })
    if (empty) empty.classList.add('hidden')
  }

  if ($('commBtn')) {
    $('commBtn').addEventListener('click', () => {
      if (typeof toast === 'function') toast('Communities need online — coming later')
    })
  }

  // —— Me sub-tabs ——
  function showMePanel(name) {
    document.querySelectorAll('.meTabs button').forEach(b => b.classList.toggle('on', b.dataset.me === name))
    ;['avatar', 'bg', 'body', 'favs'].forEach(k => {
      const p = $('me-' + k)
      if (p) p.classList.toggle('hidden', k !== name)
    })
  }

  document.querySelectorAll('.meTabs button').forEach(b => {
    b.addEventListener('click', () => showMePanel(b.dataset.me))
  })

  // Wire openTab to also fill Chat
  const _openTab = typeof openTab === 'function' ? openTab : null
  if (_openTab) {
    window.openTab = function openTab(name) {
      _openTab(name)
      if (name === 'chat') fillChat()
      if (name === 'me') showMePanel(document.querySelector('.meTabs button.on')?.dataset.me || 'avatar')
    }
  }

  // Initial fill if already on home
  if (typeof tab !== 'undefined' && tab === 'home') {
    try { fillHome() } catch (e) {}
  }
})()
