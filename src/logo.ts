// Vector art shared between camp and the highland opening. The central arch
// links the two ridges and the river continues through the lower ornament.
export function crest(id: string) {
  const pine = (x: number, y: number, h: number) =>
    `<path transform="translate(${x} ${y}) scale(${h / 21})" d="M0 0l-3.4 8 1.9-.5-3.4 6.2 2.2-.6-3.2 5 4.9-1v4h2v-4l4.8 1-3.2-5 2.3.6-3.4-6.2 1.9.5Z"/>`
  return `<svg class="crest" aria-hidden="true" viewBox="-64 -61 128 116" fill="url(#${id})">
  <defs><linearGradient id="${id}" x1="0" x2=".17" y1="0" y2="1">
   <stop stop-color="#ffe8a8"/><stop offset=".41" stop-color="#fff5cd"/><stop offset=".66" stop-color="#e8bd71"/><stop offset="1" stop-color="#fff6c0"/>
  </linearGradient></defs>
  <g stroke="url(#${id})" stroke-width="1.42" fill="none">
    <path d="M-39 3A39 39 0 0 1-8-42M8-42A39 39 0 0 1 39 3 M-44 16Q-30 36-10 37 M44 16Q30 36 10 37"/>
    <path stroke-width=".63" d="M-35-11A35 35 0 0 1-10-37M10-37A35 35 0 0 1 35-11 M-34 21Q-23 32-12 32M34 21Q23 32 12 32"/>
    <path d="M-47 12Q-18 14-11 6A14 14 0 0 1 11 6Q18 14 47 12M-19 16Q-12 15-9 10A10 10 0 0 1 9 10Q12 15 19 16"/>
    <path d="M4 11Q-17 15-2 18T-3 26Q-11 29-1 34L0 42" stroke-linecap="round"/>
  </g>
  <path d="M0-59L2-45 10-42 2-40 0-29-2-40-10-42-2-45Z M0 54L4 43 0 38-4 43Z"/>
  <path fill-rule="evenodd" d="M-49 7-24-25-17-17 -6-33 2-17 10-26 27-7 31-13 51 7Q25 10 14 4A16 16 0 0 0-15 5Q-33 9-49 7ZM-36-4-24-21-19-14-24-16-22-8-27-12ZM-20-5-6-29 1-12-6-18-4-10-10-14ZM1-11 10-22 25-4 13-12 14-7 8-15Z"/>
  ${pine(-49, -18, 26)}${pine(-56, -6, 13)}${pine(47, -21, 29)}${pine(55, -7, 16)}
  <path d="M-24 21l8-1-2 2ZM24 22l-9 2-3-3Z M-33 15l8 1-4 2ZM31 17l-6-1-4 1Z"/>
 </svg>`
}
export function wordmark() {
  const emblem = document.createElement('span')
  emblem.className = 'islandMark'
  emblem.innerHTML = crest('island-gold') + '<span>Crosslings</span><i></i>'
  return emblem
}
