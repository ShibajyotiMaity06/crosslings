const lab = new URLSearchParams(location.search).get('lab')
if (lab === 'gallery') void import('./gallery').then((m) => m.gallery())
else if (lab === 'bridge') void import('./lab').then((m) => m.bridgeLab())
else
  void import('./game')
    .then((m) => m.start())
    .catch((e) => {
      console.error(e)
      document.getElementById('game')!.innerHTML =
        '<div style="color:white;text-align:center;padding:20vh 30px">Could not load your island. Check your connection and reload.</div>'
    })

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/reconnect.js').catch(() => {
    // An unavailable cache must not prevent an online game.
  })
}
