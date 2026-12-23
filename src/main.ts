import './install'
import { crest } from './logo'
const curtain = document.getElementById('arrival')!
curtain.querySelector('i')!.innerHTML = crest('dawn')
function reveal() {
  // Leave the artwork up during the renderer's first shader compilation.
  requestAnimationFrame(() => {
    curtain.style.opacity = '0'
    window.setTimeout(() => curtain.remove(), 540)
  })
}

const lab = new URLSearchParams(location.search).get('lab')
const query = new URLSearchParams(location.search)
if (lab === 'gallery') void import('./gallery').then((m) => m.gallery()).finally(reveal)
else if (lab === 'bridge') void import('./lab').then((m) => m.bridgeLab()).finally(reveal)
else if (location.hash.startsWith('#visit=') || query.has('join') || query.get('view') === 'camp')
  void import('./game')
    .then((m) => m.start())
    .catch((e) => {
      console.error(e)
      document.getElementById('game')!.innerHTML =
        '<div style="color:white;text-align:center;padding:20vh 30px">Could not load your island. Check your connection and reload.</div>'
    })
    .finally(reveal)
else
  void import('./wild/play')
    .then((m) => m.start())
    .catch((e) => {
      console.error(e)
      document.getElementById('game')!.innerHTML =
        '<div style="padding:20vh 8vw;color:white">3D could not start. Enable WebGL and reload, or <a href="/?view=camp" style="color:white">open island camp</a>.</div>'
    })
    .finally(reveal)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/reconnect.js').catch(() => {
    // An unavailable cache must not prevent an online game.
  })
}
