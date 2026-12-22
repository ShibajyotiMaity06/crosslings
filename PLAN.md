# Crosslings · Version 1

The December 22 guide in [GAME_DESIGN.md](GAME_DESIGN.md) defines the game. This plan records engineering choices. The first session has a 105 minute limit. The owner has approved two browser sessions as a provisional bridge checkpoint. Physical devices, friends' impressions and the week of play remain separate release checks.

## Ambiguities and decisions for testing

- A browser cannot read a swipe on another device. Match an outgoing stroke on the first phone with an incoming stroke on the second. Use the selected edges as local coordinates, even for two top edges. Allow taps when system gestures steal edge swipes. Real bezels, physical screen sizes and rotation changes require calibration by eye.
- A call and an app switch look alike. Give a hidden page 20 seconds. A deliberate lift gets five seconds. An abrupt disconnect may not produce a visibility event, so reconcile on reconnect. Decide where a creature lives by its position at the moment of separation. Keep the original owner.
- Use elapsed 24-hour age intervals and UTC for shared daily caps. Use local light for time of day. Resource prices, regrowth, need rates and weather probabilities are tuning choices. Keep them together.
- Treat the first warm egg separately from the eight-hour family timer. Limit paired breeding to one event per adult per day. Wait for free space before hatching a family egg. Never silently evict a creature.
- Start with three places. Membership, raids and later releases are outside the first playtest. Shells are play rewards. No purchases, personal data collection, runtime AI or external art services.

## Platform risks

- [Motion permission](https://developer.mozilla.org/en-US/docs/Web/API/DeviceMotionEvent/requestPermission_static) may require a tap in a secure context. Some devices lack sensors. Offer a manual lift. Keep raw samples on the phone.
- [Screen wake locks](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API) can be refused or released. [Background tabs](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) may suspend frames or timers entirely. Reacquire on foreground and use server time to settle any pending transfers.
- A QR link works with the system camera. Private network HTTP lacks secure context features. Test on a trusted HTTPS origin. QR discovery alone cannot prove physical proximity.
- Use a single writer for each crossing and a single creature ID. Timestamp plans, estimate server clock offset with low latency samples, advance along paths locally and reconcile on reconnect. Do not send animation frames. Prevent duplicate actions with IDs or revisions. Test dropouts on both sides of the seam.
- Target 30 fps on budget Android with cached static scenery, bounded texture resolution, batched sprites, procedural movement and limited particles. Measure on hardware before release.

## Free hosting budget

Checked 22 December 2026. [Workers Free](https://developers.cloudflare.com/workers/platform/limits/) lists 100,000 requests per day, 10 ms CPU per HTTP request and 128 MB memory. Serve built files via [static assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) without invoking a Worker for each. [SQLite Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) allow 100,000 request units and 13,000 GB-s per day. A connection counts once, then 20 incoming WebSocket messages count as one compute request. Use hibernating sockets. Both SQLite objects and [D1](https://developers.cloudflare.com/d1/platform/pricing/) list 5 million reads and 100,000 written rows per day and 5 GB total each. Avoid per-frame writes and polling. Handle exhaustion visibly and retry after midnight UTC. Recheck before launch.

## Folders and state

| Location | Responsibility |
| --- | --- |
| src | Vite client, PixiJS, touch input, menus, sound and local animation |
| shared | Rules, configuration, messages, lightweight state transitions and validation |
| worker | Cloudflare routing, SQLite Durable Object coordination and persistent accounts |
| public | Local textures, install assets and fonts as needed |
| tests | Rules and multi-browser checks |
| tools | Reproducible local art and developer utilities |

Account → opaque ID, filtered nickname, recovery verifier, session verifier and revision. Island → owner, biome, stock, structures, last harvest. Creature → stable ID, owner, current island, genes with recessives, parents, age, needs and timestamps. Room → code, participants, edges, movement deadlines and a timestamped journey per traveller. Pair → sorted creature IDs, hearts, day counter, offers and confirmations. Guest → host, departure, return time and postcard milestones. Egg → parents, inherited genome and ready time. Retired creatures remain in the tree. Store no raw recovery codes on the server. D1 supports durable saves and atomic updates. A SQLite Durable Object orders live events.

## Checkpoints in guide order

1. Start with two browsers, one walking sphere and a QR invite. Exercise 20 consecutive trips, rotations, timing, shake, restore and break. Repeat on two phones later.
2. Replace the sphere with a procedural companion, articulated feet, responsive gaze and genetic calls. Inspect 50 variations and ask friends to identify favourites.
3. Add egg selection and warmth, the tilted island, needs, foraging, building, sleep and weather. Play the opening five minutes and inspect small-screen readability.
4. Add server authority, recovery, save conflicts, explicit offline and quota states. Erase browser data and recover the same creature.
5. Expand the bridge to five, social play, exchange and guest care. Cut the connection during a crossing and verify custody and eventual return.
6. Add inheritance, biomes, generations and journal. Simulate thousands of births. Hold Version 2 until ten friends have played Version 1 for a week.

Commit each checkpoint, record results and carry forward unverified device checks. The two-phone procedure starts with different-size Android Chrome and iPhone Safari devices on the same HTTPS build. Scan the first screen's code from the second, lay both flat, swipe across the seam, walk across and back, swap orientations and repeat. Test lifting, denied permissions, a phone call, screen lock and loss of internet.
