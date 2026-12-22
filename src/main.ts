const lab = new URLSearchParams(location.search).get('lab')
if (lab === 'gallery') void import('./gallery').then((m) => m.gallery())
else void import('./lab').then((m) => m.bridgeLab())
