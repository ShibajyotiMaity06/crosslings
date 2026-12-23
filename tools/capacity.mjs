// Planning scenarios, separate from game balance. Re-check the published
// limits in SAFETY.md before using this estimate for a public release.
const budget = {
  workers: 100000,
  d1read: 5000000,
  d1write: 100000,
  doRequests: 100000,
  duration: 13000,
  objectRead: 5000000,
  objectWrite: 100000,
}
const profiles = [
  { name: 'Solo', http: 55, solo: 43 },
  { name: 'Daily meetup', http: 70, solo: 45, minutes: 20, sockets: 2, actions: 35, alarms: 10 },
  { name: 'Long meetup', http: 145, solo: 80, minutes: 60, sockets: 4, actions: 110, alarms: 30 },
]
function usage({ http, solo, minutes = 0, sockets = 0, actions = 0, alarms = 0 }, alwaysOn = false) {
  const incoming = actions + (minutes + sockets) * 5
  const changes = sockets + alarms + actions
  return {
    workers: http + sockets,
    d1read: 6 * http + 32 * changes,
    d1write: solo + 8 + 5 * changes,
    doRequests: sockets + alarms + incoming / 20,
    duration: 0.128 * (alwaysOn ? (minutes * 60) / 2 : sockets + alarms + incoming),
    objectRead: 6 * changes,
    objectWrite: 4 * changes + 2 * sockets,
  }
}
const capacity = (p, f = 1) => {
  const sorted = Object.keys(budget)
    .filter((k) => p[k] > 0)
    .map((k) => [k, Math.floor((f * budget[k]) / p[k])])
    .sort((a, b) => a[1] - b[1])
  return sorted[0]
}
for (const p of profiles) {
  const spend = usage(p)
  const [limit, maximum] = capacity(spend)
  const target = capacity(spend, 0.7)[1]
  const continuous = capacity(usage(p, true), 0.7)[1]
  console.log(p.name, { ...spend, limit, maximum, target, continuous })
}
