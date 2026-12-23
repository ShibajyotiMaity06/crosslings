# Crosslings test log

## Prompt 0 · Plan

Copied the ten-page guide and standing project rules. Reviewed the Markdown, checked the free infrastructure limits and recorded assumptions in PLAN.md. No game code at this checkpoint.

## Prompt 1 · Bridge

Added a QR-linked room, two-stroke edge matching, a synchronized walking sphere, sensor opt-in, manual lift, 5-second warning, 20-second visibility grace, wake lock request and reconnect logic. The test route is `/?lab=bridge`.

- Four automated rule tests passed, including all 16 edge combinations and delayed settlement before, at and after the midpoint.
- Two isolated headless Chrome sessions (390×844 and 740×360 CSS pixels) completed 20 consecutive crossings on local Workers emulation. A right-to-top swipe joined them. The warning was cancelled and then allowed to break the link. Measured button-to-arrival times were 2281–2311 ms.
- The second browser opened the same URL encoded in the QR. Camera scanning, touch across bezels, accelerometers, real iOS backgrounding and perceived continuity remain unverified.

On two phones, open the test route over HTTPS, scan the QR on the other device and swipe from one screen onto the other. Tap Walk across 20 times, alternating devices. Repeat after rotating one phone. Try Raise bridge, lower it before five seconds, then let it break. Try motion both enabled and refused. Switch apps during a trip, return within 20 seconds, then repeat for longer. Check that the traveller is on only one side.

## Prompt 2 · A living creature

Added procedural coat maps and eyes, variable anatomy, a jointed walking and idle rig, voice synthesis, a gallery at `/?lab=gallery` and animated bridge travellers. Reviewed small and large portraits and increased clearance at the feet. Seven tests passed, including anatomy generation, planted feet and knee placement. The production build passed. The animated rig completed 20 more browser crossings with lift and restore. UI timings varied from 2285 to 4221 ms under desktop load. Hardware frame rate and perceived handoff still need testing.

On both phones, open the gallery, shuffle the group, and tap favourites to hear their voices. Ask a friend to find the same creature by sight. Repeat the bridge test while watching its paws and eyes. Check touch tracking on the island when available.

## Prompt 3 · Island and daily life

Added the code-rendered tropical miniature, water and weather, a title scene, three eggs, warmth, a hatch reveal, care, walking, fetch, naps, four resources, seven buildings, local light and an inventory by the nest. This checkpoint used local saves for browser tests. Cloud recovery follows in Prompt 4 and the remaining biome art follows in Prompt 6.

Twelve rule and rig tests passed. The mobile browser kept 27 seconds remaining after a reload during a 30-second hatch, fed a baby, threw a ball, collected wood, built a nest, slept and woke up. Inspected both phone and desktop captures. Corrected a line on the regrowth ring and kept the building menu header visible. Enjoyment over five minutes, Android frame rate and touch on physical devices still need human testing.

On both phones, start with a fresh nickname, choose different eggs, hold to hatch and release partway. Tap the creature and its portrait. Gather at the sparkling spots, choose Feed, choose Play and tap a destination, build the nest, then Nap and Wake. Check the same islands again after dark.

## Prompt 4 · Account recovery and saves

Moved the gameplay state to D1 with server-time transitions, a private random recovery code, hashed recovery and session values and an HTTP-only session cookie. Requests carry operation IDs and expected revisions. A repeated ID at the current revision returns the same result. An older revision cannot write again. Offline and daily quota errors have explicit messages. The local D1 binding uses an all-zero placeholder ID. No hosted database or deployment was created.

Local Worker tests covered concurrent requests, premature hatching, code replacement, revoked sessions, duplicate signups and stale versions. Three simultaneous attempts at one shell deposit awarded one shell. A UI test exposed a normal action arriving too soon after a build, so the client now respects the short interval before sending the next command.

On two phones, save a test account's private code on the first. Gather, build, note the numbers and close it. Recover on the second device and verify the same friend, island and inventory. The first session should be invalid. Use separate accounts for bridge play. Close the network and check the offline notice. Free quota exhaustion on real infrastructure has not been induced.

The full browser test restored the same creature ID, genes, buildings and stock after clearing cookies, session storage and local storage. The offline banner appeared. An image download was interrupted during the intentional disconnect. Loading now catches that condition and retries on reconnect.

## Prompt 5 · Meetups and stranding

Added five-player live rooms with auth, QR and code invitations, a graph of oriented edges, server-timed routes, lift and call grace, local motion opt-in and visual crossings. Added guest care, outfits, scene snapshots, postcards, souvenirs, mutual resource trades, greetings, fetch and sharing. SQLite stores the room. The owner save holds the only playable creature, and a host stores an ID. A guarded SQL statement updates all participating inventories or none.

Eighteen tests passed. Five authenticated local clients joined a four-edge chain. A mid-trip network cut and the 20-second grace left one pet ID and one host reference. Two isolated Chrome sessions used the actual game screens to pair right to top, travel, greet, exchange gifts, strand, dress, download a snapshot and return with a souvenir. Unit tests cover the 24-hour return using simulated time. Real-device gestures, real simultaneous lifts, 24 elapsed hours and live production failure recovery remain unverified.

On two HTTPS phones with hatched friends, choose Bridge then Invite friends. Scan the code or enter eight characters on the second. Pair the two touching edges, Visit, open Bridge and tap the visiting friend to greet or trade. Raise bridge and wait five seconds. Take a guest snapshot, pair again and check postcards. Repeat while lifting a phone and losing network access.

## Prompt 6 · Family and islands

Added all eight island scenes, eight native marks, the journal, family tree, adult pairing, an eight-hour nursery, slot management and retirement. Visible and hidden traits are passed down by the server. There are two siblings per pairing and both players confirm. Reviewed the 320×568, 390×844, 740×360 and 1100×760 views. Adjusted the framing to keep volcano peaks clear of the inventory and added weather access through Settings.

All 22 tests and the production build passed. A seeded line of 10,000 generations (20,000 births) gave 599 surprises, 2.995%, and 29,979 appearances of recessive features. All native types appeared between 2,437 and 2,577 times. A second run checked parental bias across 10,000 siblings. Simulated-time tests covered adult and heart requirements, egg timers, the daily cap, free slots and retirement. Browser fixtures rendered family branches, all eight settings and nighttime without page errors. The solo and two-player browser tests passed on the local production build.

On two phones, raise the creatures until day four. Bridge, visit and interact over two days to earn at least three hearts. Propose an egg and accept on the other device. Check each nursery, compare the siblings after eight hours and open each family tree. Verify a full island retains the egg. Retire only a test creature and verify its branch remains. Real elapsed time, real phones and ten friends playing for one week remain open gates. The game stays on Version 1 pending that feedback.

## Version 1 · Playability and art pass

Added local lantern lighting, swimming fish, butterflies, eight pairs of depth layers, foot contact shadows, berry and ball animation, construction effects and a pinch, wheel and drag camera. The camera stays fixed while bridged. Rendering pauses in a hidden tab. Scene depth is rendered once in the art generator to avoid repeated full-frame blur passes.

- A continuous six-minute browser run gathered, built all seven structures, played fetch, napped, rotated and reloaded with 69 saved actions. This measures functionality. Enjoyment still needs human feedback.
- Camera tests verified drag, pinch, wheel, reset and ten viewport sizes. All visible HUD buttons were reachable at their centers. The solo and paired browser tests passed again.
- Two accounts on the local Worker reached three hearts by greeting, playing and sharing. Used adjusted dates only for the newly created test accounts. Both players confirmed, saw different siblings and eight-hour timers, switched to their new companions, retired their founders and found both parents in the tree.

On phones, pinch and drag to inspect the island or use the magnifier, rotate to reset and start a bridge. Verify a single tap still picks a resource after zooming. Inspect fur at close range, moving feet, night visibility and smoothness on a low-cost device.

## Version 1 · Launchers and handoff

Added a default-browser launcher, a two-window local demo, a field camera, visible family members, standalone app icons and an offline reconnect page. Added connection restoration and a transaction receipt that survives later solo writes. Aligned gait in both directions across the seam. The browser test covered a brief network loss during a real crossing, recovery within grace and a single visitor. The longer five-client test verified custody after grace. The production preview also passed offline reload, recovery, trade, guest care and another 20 consecutive prototype crossings. The local demo handed a creature over in two automated browser contexts. Visible window placement on different desktops remains unverified.

## Prompt 7 · Raids

The owner deferred the human playtest and requested continuing in order. Added mutual opt-in, age checks, a three-attempt limit per pair per UTC day, protected loot types, slower return, active defenses, a timed dodge, lift, guest custody and tilt or shake. A flower garland is the free transferable decoration. The server holds the item in transit. Four hits, move timing, fence delay and a 25-second trapped-loot timeout are playtest choices in shared/config.ts.

The production build and 29 tests passed. Two test accounts with locally advanced ages confirmed a defender recovery and a successful escape. This shows that both outcomes are reachable. Human balance is unmeasured. Use the two-phone steps in README.md, repeat with defenders swapped, try each defense with device permissions denied, then repeat with mic and motion enabled. Check the loot totals, both visitor locations and the daily limit.

## Prompt 8 · Memory and change

Added short template-based diary entries, event histories, seven-day grudges, forgiveness when the thief shares a berry, personality changes and five visible growth effects. Habits use a cooldown and accumulate separately from inherited genes. The night replay cycles through animated illustrated thought bubbles from recent events. It is a short recap, with no microphone recordings or server AI.

All 31 rule tests and the production build passed. Same-age creatures with identical genes developed different appearances and temperaments under two care routines. The grudge tests covered forgiveness and the seven-day deadline. A browser test opened the diary, displayed growth traits and observed the night replay with a local example save.

On two phones, compare friends with different care routines after several days. Have one steal, check the other’s diary, share a berry with that creature and check the reconciliation. Nap at night and watch for the recent memories. Real multi-day changes, subjective balance, physical sensors and low-cost phone performance still need verification. The timed session reached Prompt 8. Prompts 9–12 remain future work.

## Graphics pass · The range and eight island habitats

The 3D environments share a 2,048 m square of walkable terrain and 12 destinations. Each island now has its own relief chart, waterfront lighting and a distinct mix of landscape details. Look for the sailing ships in Ocean, the stone arch in Desert, the cave-like space under the mangroves, the aurora above Snow and the suspended gardens in Sky. New shaders and offline textures cover clouds, distant peaks, wet wood, ice, volcanic rock and waves. The fox has a woven scarf, more detailed fur, a revised gait and paw impressions. The camp artwork was rendered again with separate daylight, night and reflection images. The server rules are unchanged in this checkpoint.

Open [the game on this PC](http://localhost:5173/) and choose **Explore now**. Use **M** to open the map and the book to return to camp. For a visual comparison open `test-results/Showcase.html`. The gallery and silent 96-second tour are local files, excluded from the game bundle and Git. The [rendering notes](RANGE.md) include representative screenshots, measurements and free asset credits.

The production build and 61 automated tests passed. Chrome covered 20 prototype crossings. The authenticated checks covered a lost connection mid-crossing, rejoining, visitor custody, egg hatching, two raid outcomes and recovery. Both Chrome and desktop WebKit completed the six-gate trail and all eight camp-to-trail round trips in the packaged build, including opening the local chart, rotating and returning. The offline reconnect page also passed. The recording was made at a fixed time step and the gallery uses example saves.

On Android Chrome and iPhone Safari, use different saves on the same trusted HTTPS deployment. Compare the starting landscape, switch between camp and 3D, open the map, rotate and finish the six gates. Pair the phones in camp and alternate 20 crossings. Raise one phone mid-trip, reconnect and check there is one creature. Repeat without motion permission. Check temperature, frame stability and initial download on mobile data. Real handsets, mobile sensors, long-term play and a public deployment are unverified.
One development WebKit run reported a module import error on the title screen. I added request and error diagnostics. Four new browser runs passed the same layout checks, and the original error did not recur. Its cause is still unknown. The packaged game completed all eight WebKit round trips.

## Prompt 9 · The Hollow, island games and discoveries

The camp star opens a solo or three- and four-screen Hollow fight, end-to-end football, races across two to five screens, hide and seek, trick lessons and a shared wild egg rescue. The server keeps the hiding place private until the reveal. The bridge carries timed actions and outcomes. It does not send a stream of positions.

The Field Journal now records four climate pairings, seasonal food and rescue portraits. The almanac and 3D weather follow the same four-week calendar. A digest-backed, one-use visit link places a guest for a day with both accounts updated in one guarded D1 statement. The sender keeps ownership. [The play guide](FESTIVAL.md) explains timing, the return-to-wild choice and how to test. The original rules did not specify a new owner for wild eggs.

TypeScript, 88 automated tests and the production build passed. Browser checks included a five-player race, a lost-egg rescue paused and resumed, a synthetic whistle and a denied microphone, the four island combinations, and two recipients trying to accept one link. One accepted, one was declined and the visitor returned from only one host after a local timestamp adjustment. Browser rooms are a provisional gate. Real Android and iPhone checks and feedback from a week of human play remain open.

On a shared trusted HTTPS server, start with Chrome and Safari on separate phones. After 20 crossings, play football with swapped phones, lift a phone during the rescue, lower it within five seconds and finish warming together. Check both journals. Disconnect and use a faraway link, then try the used link again. Have three and four devices tap The Hollow within two seconds. Line five devices up for racing. Compare clock alignment over mobile data and Wi-Fi and check power, heat and audio behavior.

## Prompt 10 · First steps, sound, sharing and battery use

A short tutorial follows the first hatch and a second one introduces movement in 3D. The title lens eases into play, fast travel fades in and reduced-motion preferences skip both transitions. Weather, footfalls, wind, wildlife and regional chimes play locally after a gesture. Both views offer installation guidance, batteries can be conserved and players can preview, download or share a PNG. The optional album stores a small local JPEG per landmark. The new collision checks keep the companion out of major masonry, piers, mill foundations and Ocean hulls. Accepting a visit during exploration returns the sender to camp.

The production build, TypeScript and 91 tests passed. Chrome completed the new tutorial, all six trail gates, a pending visit acceptance, sound and mute checks. In the simulated 390 × 844 display at 3× density, Chrome drew around 57–59 frames per second at full settings, 30 with battery saver and 12–15 behind menus. Windows WebKit at that density struggled at 6–8 on the short test. Lower density and resolution helped the trail, but the low-cost phone target remains unverified. This test measures rendering work, not battery life. Both browsers passed PNG, simulated share and installation controls. Storing JPEG bytes fixed the WebKit album persistence failure. Windows WebKit lacks Web Audio, so it only verified silent play. All nine landscapes passed the navigation check. Run `npm.cmd run test:polish`, `npm.cmd run test:solo` and `npm.cmd run test:navigation` against the local development server.

On iPhone Safari and Android Chrome, use separate accounts on the same trusted HTTPS server. Keep the recovery codes, install, launch again, check that each player can find the games without coaching, mute, resume and toggle battery saver. Pair the phones and photograph a visitor in both orientations. Inspect the native share sheet and cancel before sending. Check the private recovery code never appears in the photo. Save, replace and remove a local album page. Compare sustained frame rates, heat and sound on speaker and headphones. Real installation, native share targets and physical phone play are outstanding.

## Prompt 11 · Safety, reporting, deletion and capacity

Players can block, unblock and report from the camp. A block sends any visitor between those two accounts home immediately. Account deletion also works before the first hatch. It checks session ownership and player revisions and returns guests before deleting the save in one transaction. The [privacy notice](public/privacy.html) explains game records and locally stored data. [Safety and capacity](SAFETY.md) includes the report queue, hosting references and stress-test assumptions. There is no staffed moderation service.

The model exercised 5,000 simulated players. A local run used 100 simultaneous sockets across 20 rooms and verified 200 arrivals. Sending only changed fields after each player's private initial view reduced traffic in that run from 30.10 MB to 6.34 MB. With a 30% reserve the model estimates 243 daily players for a 20-minute meetup each, falling to 118 with continuous two-player room billing. These figures require validation on the hosted free plan. TypeScript, 100 automated tests, a production build, the nine festival browser checks and both manual and timed guest returns passed.

On the same trusted HTTPS server, use two disposable islands in Android Chrome and iPhone Safari. Record recovery codes privately. Pair, visit, raise the bridge and leave the guest stranded. Report and block from the guest screen. Check for return on the other device, confirm the guest arrived once and try the blocked invitation again. Unblock, visit again and delete the host. Check that the visitor returned, the deleted code fails and the other island's diary still works. Check portrait and landscape. Review reports privately on the test server before deletion. Production traffic, device permissions, independent security review and real phones remain to be checked.

## Prompt 12 · Membership and launch preview

[Open the landing page](http://localhost:5173/about), watch the local 30-second capture and follow the camp link. The film uses the 3D tour, the game canvases of a Sky-to-Snow crossing and an original synthesized score. [Launch notes](LAUNCH.md) include the build commands and documentation for the Stripe sandbox.

Three scarf patterns are drawn in code with woven relief and their own metal pendants. Camp, the Field Journal, visits, races and the 3D companion reflect the choice. The fitting room and free local preview need no service account. Ending membership removes the wardrobe and extra capacity. Existing companions stay on the island, and further eggs wait for an open place.

The server supports a sandbox subscription at an operator-configured monthly test price. Test-only credentials, the configured HTTPS origin, signed notifications, an active subscription and a paid invoice are required for provider grants. The free local preview has no connection to the provider. A public release is pending. No credentials, external account, real sandbox transaction, public deployment or name clearance were available.

TypeScript, 112 automated tests and a production build passed. Chrome and WebKit displayed the landing page, played and sought the video, and exercised the wardrobe, journal, expiry display and return from the 3D world. Local provider fixtures exercised success, rejection, signature and recency checks, expired and mismatched purchases, cancellation, replay and a racing island save. The required real provider checkpoint remains open.

On a private HTTPS test host with Stripe sandbox configuration, use Chrome on Android and Safari on iPhone. Verify a decline first. Then complete a successful test checkout on one account, switch the scarf, bridge, inspect the guest from the second account, rejoin and leave. Check that the second account has the original three places. Cancel the test and reload both screens. Verify the first island keeps its existing companions and cannot hatch above the free limit. Use only provider test data. Full steps and outstanding launch checks are in the launch notes.

## Landscape walks and camera

The title screen, Field guide and gallery now lead to free walks in all eight climates. Each has a separate local album, weather controls, initial viewpoint and destination. The camera supports independent framing and a one-frame increase in pixel budget. The travel print collects the latest kept picture from each climate. See [the camera guide](RANGE.md#take-a-walk-in-any-climate).

The production build and 112 automated tests passed. Chrome toured eight routes, turned each map sideways, changed the light, saved one album picture each and verified eight occupied tiles in the downloaded 1712 × 1236 PNG. Each walk bypassed account requests. Both Chrome and desktop WebKit passed the 390 × 844 camera test, captured an 888 × 1923 PNG and returned to normal rendering. WebKit also downloaded the eight-tile print. One WebKit development-server run logged a module import failure during navigation. The same tour passed on both the packaged game and the instrumented development-server rerun. Those runs gave no further import error or explanation for the original message.

On the same HTTPS test host use the two real phones from the bridge checklist. Make a different print on each, rotate, take a second picture and practise replacing and removing one. Check that only the intended file appears on each share sheet and accounts keep their original island type. Rejoin the bridge and visit both ways. Native sharing, memory pressure and home screen behaviour need real devices.

## Personal best and mixed-browser visit

The six-gate trail saves the best route in the same browser record as the discoveries and best time. The next run uses a separate animated fox with the same leg motion and a lighter coat mesh. It disappears near the live fox and beyond the nearby scenery. The personal best page lets the player see each gate time, switch the comparison off and remove just this record. See [the trail guide](RANGE.md#race-a-previous-run).

Both desktop Chrome and Playwright WebKit completed two consecutive six-gate runs including a reload and confirmed the faster route stayed saved. A further Chrome run verified matching centisecond rounding in the final row and heading. The test also checks the lead or gap and clearing just the record. TypeScript and all 116 automated tests passed.

The packaged camp passed `npm.cmd run test:mixed`. The test hatched two companions, one per engine, joined a portrait screen to a landscape screen by swiping, and completed 20 alternating trips across two browser contexts. The test disconnected each host in turn and rotated both screens twice. It checked the two saved creature IDs and locations after every trip. One further crossing and a bridge break left a single guest. Rejoining returned the guest and a souvenir. These were local simulations.

Repeat with separate real Android Chrome and iPhone Safari islands on the same HTTPS origin. Scan the QR code, swipe on the touching edges and try the same trips. Try a genuine phone call, rotation, a dropped connection and a lift. Compare server state and one souvenir on rejoining. Try the race twice on each phone. Confirm battery saver, the time display, camera and the relative speed of the replay on both.

## Local visual review

The [gallery instructions](README.md#local-visual-review) cover the comparison slider, eight playable landscape links and the two films. The gallery uses the previous opening screen and day and twilight galleries from the local history. The large videos and gallery captures stay outside the game bundle.

The desktop Chrome and WebKit check in `tests/showcase.mjs` loaded 32 combinations, checked eight start addresses, dragged the divider and moved it with the keyboard at four viewport sizes. Both played and sought through both videos. Delaying the media request until Play and providing an H.264 copy addressed the on-disk WebKit loading and seek failures. The local review page is for this computer. Use the hosted game and its About page for phone testing.

## Touch layout sweep

Chrome and desktop WebKit passed `node tests/trail-controls.mjs` at 320 × 568, 390 × 844, 568 × 320, 740 × 360, 844 × 390, 768 × 1024 and 1280 × 720. The check uses Swamp for its long opening label. On Android Chrome and iPhone Safari repeat in both orientations on the same HTTPS game host. Check camera, movement, the race panel, browser bars and display cutouts before pairing the phones.
