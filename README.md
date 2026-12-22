# Crosslings

**3D exploration checkpoint**. Open [Crosslings](http://localhost:5173/) and choose **Explore now** to roam the northern range. Use WASD, Shift, Space and mouse drag, or the touch stick and jump button. Press M for the map. The field guide has a timed run. Discoveries and best times are local to this browser.

![The northern range](docs/preview/range.png)

**Start a new island** opens the original [camp](http://localhost:5173/?view=camp) for hatching, care, building, bridging and raids through Prompt 8. Return to the range from camp using Settings → Explore in 3D. Saved players enter the range directly unless a meeting, visit or hatch is in progress.

See [checkpoint notes](RANGE.md) for limitations and art credits.

## Play on this PC

1. Double-click **Play Crosslings.cmd**. If the server is already running, open [Crosslings on this PC](http://localhost:5173/).
2. Choose a nickname and save the private recovery code. It gives access to your island. The code works against the same database. A new installation or a future hosted copy starts with a different database.
3. Pick an egg and hold the shell for 30 seconds. Let go to pause. Use a finger, mouse, Space or Enter.
4. Tap a sparkling bush, log, rock or shell. A tiny ring shows when it will return. Tap the stock icons for hints. Gather wood first and build a nest.
5. Tap the portrait for needs. Use **Feed**, **Play** then tap a target, **Nap** and **Wake**. Tap the ground to walk or your companion for a cuddle.
6. Use the magnifier, scroll or pinch to zoom. Drag to look around. The book shows your Field Journal, family and discoveries.

A first run on another PC needs Node.js 24 and a network connection to install the free packages. Once installed, the local game can run without an external art service or AI. Keep the launcher window open if it started the server. Press Ctrl+C there to stop. Local saves are under `.wrangler/state`. Keep that directory private and preserve it between sessions.

## See a crossing with one computer

Double-click **Bridge demo.cmd** on Windows. Chrome or Edge opens two temporary windows. Leave them open for the 30-second warmup while the demo creates fresh local test accounts, hatches two companions and pairs the touching edges. It leaves the regular player profile alone. Both windows must be visible.

Click **Visit**. Tap the visiting creature on the receiving screen to greet, play or trade. Try **Raise bridge** and lower it within five seconds, then repeat and let the countdown finish. Tap the guest to dress it or download a snapshot. Join the edges again for a return and souvenir. Closing both windows ends the demo. The temporary cookies disappear. Test saves remain in the local database.

You can also open one ordinary and one private browser window on the local game. Hatch a companion in each, choose **Bridge → Invite friends** in one and **Bridge → Enter a bridge code** in the other. Use right and left edges. The [50-creature gallery](http://localhost:5173/?lab=gallery) and [original bridge test](http://localhost:5173/?lab=bridge) are separate local views.

## Two real phones

The server listens only on this computer. A localhost QR code points back to the scanning phone. Testing on real phones requires the same trusted HTTPS origin for both devices, with the Worker, Durable Objects and D1 configured. No account, hosted database, domain or public deployment was created for this build. The all-zero D1 ID in `wrangler.jsonc` is only a local placeholder. Do not expose Vite or its local database inspector to the public internet.

Use different accounts in Android Chrome and iPhone Safari. Scan the invitation with the second phone’s camera or enter the bridge code. Place both phones flat, swipe out on one and in on the other, or tap the two touching edge buttons. Try 20 crossings, rotations, a phone call, locking, loss of signal, lifting and lowering, denied motion permission and manual raising. Check that only one creature returns. See [checkpoint notes and phone steps](CHECKPOINTS.md).

## Try a raid

Both players open Bridge after pairing, tap **Raids off** and confirm **Allow raids**. A young or adult creature can visit, then use **Bridge → friend → Raid this island**. Babies must reach day two first. The normal demo starts with babies.

Grab one berry, up to ten shells, or one free flower garland. The thief automatically runs home. Time **Dodge** to avoid hits. The defender can tap the ground to drop a coconut every five seconds, use **Wind** or **Tackle**, or use **Blow** to request local mic input. No microphone recording is stored or sent. A fence delays departure. A trap gives an initial hit. Four hits return the item.

Try raising the bridge during the chase. After five seconds a trapped thief can be shaken for the item. Tap **Shake** or opt into **Tilt**. A trapped visitor follows the regular guest rules. Three attempts per pair are shared across both directions each UTC day. Raids are off by default.

## Memories and growth

Tap the portrait, then **Open diary**. Feeding, cuddles, visits, playing together, helping and raids produce short entries. A stolen item can leave a seven-day grudge. The specific thief can clear it by sharing food. At night, sleeping companions replay recent moments as illustrated thought bubbles.

Repeated experiences gradually affect temperament and appearance. Feed often for a round belly, visit different islands for wings, share to build a glow, nap for moss and raid or defend for horns. These changes are separate from inherited genes.

## Visual guide

The [island gallery](ISLANDS.md) contains game captures with example saves, including nighttime. The art uses procedurally modeled meshes, offline lighting and shadow rendering, live WebGL water, articulated animated companions and local Web Audio. No Blender, paid assets, subscriptions or runtime AI are needed. It is a tilted miniature world with a fixed camera angle and zoom.

## Development

Use PowerShell in this directory. On a clean checkout run `npm.cmd ci`. The installed workspace is ready. Use `npm.cmd run dev` for the regular local server.

| Command | Purpose |
| --- | --- |
| `npm.cmd test` | Rule, genetics, gait, bridge and stranding tests |
| `npm.cmd run build` | Check TypeScript and bundle the client and Worker |
| `npm.cmd run preview` | Start the last build at localhost port 4173 |
| `npm.cmd run test:offline` | Test the offline reconnect screen against a running preview |
| `node_modules\\.bin\\tsx.cmd tests/diary.mjs` | Check visible growth, the diary and night memories |
| `npm.cmd run test:raid` | Exercise a successful defense and escape on two local test accounts |
| `npm.cmd run test:camera` | Check ten sizes, zoom, rotation and pan |
| `npm.cmd run test:solo` | Hatch, gather, build and recover after erasing browser data |
| `npm.cmd run test:day` | Gather and build all seven structures on real timers |
| `npm.cmd run test:save` | Exercise conflicting and repeated requests |
| `npm.cmd run test:bridge` | Cross the prototype 20 times in isolated browser sessions |
| `npm.cmd run test:meet` | Five authenticated clients and a mid-crossing disconnect |
| `npm.cmd run test:visit` | Visit, interrupt signal, trade, strand, dress and return |
| `npm.cmd run test:family` | Pair, hatch, switch and retire using dates adjusted only for two new local accounts |
| `npm.cmd run test:scenes` | Render all habitats, phone layouts and journal pages |
| `npm.cmd run test:demo` | Exercise the paired launcher without opening visible windows |

Except for the rules, build, preview and launcher checks, the browser and integration tests expect the development server on port 5173. Use installed Chrome, or set `$env:CHANNEL='msedge'` for browser tests. Run them locally. They create test islands, and the family test needs Node 24 with the local D1 emulator. Screenshots go into `test-results`. Keep test data and recovery codes private.

## Regenerate the art

The committed renders work immediately. Optional Python tools were tested with 64-bit Python 3.14. From the project root run the following commands to rebuild assets. The icons and browser captures require the dev server.

```powershell
python -m pip install --target .cache/renderlib -r tools/requirements.txt
python tools/island.py 2640 20 public/art/jungle.webp 0.75
python tools/render.py
python tools/props.py
python tools/ocean.py
python tools/rim.py
node tools/icons.mjs
npm.cmd run photos
```

## Current scope

The [design guide](GAME_DESIGN.md) gives Version 1 rules 1–6 and 8. [PLAN.md](PLAN.md) records the implementation choices and free-tier references. Browser checks are provisional. The owner deferred real-device and week-long playtesting. Validate crossing feel, raid balance and performance before expanding the playtest. Later content, subscriptions and public launch work remain outside this build.
