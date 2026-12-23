const strip = document.querySelector('.coasts')
const next = document.querySelector('#next')
const previous = document.querySelector('#previous')
const reduce = matchMedia('(prefers-reduced-motion:reduce)')
function arrows() {
  previous.disabled = strip.scrollLeft <= 1
  next.disabled = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 1
}
function turn(step) {
  const frames = strip.querySelectorAll('figure')
  const width = frames[1].offsetLeft - frames[0].offsetLeft
  strip.scrollBy({ left: step * width, behavior: reduce.matches ? 'instant' : 'smooth' })
}
strip.addEventListener('scroll', arrows, { passive: true })
window.addEventListener('resize', arrows)
arrows()
next.onclick = () => turn(1)
previous.onclick = () => turn(-1)

const reel = document.querySelector('#reel')
const link = document.querySelector('#preview')
const box = document.querySelector('dialog')
const direct = document.querySelector('#direct')
link.addEventListener('click', (e) => {
  if (!box.showModal || e.ctrlKey || e.metaKey || e.shiftKey) return
  e.preventDefault()
  box.showModal()
  direct.hidden = true
  reel.src = link.href
  reel.play().catch(() => {
    direct.hidden = false
  })
})
function release() {
  reel.pause()
  reel.removeAttribute('src')
  reel.load()
}
box.addEventListener('close', release)
document.querySelector('#stop').onclick = () => box.close()
box.addEventListener('click', (e) => {
  if (e.target === box) box.close()
})
window.addEventListener('pagehide', () => {
  if (box.open) box.close()
})
