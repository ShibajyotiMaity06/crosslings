// Loaded before either renderer so a prompt fired during a large download
// stays available until the player chooses Install.
type Invitation = Event & {
  prompt(): Promise<unknown>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
let invite: Invitation | undefined
let added = false
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  invite = event as Invitation
})
window.addEventListener('appinstalled', () => {
  added = true
  invite = undefined
})

export function installed() {
  return (
    added ||
    matchMedia('(display-mode: standalone)').matches ||
    !!(navigator as Navigator & { standalone?: boolean }).standalone
  )
}
export function installButton() {
  return installed() ? '' : '<button id="installGame" class="soft">Add to Home Screen</button>'
}

export function connectInstall() {
  const button = document.getElementById('installGame')
  if (!button) return
  button.onclick = async () => {
    const prompt = invite
    if (prompt) {
      invite = undefined
      try {
        await prompt.prompt()
        if ((await prompt.userChoice).outcome === 'accepted') {
          button.textContent = 'Installation requested'
          return
        }
        return
      } catch {
        /* Show menu guidance if the prompt has expired. */
      }
    }
    const { modal } = await import('./ui')
    const apple =
      /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    const ios =
      '<p><b>Safari on iPhone</b></p><p>Open Share from the toolbar or the page menu. Choose <b>Add to Home Screen</b>, enable <b>Open as Web App</b> if available and tap Add.</p>'
    const chrome =
      '<p><b>Chrome on Android</b></p><p>Open the three-dot menu. Look for <b>Install and create shortcut</b> or <b>Add to Home screen</b>, then choose Install.</p>'
    modal(
      'Take your island along',
      `
     <img class="installMark" src="/crosslings-192.png" alt="">
     ${apple ? ios + chrome : chrome + ios}
     <p>On a computer, look for Install in the browser menu or address bar.</p>
     <small>Keep your recovery code before switching to the app. Connect to the same server to load or save an island.</small>
   `,
      'howInstall',
    )
  }
}
