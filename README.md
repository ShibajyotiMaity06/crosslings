# Crosslings

[Watch the 30-second gameplay preview](http://localhost:5173/about) or [open the local video](public/visit/journey.mp4). The crossing between Sky and Snow is from two separate game clients. The gallery uses frames from all eight climates.

Open [Crosslings](http://localhost:5173/) and choose **Explore now** to roam the northern range. Use WASD, Shift, Space and mouse drag, or the touch stick and jump button. Press M for the map. **Trail run** starts a race through six rings. Beat your own blue replay fox, then check **Field guide → Personal best** for your times at each gate. Discoveries, routes and best times are local to this browser.

![The northern range](docs/preview/range.png)

Choose **Landscapes** on the title screen or in the Field guide. Try [Sky](http://localhost:5173/?trail=sky), [Snow](http://localhost:5173/?trail=snow) or [Mushroom](http://localhost:5173/?trail=mushroom). These free walks use a separate trail fox and leave your island alone. Use the weather icon to change the light. The palm tree opens the other routes.

Tap the camera or press **C** to enter photo mode. Drag to compose, adjust the lens and press the shutter. Tap **Keep** in each landscape. Open **Landscapes → My travel print** to download a sheet with your latest picture from each climate.

![Eight photos taken and arranged by the game](docs/preview/print.jpg)

**Start a new island** opens [island camp](http://localhost:5173/?view=camp) for hatching, care, building, bridging, raids and the [island games](FESTIVAL.md). Return to the range from camp using Settings → Explore in 3D. Saved players enter the range directly unless a meeting, visit or hatch is in progress.

See the [landscape gallery and renderer notes](RANGE.md) for the nine visual treatments, material sources and physical phone checklist.

## Play on this PC

1. Double-click **Play Crosslings.cmd**. If the server is already running, open [Crosslings on this PC](http://localhost:5173/).
2. Choose a nickname and save the private recovery code. It gives access to your island. The code works against the same database. A new installation or a future hosted copy starts with a different database.
3. Pick an egg and hold the shell for 30 seconds. Let go to pause. Use a finger, mouse, Space or Enter.
4. Tap a sparkling bush, log, rock or shell. A tiny ring shows when it will return. Tap the stock icons for hints. Gather wood first and build a nest.
5. Tap the portrait for needs. Use **Feed**, **Play** then tap a target, **Nap** and **Wake**. Tap the ground to walk or your companion for a cuddle.
6. Use the magnifier, scroll or pinch to zoom. Drag to look around. The book shows your Field Journal, family and discoveries.

A first run on another PC needs Node.js 24 and a network connection to install the free packages. Once installed, the local game can run without an external art service or AI. Keep the launcher window open if it started the server. Press Ctrl+C there to stop. Local saves are under `.wrangler/state`. Keep that directory private and preserve it between sessions.

## First visit, photo album and sound

The first hatch starts a short series of prompts. Replay unfinished steps from **Settings → How to play → Show tips**. Use **Field guide → Show movement tips** in 3D. The sound switch is shared. Sound starts with interaction. Wind and surf follow the region and weather, and footsteps track the paws. Battery saver limits rendering to 30 frames per second and lowers the pixel count. It starts enabled on touch devices reporting at most 2 GB of memory. You can change it anytime.

Choose **Take a snapshot** in Settings or the Field guide, or press P in 3D. Turn the frame on or off, save the PNG, or choose Share when the device supports [native file sharing](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share). The image comes directly from the game scene. Sharing uses the device sheet and sends only the selected image. A guest's details also offer **Share a postcard**.

At any of the 12 landmarks choose **Keep** beside the snapshot title. The photo album in the Field guide holds one smaller copy per destination. Tap an empty slot to find a landmark on the map. Tap a picture to view or remove it. The album, trail discoveries and best time stay on this browser. Save full-size PNGs before clearing site data.

## Install on a phone

Open the shared HTTPS address and keep the recovery code. In camp Settings or the Field guide, choose **Add to Home Screen**. Where the [browser offers a deferred installation prompt](https://developer.mozilla.org/en-US/docs/Web/API/BeforeInstallPromptEvent/prompt), the button opens it on a tap. Otherwise it displays steps for the browser menu.

- In [iPhone Safari](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/27/ios/27), open Share, choose Add to Home Screen, turn on Open as Web App if shown, then tap Add.
- In [Chrome for Android](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=en), check the three-dot menu for the install or home-screen option and follow the prompt.

Use the same server after installation. If the new window has no island, use **Recover island**. The installed app still needs a connection. The offline page contains only the reconnect artwork.

## See a crossing with one computer

Double-click **Bridge demo.cmd** on Windows. Chrome or Edge opens two temporary windows. Leave them open for the 30-second warmup while the demo creates fresh local test accounts, hatches two companions and pairs the touching edges. It leaves the regular player profile alone. Both windows must be visible.

Click **Visit**. Tap the visiting creature on the receiving screen to greet, play or trade. Try **Raise bridge** and lower it within five seconds, then repeat and let the countdown finish. Tap the guest to dress it or download a snapshot. Join the edges again for a return and souvenir. Closing both windows ends the demo. The temporary cookies disappear. Test saves remain in the local database.

You can also open one ordinary and one private browser window on the local game. Hatch a companion in each, choose **Bridge → Invite friends** in one and **Bridge → Enter a bridge code** in the other. Use right and left edges. The [50-creature gallery](http://localhost:5173/?lab=gallery) and [original bridge test](http://localhost:5173/?lab=bridge) are separate local views.

## Two real phones

The server listens only on this computer. A localhost QR code points back to the scanning phone. Testing on real phones requires the same trusted HTTPS origin for both devices, with the Worker, Durable Objects and D1 configured. No account, hosted database, domain or public deployment was created for this build. The all-zero D1 ID in `wrangler.jsonc` is only a local placeholder. Do not expose Vite or its local database inspector to the public internet.

Use different accounts in Android Chrome and iPhone Safari. Scan the invitation with the second phone’s camera or enter the bridge code. Place both phones flat, swipe out on one and in on the other, or tap the two touching edge buttons. Try 20 crossings, rotations, a phone call, locking, loss of signal, lifting and lowering, denied motion permission and manual raising. Check that only one creature returns. See [checkpoint notes and phone steps](CHECKPOINTS.md).

For the automated local counterpart, install Chrome and Playwright WebKit, then run `npm.cmd run test:mixed` with the local server running. The test creates two fresh game islands. After the hatch timers, it uses real camp controls, alternates 20 visits and returns across separate engines, rotates the views, disconnects each side and checks a stranded guest's return. On this PC the Playwright installation is under `.cache\browsers`. Set `$env:PLAYWRIGHT_BROWSERS_PATH="$PWD\.cache\browsers"` if the default browser path is empty.

## Try a raid

Both players open Bridge after pairing, tap **Raids off** and confirm **Allow raids**. A young or adult creature can visit, then use **Bridge → friend → Raid this island**. Babies must reach day two first. The normal demo starts with babies.

Grab one berry, up to ten shells, or one free flower garland. The thief automatically runs home. Time **Dodge** to avoid hits. The defender can tap the ground to drop a coconut every five seconds, use **Wind** or **Tackle**, or use **Blow** to request local mic input. No microphone recording is stored or sent. A fence delays departure. A trap gives an initial hit. Four hits return the item.

Try raising the bridge during the chase. After five seconds a trapped thief can be shaken for the item. Tap **Shake** or opt into **Tilt**. A trapped visitor follows the regular guest rules. Three attempts per pair are shared across both directions each UTC day. Raids are off by default.

## Games and discoveries

Tap the star at camp to play The Hollow, table football, Windrush sprint or hide and seek. Rescue a lost egg on a bridge. The companion portrait opens trick lessons and the weather button opens seasonal harvests. Use Bridge to send a faraway visit link. The [play guide](FESTIVAL.md) lists the controls, secrets and phone checks.

## Memories and growth

Tap the portrait, then **Open diary**. Feeding, cuddles, visits, playing together, helping and raids produce short entries. A stolen item can leave a seven-day grudge. The specific thief can clear it by sharing food. At night, sleeping companions replay recent moments as illustrated thought bubbles.

Repeated experiences gradually affect temperament and appearance. Feed often for a round belly, visit different islands for wings, share to build a glow, nap for moss and raid or defend for horns. These changes are separate from inherited genes.

## Visual guide

The [northern range](RANGE.md) uses a freely moving 3D camera. All eight island types share its 12 landmarks. The ground material, vegetation, sky, weather effects and water change with your island. **Explore now** without a save uses the highland forest.

The [island gallery](ISLANDS.md) shows the separate fixed-angle PixiJS camp. The light and shadows on its miniature scenery are rendered offline. Water, foliage, companions and the bridge move in real time. Neither view needs Blender, paid assets, a subscription or runtime AI.

## Development

Use PowerShell in this directory. On a clean checkout run `npm.cmd ci`. The installed workspace is ready. Use `npm.cmd run dev` for the regular local server.

| Command | Purpose |
| --- | --- |
| `npm.cmd test` | Rules, genetics, gait, bridge, stranding, saving, terrain, sky and canopy checks |
| `npm.cmd run build` | Check TypeScript and bundle the client and Worker |
| `npm.cmd run preview` | Start the last build at localhost port 4173 |
| `npm.cmd run test:offline` | Test the offline reconnect screen against a running preview |
| `node_modules\\.bin\\tsx.cmd tests/diary.mjs` | Check visible growth, the diary and night memories |
| `npm.cmd run test:festival` | Play the giant, games, rescue, visits, tricks, island secrets and seasons on fresh test accounts |
| `npm.cmd run test:raid` | Exercise a successful defense and escape on two local test accounts |
| `npm.cmd run test:camera` | Check ten sizes, zoom, rotation and pan |
| `npm.cmd run test:solo` | Hatch, gather, build and recover after erasing browser data |
| `npm.cmd run test:day` | Gather and build all seven structures on real timers |
| `npm.cmd run test:save` | Exercise conflicting and repeated requests |
| `npm.cmd run test:bridge` | Cross the prototype 20 times in isolated browser sessions |
| `npm.cmd run test:meet` | Five authenticated clients and a mid-crossing disconnect |
| `npm.cmd run test:visit` | Visit, interrupt signal, trade, strand, dress and return |
| `npm.cmd run test:family` | Pair, hatch, switch and retire using dates adjusted only for two new local accounts |
| `npm.cmd run test:range` | Check movement, map, travel and starting the timed trail |
| `node --import tsx tests/fronts.mjs` | Inspect title, island creation and eggs at four screen sizes, plus seven additional 3D title sizes |
| `node --import tsx tests/regions.mjs` | Load eight example saves through camp, check 3D material requests, local maps and rotation, then return to camp |
| `node tests/visual.mjs` | Capture adjustable 3D viewpoints in the dev renderer |
| `node tests/traverse.mjs` | Measure repeated moving routes, changing weather and rotation at phone sizes |
| `npm.cmd run test:scenes` | Render all habitats, phone layouts and journal pages |
| `npm.cmd run test:demo` | Exercise the paired launcher without opening visible windows |

Except for the rules, build, preview and launcher checks, the browser and integration tests expect the development server on port 5173. Use installed Chrome, or set `$env:CHANNEL='msedge'` for browser tests. Run them locally. They create test islands, and the family test needs Node 24 with the local D1 emulator. Screenshots go into `test-results`. Keep test data and recovery codes private.

## Regenerate the art

All game assets are in the repository. Rebuilding them is optional. The commands below run from the project folder in PowerShell. The two source downloaders need internet access. See the [asset credits](RANGE.md#credits) for the source data.

```powershell
python -m pip install --target .cache/renderlib -r tools/requirements.txt
python tools/materials.py
node tools/pack-materials.mjs
node tools/sky-data.mjs
node --import tsx tools/weather.mjs
node --import tsx tools/relief.mjs
node --import tsx tools/atlas.mjs
node --import tsx tools/twilight.mjs
node tools/linen.mjs
node tools/embroidery.mjs
python tools/horizon.py
python tools/flagstones.py
python tools/swell.py
python tools/ash.py
python tools/cumulus.py
python tools/cumulus.py --assemble
python tools/firmament.py
python tools/florist.py
python tools/florist.py --assemble
python tools/hamlet.py
Copy-Item -Path .cache/harbour/harbour*.webp -Destination public/wild/ -Force
node --import tsx tools/quays.mjs
python tools/quaylights.py
New-Item -ItemType Directory -Force public/wild/quays
Copy-Item -Path .cache/quays/*.webp -Destination public/wild/quays/ -Force
```

The offline lighting scripts use Python, Embree and the material files in `.cache/materials`. They can take hours on a laptop. For a small preview that preserves the shipped art, try `python tools/habitat.py --preview --width 768 --samples 8 Jungle`.

```powershell
python tools/canopy.py
python tools/habitat.py
python tools/treasures.py
python tools/ocean.py
python tools/lagoon.py --bed
python tools/lagoon.py
python tools/rim.py
```

With the local development server open, `node tools/icons.mjs` renders the application icons from the companion geometry. `npm.cmd run photos` records the island gallery using browser fixtures. `node tools/landscapes.mjs` renders the day and night landscape galleries with the same game shaders.

To recreate the 96-second tour of all nine environments, leave the development server running and run `node tools/tour.mjs`. The script uses a free local FFmpeg with VP9 encoding. Set `$env:FFMPEG` to the executable path if it is outside your PATH. The silent video goes to `test-results/Crosslings.webm`. It uses the game's renderer and a fixed 30 fps clock so it can be reproduced independently of live frame rates.

### Local visual review

Open `test-results/Showcase.html` in a browser. Watch the 96-second tour, compare all eight day and night environments and camps, or jump to **Before and after**. Drag the divider or focus it and use the arrow keys. The left side shows the opening and galleries from commit `0f7d468`. The right side shows the new artwork. The two galleries use different camera positions in some scenes. The last section includes the crossing video, travel print and a six-gate run.

The page reads local photos, fonts and films. Keep the folders together. The playable links need the regular game server on port 5173. The gallery's 96-second film is separate from the game download. The MP4 version on this PC works with the Windows WebKit test browser.

The capture files are local and excluded from Git. After recording the tour, regenerate the rest of the review page in a fresh PowerShell session with the development server running. For the night captures, install the matching Playwright WebKit engine with `node_modules\.bin\playwright.cmd install webkit`.

```powershell
npm.cmd run photos
node tools/landscapes.mjs
node --import tsx tests/regions.mjs
$env:ENGINE='webkit'
$env:NIGHT='1'
node --import tsx tests/regions.mjs
Remove-Item Env:ENGINE, Env:NIGHT
node --import tsx tools/showcase.mjs --mp4
node tests/showcase.mjs
```

The optional `--mp4` flag converts the tour with a local FFmpeg build supporting libx264. The gallery can use the WebM version without conversion. Generating the comparison requires the earlier Git commit to be available locally.

## Privacy and local capacity

Open **Settings → People & privacy** to unblock an island, read the [privacy page](http://localhost:5173/privacy) or delete an island. The Account button is available before the first hatch. Open a player's details in a room or a visit to report or block them. Blocking ends any visit between you. Tap the away indicator to check for a return. Reports stay in a private queue on the current server. No moderator service is connected.

[Safety and capacity notes](SAFETY.md) explain deletion, limitations and load tests. Run `npm.cmd run capacity` to compare the daily player estimates for different patterns of play.

## Membership preview

After the first hatch, choose **Settings → Support Crosslings**. Pick Wild rose, Moonrise or Evergreen. Try the free local preview to wear it in camp, on visits and in 3D. The journal shows six places. End the preview anytime. Existing companions stay with you, and eggs wait when the free places are occupied. [Membership and launch checks](LAUNCH.md) cover local testing, the optional Stripe sandbox and the capture tools.

## Current scope

The [design guide](GAME_DESIGN.md) defines the playtest. [PLAN.md](PLAN.md) and [checkpoint notes](CHECKPOINTS.md) record the build order and decisions. The local build includes camp, the 3D range, raids, family, games, safety controls and a membership preview. Browser checks are provisional. Physical phone checks, a week with real players, a real Stripe sandbox checkout, privacy review, moderation and public hosting are still pending. The working name has no trademark clearance.
