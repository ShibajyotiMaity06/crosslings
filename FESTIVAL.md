# Games, discoveries and visits

On this computer, open [island camp](http://localhost:5173/?view=camp). Hatch a companion. Tap the **sparkling star** under the Field Journal. The [two-window demo](README.md#see-a-crossing-with-one-computer) supplies two temporary accounts if you want to play both sides.

![Companion training, hide and seek and the wild egg rescue](docs/preview/festival.jpg)

## Across the table

Join the physical edges before inviting. The inviter picks a connected line of screens. Friends can accept or decline. Finish visits, trades and raids before a game. One table plays one game at a time. The games animate the players without transferring anyone's creature.

| Activity | Screens | How to play |
| --- | --- | --- |
| The Hollow | Solo or 3–4 | Tap the stone when it glows gold. On a bridge, everyone has to hit within two seconds of the first hit. Match three pulses. A weekend victory adds a moonstone relic to each island. Try a free practice on weekdays. |
| Table football | 2 | Place the phones end to end. The host serves by choosing a lane. Block and return the shot by tapping the incoming lane as it lights gold. The first to three goals wins. |
| Windrush sprint | 2–5 | Make a track across the table. Watch the course strip to follow your lane when your companion is on another screen. Tap **Stride** on the gold beat. A well-timed step gives a larger burst. |
| Hide and seek | 2–5 | The host chooses a numbered island and a shelter. The other players share a limited number of searches. Cold means more than one island away. Warm means a neighbor. Hot means you found the right island. |
| Lost egg | 2 | A new bridge brings one wild egg. Tap on both screens to keep it warm. The shared meter fills only while both hands are active. Warm it together for five seconds and check **Field Journal → Discoveries** for a portrait. |

![Four connected browser screens with one weak point each](docs/preview/hollow.jpg)

![Five connected lanes across the Windrush sprint course](docs/preview/track.jpg)

If you close an invitation, tap the star to find it again. Leaving a game ends the round. Losing a round costs no inventory. When a connection drops, the normal bridge grace period still applies. The game clock keeps running.

### Island secrets

An edge connecting the two listed climates creates a discovery. Anyone connected to it can record it in **Field Journal → Discoveries**. A disconnected phone in the same room cannot see the event. A new spectator can join later, while the edge still exists.

| Shores | Discovery |
| --- | --- |
| Volcano and Snow | Hot spring |
| Ocean and Desert | Oasis |
| Mushroom and Sky | Floating spores |
| Jungle and Swamp | Giant frog |

## At home

**Teach tricks** is also available by tapping your companion's portrait. For **Spin**, draw a closed loop and reward it with a berry three times. Pick more berries at the bush. For **Come**, whistle a steady note or use **Call** three times. Only the **Use microphone** button requests permission. The sound is processed locally. The server receives the training action. Learned tricks stay with the individual creature.

**Island almanac** opens from the weather icon or **Field Journal → Discoveries → Seasonal pages**. Each season lasts 28 days. Pick one serving of seasonal fruit per UTC day. Feed it before the next season starts. Your page keeps the harvest and feeding counts when the season returns. Frostwake has frost pears and diamond dust. First bloom brings cherries and petal showers. High sun brings sunfruit and golden haze. Emberleaf brings squash and copper gusts.

## Faraway visit

1. Leave any current meetup and wake your companion. Choose **Bridge → Faraway visit → Make visit link**.
2. Copy the link and share it privately with one trusted friend using the same game server. The first person to accept can host for one day. The link expires in a day. A replacement link, cancellation, companion switch or new bridge invalidates it.
3. Your friend opens the link and chooses whether to host. Opening it alone leaves your companion at home. The host can feed, dress and photograph the guest. A faraway guest cannot raid or breed.
4. Check your postcards. Your companion returns automatically after 24 hours even if neither player stays online. Your next connection updates the island.

A visit link gives the holder permission to host once. **Never share your recovery code.** Localhost links only work in separate profiles on this computer.

## What the guide leaves open

The weekday encounter is a rehearsal. Rewards are available Saturday and Sunday UTC. The three-pulse fight, three-goal matches, rhythm timing, search counts and training repetitions are tunable choices in [shared/config.ts](shared/config.ts). One new bridge washes up one lost egg. The hatchling returns to the wild and both players get an illustrated record. Neither spends a nursery slot. The season calendar starts on 23 December 2026 UTC. Daylight still follows the device clock.

## Browser and phone checks

With a local server running, `npm.cmd run test:festival` exercises all nine features. It uses separate browser contexts and fresh accounts. For a packaged preview set `$env:BASE_URL='http://localhost:4173'` first. Set `$env:COUNT='5'` for a five-screen race and `$env:SEATS='4'` for a four-screen giant. A controlled local fixture sets island types for the four secret checks and advances the timestamp of one test visit. There is no public time or inventory adjustment endpoint.

For phones, follow [the HTTPS and pairing steps](README.md#two-real-phones). Try football in both orientations. Rotate mid-race and check that the opposite edge still leads to the next phone. Tap the wild egg together, pause one hand and switch apps. Confirm both journals show the same hatchling after completing the round. Send a faraway link after leaving the bridge, then try a second acceptance and verify only the first host has the guest. Try the microphone permission both ways. Add a third and fourth phone for The Hollow and a fifth for racing. Browser simulations cannot confirm hand alignment, sensor thresholds, real audio, sustained battery use or whether human players find the timing fair.
