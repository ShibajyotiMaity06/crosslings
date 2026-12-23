# Safety and playtest capacity

The [privacy notice](public/privacy.html) is available before signup and from Settings. This is a local playtest build. The person running the server can review reports. There is no live moderation service. Before opening the game to children, obtain the privacy advice called for in the design guide and establish a staffed reporting process with a contact address.

## Players and visits

- Open a visitor’s details or **Settings → People & privacy**. The private list keeps the last 24 players you met plus blocked islands. Nicknames are screened for format, prohibited words and some mixed-script substitutions. This filter can miss harmful names and reject legitimate ones. It cannot establish a person’s identity or age.
- A report has a preset reason, two account IDs and a timestamp. Only players you met can be reported. The server allows one report per subject per UTC day and eight in total per reporter per UTC day. Read the private D1 table `safety_report` through the operator console. The first report creates it. Later submissions clear entries older than 30 days. Account deletion clears related reports via [D1 foreign keys](https://developers.cloudflare.com/d1/sql-api/foreign-keys/). A report itself never changes a balance or bans anyone.
- Blocking removes the blocker from a shared room and looks like a normal departure to the others. It prevents a shared meetup and both directions of a faraway visit, including a link issued earlier. A safety exception sends a guest between those two accounts home immediately. Normal stranding still applies between other players. Unblocking permits future meetings.
- On the egg screen choose **Account**. After hatching choose **Settings → People & privacy**. Leave any active bridge first. Deletion requires a second confirmation. The server checks the current session, island ID and revision. It uses a [transactional D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/) to return guests, clear host references and delete the save. The client attempts to clear the album, local trail records and unfinished warming on this browser. Other players’ history can retain the old nickname and game references. Separately saved photos and other devices need their own cleanup.

## Data flow

HTTP actions require the game origin, a bounded JSON body, an operation ID and a valid session after signup or recovery. A recovery code replaces the previous session. Cookie and code verifiers stay on the server. The room checks each session against the current account, including after recovery. Storage writes compare the revisions and session hashes of all participants consulted. The room journals a receipt before the cross-account update. Lost responses and mid-visit reconnects can be resolved using persisted ownership.

The [static header rules](https://developers.cloudflare.com/workers/static-assets/headers/) are in `public/_headers`. They restrict [embedding](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors), [referrers](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy) and [device permissions](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy). The Worker separately sets response headers for JSON. Validate headers again on the actual HTTPS host.

The server builds a separate view for each connection, removing private hiding places before comparing messages. A fresh socket starts with a full snapshot. Later updates send changed fields and explicit removals. Timed games have smaller dedicated messages. Reconnecting or waking a room without its previous snapshot starts with a fresh one. An unexpected sequence or revision requests a resync. A browser never sends a stream of movement. The bridge lab is a separate prototype with no access to player saves.

## Local stress results

The offline replay simulated 1,000 five-person groups with overlapping routes, trades, interruptions, blocks and early recovery. All 5,000 creature IDs stayed distinct. All 4,502 guests returned after the simulated day. The typical save was about 2 KB and the 95th percentile was 2.7 KB in these **new** islands. Mature families, diary history and block lists can grow much larger.

Two runs on this PC connected 100 local WebSocket clients to the local Worker in 20 five-player groups. Each run took about 106 seconds including warming eggs. Each completed 860 actions, 200 arrivals and 5,400 server messages. The average input event was 96 bytes. Both verified account ownership and conserved stocks, then removed the temporary islands.

| Measure | Full snapshots | Changed fields |
| --- | ---: | ---: |
| Combined outgoing payload | 30,097,290 bytes | 6,340,331 bytes |
| Median acknowledgement | 22.6 ms | 19.3 ms |
| 95th percentile acknowledgement | 61.1 ms | 54.2 ms |

The measured payload reduction was 79%. Latencies vary with local scheduling. These are loopback measurements without cellular transport, Cloudflare deployment latency or physical devices.

Run on a dedicated local test database with the development server up. Load tests accept only localhost ports 5173 and 4173. The normal load command runs eight rooms and two rounds. To repeat the larger run in PowerShell use

```powershell
npm.cmd run test:safety
$env:POLL='1'
node --import tsx tests/presence.mjs
Remove-Item Env:POLL
$env:ROOMS='20'
$env:ROUNDS='5'
npm.cmd run test:load
Remove-Item Env:ROOMS, Env:ROUNDS
npm.cmd run capacity
```

## Free-tier planning estimate

Cloudflare documentation checked 23 December 2026.

- [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) lists 100,000 requests per day and 10 ms CPU time per invocation on Free. Static asset traffic is free. The initial socket upgrade counts as a request.
- [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) lists 100,000 daily requests, 13,000 GB-s per day and 128 MB allocated to each active object. Incoming socket messages count at 20 to 1 for billing, plus upgrades and alarms. SQLite storage has a separate 5 million row reads and 100,000 writes per day and 5 GB total. Hidden key-value rows, deletes and setting an alarm consume writes. Idle rooms must be hibernation eligible for duration savings.
- [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) lists 5 million row reads and 100,000 writes per day, including index writes. [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) include 500 MB per free database, ten databases and 5 GB total. The current single binding reaches its own database limit first.

The [capacity script](tools/capacity.mjs) estimates the daily active population if **all** players use the selected pattern. Assumed HTTP totals include state refreshes and care actions. The middle case uses two upgrades, 35 action messages and ten alarm invocations per player. The long case uses four upgrades, 110 actions and 30 alarms. The model allocates five sync pings per connection and minute, one active second per message, upgrade and alarm, five possible D1 changes per room action and four object writes per change. It reserves eight additional D1 writes per player for account and index activity. The final column instead assumes two players per room and continuous billing during each meetup.

| Pattern per day | HTTP calls | Solo writes | First projected ceiling | Players with 30% reserve | Continuous with reserve |
| --- | ---: | ---: | --- | ---: | ---: |
| Solo | 55 | 43 | Worker requests at 1,818 | 1,272 | 1,272 |
| 20-minute meetup | 70 | 45 | D1 writes at 347 | 243 | 118 |
| 60-minute meetup | 145 | 80 | D1 writes at 123 | 86 | 39 |

Start with a small invitation-only trial. The model is an estimate. Storage growth, reconnect storms, unusually long games, other apps on the same account, moderation, CPU time and hosted row counts can all reduce capacity. Compare actual counters with the model before opening more invitations. Daily allowances reset at midnight UTC. Keep recovery codes and retry failed saves after the reset. A public security audit, verified production limits and a live reporting workflow remain outstanding.
