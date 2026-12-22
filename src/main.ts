const lab = new URLSearchParams(location.search).get('lab')
const query = new URLSearchParams(location.search)
if (lab === 'gallery') void import('./gallery').then((m) => m.gallery())
else if (lab === 'bridge') void import('./lab').then((m) => m.bridgeLab())
else if (query.has('join') || query.get('view') === 'camp')
  void import('./game')
    .then((m) => m.start())
    .catch((e) => {
      console.error(e)
      document.getElementById('game')!.innerHTML =
        '<div style="color:white;text-align:center;padding:20vh 30px">Could not load your island. Check your connection and reload.</div>'
    })
else
  void import('./wild/play')
    .then((m) => m.start())
    .catch((e) => {
      console.error(e)
      document.getElementById('game')!.innerHTML =
        '<div style="padding:20vh 8vw;color:white">3D could not start. Enable WebGL and reload, or <a href="/?view=camp" style="color:white">open island camp</a>.</div>'
    })

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/reconnect.js').catch(() => {
    // An unavailable cache must not prevent an online game.
  })
}
