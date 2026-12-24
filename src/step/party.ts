import { W } from '../../shared/config'
import type { Book, Post, News, Player, Race, Match } from '../../shared/party'
import { distance, type Explorer, type Mode, type Trail } from '../../shared/step'
import type { View } from './world'
import { button, esc, $, distanceText } from './ui'

export type Panel = (title: string, body: string) => void
type Hooks = {
  panel: Panel
  close: () => void
  note: (text: string) => void
  duel: (match: Match | null) => void
  ghost: (trail: Trail) => void
  photo: () => void
}
export function party(p: Explorer, view: View, h: Hooks) {
  let socket: WebSocket | undefined,
    mode: Mode = 'solo',
    code = '',
    last = 0,
    previous = '',
    connected = false
  let activeSpar: string[] = [],
    target = '',
    invite = '',
    race: Race | undefined,
    book: Book = { notes: [], prints: [], routes: [] },
    messages: string[] = [],
    emoteEnd = 0
  const players = new Map<string, Player>()
  const send = (post: Post) => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(post))
    else h.note('No connection to the party.')
  }
  const self = (): Player => ({
    name: p.name,
    animal: p.animal,
    avatar: p.avatar,
    phase: p.phase,
    x: Math.round(p.x * 2) / 2,
    z: Math.round(p.z * 2) / 2,
    yaw: Math.round(p.yaw * 100) / 100,
  })
  function leave() {
    const ws = socket
    socket = undefined
    ws?.close()
    mode = view.mode = 'solo'
    connected = false
    players.clear()
    view.peers = []
    view.emote = undefined
    code = target = invite = previous = ''
    messages = []
    race = undefined
    book = { notes: [], routes: [], prints: [] }
    h.duel(null)
  }
  function chat() {
    h.panel(
      'Direct chat',
      `<p>Messages reach explorers in this world while they’re connected.</p><input id="recipient" autocomplete="off" maxlength="16" placeholder="Username" value="${esc(target)}"><div id="mail">${messages.join('')}</div><div class="row"><input id="text" maxlength="${W.maxText}" placeholder="Message"><button class="orb" data-do="send" aria-label="Send">➤</button></div><div class="actions">${button('social', 'UsersRound', 'Party')}${button('block', 'X', 'Block for session')}</div>`,
    )
    $('text').onkeydown = (e) => {
      if (e.key === 'Enter') action('send')
    }
  }
  function journal() {
    h.panel(
      mode === 'duo' ? 'Our journal' : 'Camp stories',
      `<div class="row"><input maxlength="${W.maxText}" placeholder="Write a memory" id="entry">${button('post', 'Send', 'Post')}</div><div class="actions">${button('share-photo', 'Camera', 'Polaroid')}${button('social', 'UsersRound', 'Party')}</div>` +
        book.notes
          .map((n) =>
            n.kind === 'photo'
              ? `<div class="print"><img alt="Shared landmark" src="${n.body}">${esc(n.from)} · ${new Date(n.at).toLocaleDateString()}</div>`
              : `<p><b>${esc(n.from)}</b> · ${esc(n.body)}</p>`,
          )
          .join(''),
    )
  }
  function show() {
    const paired = mode === 'duo' || mode === 'group'
    if (!connected) {
      h.panel(
        'Travel together',
        `<h3>Private worlds</h3><p>Share the code with one partner or a group. Anyone with it can join until the world is full.</p>
   <div class="actions">${button('new-duo', 'HeartHandshake', 'Create Duo')}${button('new-group', 'UsersRound', 'Create Group')}</div>
   <div class="row"><input id="code" autocomplete="off" maxlength="25" placeholder="Invitation code">${button('join', 'ArrowRight', 'Join')}</div>
   <h3>Nearby explorers</h3><p>Share your name, status and game position with people in your approximate 180 m GPS zone. Nearby players can message you. Game paths and prints can reveal movement. Leave at any time.</p>
   ${button('nearby', 'LocateFixed', 'Join nearby')}`,
      )
      return
    }
    h.panel(
      mode === 'duo' ? 'Duo world' : mode === 'group' ? 'Expedition' : 'Nearby explorers',
      `
   ${paired ? '<div class="row"><code>' + code + '</code>' + button('copy', 'Copy', 'Copy') + '</div>' : ''}
   <p>${players.size + 1} / ${mode === 'duo' ? 2 : W.partyLimit} explorers · ${mode === 'group' && players.size < 2 ? 'Waiting for 3 to race' : mode === 'nearby' ? 'Visibility on' : 'Safe sleep'}</p>
   ${Array.from(players.values(), (q) => `<div class="row"><button data-do="person-${q.name}">${q.name} · ${q.phase}</button>${button('hello-' + q.name, 'Hand', 'Hello')}${button('invite-' + q.name, 'Swords', 'Spar')}</div>`).join('')}
   <div class="actions">${button('chat', 'Send', 'Direct chat')}${paired ? button('book', 'BookOpen', mode === 'group' ? 'Stories & album' : 'Journal') : ''}
   ${mode === 'duo' ? button('hug', 'Heart', 'Cuddle') + button('lantern', 'Sparkles', 'Heart lantern') : mode === 'group' ? button('race', 'Flag', '100 m race') + button('story', 'TentTree', 'Story time') : ''}
   ${button('leave', 'LogOut', 'Leave world')}</div>
   ${book.routes.length ? '<h3>Shared ghosts</h3>' + book.routes.map((r, i) => '<div class="row">' + esc(r.by) + ' · ' + distanceText(r.length) + button('shared-' + i, 'Play', 'Race') + '</div>').join('') : ''}`,
    )
  }
  function receive(m: News) {
    switch (m.kind) {
      case 'welcome': {
        connected = true
        view.mode = mode
        book = m.book
        race = m.race
        m.members.forEach((q) => players.set(q.name, q))
        view.peers = m.members.map((q) => ({ ...q }))
        const lead = m.members[0]
        if (lead) {
          p.x = lead.x + 1.3 * players.size
          p.z = lead.z
        }
        if (mode !== 'nearby') p.seed = 0
        h.close()
        h.note('Joined ' + mode + ' world')
        if (mode !== 'nearby') show()
        break
      }
      case 'step': {
        if (!players.has(m.player.name)) {
          view.peers.push({ ...m.player })
          h.note(m.player.name + ' joined')
        }
        players.set(m.player.name, m.player)
        if (m.print) {
          book.prints.push(m.print)
          book.prints = book.prints.slice(-350)
        }
        if (
          $('overlay').querySelector('[data-do="leave"]') &&
          $('overlay').querySelectorAll('[data-do^="person-"]').length !== players.size
        )
          show()
        break
      }
      case 'left':
        players.delete(m.name)
        view.peers = view.peers.filter((p) => p.name !== m.name)
        if (invite === m.name) invite = ''
        if ($('overlay').querySelector('[data-do="leave"]')) show()
        if (p.phase === 'fighting' && activeSpar.includes(m.name)) h.duel(null)
        h.note(m.name + ' left')
        break
      case 'invite':
        invite = m.from
        h.note(m.from + ' invited you to spar')
        break
      case 'alert':
        h.note(m.body)
        break
      case 'duel':
        activeSpar = m.match.names
        h.close()
        h.duel(m.match)
        break
      case 'race':
        race = m.race
        break
      case 'dm':
        messages.push('<p><b>' + esc(m.from) + '</b> ' + esc(m.body) + '</p>')
        target = m.from
        if ($('mail')) $('mail').innerHTML = messages.slice(-12).join('')
        else h.note(m.from + ' sent a message')
        break
      case 'hello':
        h.note(m.from + ' waves hello!')
        break
      case 'emote':
        view.emote = m.body
        emoteEnd = Date.now() + 7500
        h.note(m.from + ' · ' + m.body)
        break
      case 'route':
        book.routes = [m.trail, ...book.routes].slice(0, W.maxRoutes)
        h.note('Trail shared by ' + m.trail.by)
        break
      case 'note':
        book.notes = [m.note, ...book.notes].slice(0, W.maxEntries)
        if ($('entry')) journal()
        else h.note('New memory from ' + m.note.from)
        break
    }
  }
  function connect(next: Mode, key: string) {
    leave()
    mode = next
    code = (next === 'duo' ? 'D' : 'G') + key
    const ws = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/' + next + '/' + key,
    )
    socket = ws
    ws.onopen = () => {
      if (socket === ws) send({ kind: 'join', player: self() })
    }
    ws.onmessage = (e) => {
      if (socket === ws) receive(JSON.parse(e.data))
    }
    ws.onclose = (e) => {
      if (socket === ws) {
        leave()
        h.close()
        if (e.code !== 4003) h.note('Connection ended. Back in solo mode.')
      }
    }
    h.note('Connecting…')
  }
  function action(a: string) {
    const value = (id: string) => ($(id) as HTMLInputElement).value.trim()
    if (a === 'social') show()
    if (a === 'new-duo' || a === 'new-group') {
      connect(
        a === 'new-duo' ? 'duo' : 'group',
        crypto.randomUUID().replaceAll('-', '').slice(0, 16).toUpperCase(),
      )
    }
    if (a === 'join') {
      const key = value('code').toUpperCase()
      if (!/^[DG][A-F0-9]{16}$/.test(key)) return h.note('Paste a full invitation code.')
      connect(key[0] === 'D' ? 'duo' : 'group', key.slice(1))
    }
    if (a === 'copy' && !navigator.clipboard) return h.note(code)
    if (a === 'copy')
      void navigator.clipboard
        .writeText(code)
        .then(() => h.note('Code copied'))
        .catch(() => h.note(code))
    if (a === 'leave') {
      leave()
      h.close()
    }
    if (a.startsWith('person-')) {
      target = a.slice(7)
      chat()
    }
    if (a === 'chat') chat()
    if (a === 'send' || a === 'block') {
      const to = value('recipient'),
        body = value('text')
      if (!players.has(to)) return h.note('Enter a player in this world.')
      if (a === 'block') {
        send({ kind: 'block', to })
        h.close()
        return
      }
      if (!body) return
      send({ kind: 'dm', to, body })
      messages.push('<p><b>You → ' + esc(to) + '</b> ' + esc(body) + '</p>')
      $('mail').innerHTML = messages.slice(-12).join('')
      ;($('text') as HTMLInputElement).value = ''
    }
    if (a.startsWith('hello-') || a.startsWith('invite-')) {
      const greet = a.startsWith('hello-')
      send({ kind: greet ? 'hello' : 'invite', to: a.slice(greet ? 6 : 7) })
      h.note(greet ? 'Wave sent' : 'Spar invite sent')
    }
    if (a === 'accept') {
      send({ kind: 'accept', to: invite })
      invite = ''
    }
    if (a === 'decline') invite = ''
    if (a === 'race') {
      send({ kind: 'race' })
      h.close()
    }
    if (a === 'hug' || a === 'lantern' || a === 'story') {
      send({
        kind: 'emote',
        body: a === 'hug' ? 'Cuddle' : a === 'story' ? 'Story time' : 'Heart lantern',
      })
      h.close()
    }
    if (a === 'book') journal()
    if (a === 'post') {
      const body = value('entry')
      if (body) send({ kind: mode === 'duo' ? 'entry' : 'story', body })
    }
    if (a === 'share-photo') {
      h.close()
      h.photo()
    }
    if (a.startsWith('shared-')) h.ghost(book.routes[Number(a.slice(7))])
  }
  function frame(now: number, dt: number) {
    if (!connected) return ''
    if (emoteEnd < now) view.emote = undefined
    if (now - last > W.sendEvery) {
      const player = self(),
        key = JSON.stringify(player)
      if (key !== previous) {
        send({ kind: 'step', player })
        previous = key
      }
      last = now
    }
    for (const [i, q] of view.peers.entries()) {
      const goal = players.get(q.name)!
      const together = view.emote === 'Cuddle' && view.mode === 'duo'
      const offset = distance(p, goal) < 0.58 ? 1.16 * (i + 1) : 0
      const k = 1 - Math.exp(-dt * 5)
      q.x += ((together ? p.x + 0.51 * Math.cos(p.yaw) : goal.x + offset) - q.x) * k
      q.z += ((together ? p.z - 0.51 * Math.sin(p.yaw) : goal.z) - q.z) * k
      q.phase = goal.phase
      q.yaw = together ? p.yaw : goal.yaw
    }
    if (!race || now - race.start > 180000) return ''
    if (race.winner) return race.winner + ' won the trail race'
    return race.start > now
      ? 'Race in ' + Math.ceil((race.start - now) / 1000)
      : 'Race · ' + Math.floor(race.scores[p.name] || 0) + ' / ' + W.race + ' m'
  }
  return {
    action,
    frame,
    connect,
    send,
    leave,
    get invite() {
      return invite
    },
    get prints() {
      return book.prints
    },
  }
}
