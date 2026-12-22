# Crosslings: game rules and build guide

Draft 1 · 22 December 2026 · “Crosslings” is a working name

## How to use this

1. Make a project folder for the game.
2. Download this document as Markdown and save it in that folder as GAME_DESIGN.md .
3. Copy the “Project rules” block into a file named AGENTS.md in the same folder. Codex reads that file for its standing instructions.
4. Paste the build prompts one at a time. Test on real phones before the next one.
5. Save a copy of your work (a git commit) after every prompt.
To save your Astra quota, use ultra effort for Prompts 1, 2, 5 and 6, and lower effort for small fixes.

## The game in one minute

You raise a creature on your own little island. Alone, you feed it, play, explore and build. When friends lay their phones side by side, the islands join. Creatures walk across, make friends, steal things, have eggs and fight giants together. Lift a phone and the bridge breaks, leaving anyone on the wrong side stranded.

## Game rules

### 1. Starting

- No email or password. You choose a nickname and get a recovery code.
- Pick one of three eggs and warm it with your finger. It hatches in about 30 seconds.
- Your island gets a random type: Jungle, Snow, Desert, Ocean, Volcano, Mushroom, Sky or Swamp. Each type gives a native trait that others can only get through eggs with you or your creature’s family.

### 2. Your creature

- It has four needs: Food, Energy, Fun and Friendship. They drop slowly, over about a day.
- It never dies. If ignored, it sulks and hides until you win it back with food and patience.
- It has a personality: brave, curious, greedy, kind, mischievous or lazy. Experiences change it over time.
- It is a baby on day 1, young on days 2 and 3, and an adult from day 4. Babies can visit, young creatures can also raid, and only adults can have eggs.
- You can keep 3 creatures (6 with membership). Others retire to the wild and stay in your family tree.

### 3. Your island

- Collect berries, wood, stone and shells. Shells are earned only by playing, never bought.
- Build a nest, pond, garden, fence, trap, watchtower and toys.
- Food and treasures are stored beside the nest.
- Day and night follow your phone’s clock, and the weather changes daily.

### 4. Bridges

- Up to 5 phones. Scan a QR code, then swipe from one screen onto the other to join those edges.
- A bridge holds while both phones lie flat and still.
- If a phone moves, the bridge shakes for 5 seconds and creatures can run home. Set the phone down again to save it.
- After 5 seconds the bridge breaks.
- A phone call or app switch gets 20 seconds of grace.
- A “Raise bridge” button does the same job when motion sensing is off.

### 5. Stranding

- A creature on the wrong side stays there as a guest.
- The host can feed it, dress it in ready-made outfits and take a snapshot. The host cannot hurt, rename, breed or keep it.
- It returns when the phones bridge again (with a souvenir), or by itself after 24 hours.
- Its owner gets a postcard in the game every few hours and can still look after the island.

### 6. Visiting and friendship

- Creatures can greet, play ball, share food and trade gifts. Trades need both players to confirm.
- Friendship between two creatures goes from 0 to 5 hearts, with at most 2 new hearts a day.

### 7. Raids

- Only when both players switch raids on, and only while bridged.
- A thief can take one thing: food, up to 10 shells, or one decoration. Creatures, eggs and paid items are always safe.
- At most 3 raids a day between the same two players.
- The thief must carry the loot home, which slows it down.
- While the bridge is up, defend by tapping to drop coconuts (5 second wait between drops), blowing into the mic to make wind, sending your creature to tackle, or using traps and fences.
- The big gamble: lift your phone. If the thief does not escape in 5 seconds, it is trapped, and you can tilt or shake your island until it drops the loot. But any of your own creatures visiting others are now stranded too.

### 8. Eggs and family

- Both creatures must be adults with 3 or more hearts, bridged, and both players must tap yes.
- Two eggs appear, one for each player, each with a different mix of genes.
- Eggs hatch after 8 hours. A creature can have one egg a day. With no free slot, the egg waits.
- Each trait comes from one parent or the other. Hidden traits can return in grandchildren. There is a 3% chance of a surprise new colour or shape.
- The family tree shows nicknames, island types and generations, never real places.

### 9. How creatures change

| If you often | Your creature slowly grows |
| --- | --- |
| raid or defend | horns |
| visit many islands | wings |
| feed it a lot | a round belly |
| share and help | a soft glow |
| let it nap | moss on its back |

### 10. Memory, diary and dreams

- It remembers who fed, played with or robbed it.
- A grudge fades after 7 days, or at once when the thief’s creature shares food.
- The diary uses ready-made sentences, such as “Pip took my mango. I will remember this.”
- At night it dreams little replays of the day.

### 11. The giant: The Hollow

- Appears each weekend. Its body stretches across 3 or 4 phones.
- Each phone shows one weak spot, and players must hit them within 2 seconds of each other.
- Solo players fight a small version.
- Winning earns a relic for your island. Losing costs nothing.

### 12. Goals

There is no ending. Fill your Field Journal with traits, forms and secrets, grow the longest family line and build the best island.

## Extra features

- Island secrets: Volcano + Snow makes a hot spring. Ocean + Desert makes an oasis. Mushroom + Sky releases floating spores. Jungle + Swamp wakes a giant frog. Players hunt for friends with other island types.
- Teach tricks: draw a circle and reward your creature until it learns to spin. Whistle until it learns to come.
- Table football: two phones end to end, one goal on each, your creatures as players.
- Races and hide and seek: line phones up as a track, or hide across several islands.
- Lost egg: a wild egg washes onto a bridge, and two players must warm it together.
- Seasons: every four weeks brings new weather, food and journal pages.
- Faraway visit: send a creature to a distant friend by link for a day. No raids or eggs.
Release order. Version 1 is rules 1 to 6 and 8. Version 2 adds raids, changes and memory. Version 3 adds the giant, mini games, secrets, seasons and membership.

## Look and feel

- A top-down, slightly tilted view, like looking into a tiny model world.
- Soft light, shadows and day and night colours.
- Creatures move with weight: proper footsteps, squash and stretch, no sliding.
- They blink, breathe, watch your finger, shiver in snow and leave footprints.
- Each has its own voice, generated by code from its genes.
- It should stay smooth on a low-cost Android phone, at 30 frames a second or more.

## Safety and fairness

- No typed chat, photo uploads, location or contacts.
- Filtered nicknames, plus block and report buttons.
- Microphone sound is processed on the phone and never saved or sent.
- No blood and no death.
- If children may play, get advice on children’s privacy law before launch.
- Membership sells looks and extra slots, never rare traits or raid power.

## Project rules (save as AGENTS.md)

```md
# Crosslings project rules
- Read GAME_DESIGN.md before any work. If rules are unclear or conflict, ask me.
- Use only free tools and free tiers. No paid APIs. No AI calls while the game runs.
- Web app (PWA): TypeScript, Vite, PixiJS. Cloudflare Workers, Durable Objects (SQLite), D1.
- Must work in Chrome on Android and Safari on iPhone, over HTTPS.
- Check current Cloudflare free limits in the official docs before designing the server.
- Send short events over the network, never every frame of movement.
- The server decides genes, eggs, trades, raids and payments. Do not trust the phone.
- A creature must never be duplicated or lost, even if a phone disconnects mid-crossing.
- Keep all game numbers in one config file.
- Ask for motion or mic permission only when needed, and give a tap fallback.
- Never put secret keys in the browser or in the repository.
- Write tests for genetics, raids, stranding and saving.
- After each task: run tests, list changes, explain how to test on two real phones, then stop.
- If you could not test something, say so.
```

## Build prompts

### Prompt 0: the plan

Read GAME_DESIGN.md and AGENTS.md. Do not write game code yet. List unclear or conflicting rules, the biggest technical risks, what web browsers cannot do on iPhone or Android, the folder structure and the data model. Then give a step-by-step plan for Version 1.

Move on when: you understand the plan and have answered its questions.

### Prompt 1: the bridge

Build only a bridge prototype. Two phones join by QR code. A swipe across both screens sets which edges touch, at any rotation. A simple ball with legs walks smoothly from one screen to the other. Sync clocks so the handoff has no visible jump. Keep screens awake where supported. Detect a moved phone with motion sensors, with a 5 second warning, plus a Raise bridge button.

Move on when: it works 20 times in a row between two real phones. If it does not, fix this before anything else.

### Prompt 2: a living creature

Replace the ball with a procedural creature built from genes: body, legs, eyes, ears, tail, colours, pattern, voice and personality. Animate walking with inverse kinematics, squash and stretch, blinking, breathing and looking at the finger. Make a test screen showing 50 random creatures.

Move on when: friends can tell the creatures apart and want one.

### Prompt 3: island and daily life

Add the hatching scene, the island, the four needs, food collecting, building, sleeping, day and night and daily weather, following GAME_DESIGN.md.

Move on when: playing alone for five minutes is fun.

### Prompt 4: saving

Add accounts with recovery codes and server saving. Protect every action against cheating and double requests. Show a clear message when offline or when free limits are reached.

Move on when: you can clear the browser and recover your creature.

### Prompt 5: meetups and stranding

Support up to 5 bridged phones in any arrangement. Add visiting, friendship hearts, gifts, stranding, ready-made outfits, postcards and the 24 hour return.

Move on when: unplugging the internet mid-crossing never loses or copies a creature.

### Prompt 6: eggs and family

Add eggs, genetics with hidden traits and mutations, the eight island types, the family tree and the Field Journal. Test thousands of simulated generations for bugs and unfair rarity.

Move on when: ten friends have played Version 1 for a week. Fix what bored or confused them.

### Prompt 7: raids

Add raids exactly as written, including opt-in, limits, coconuts, wind, traps, tackling, lifting the phone, tilting and shaking.

Move on when: both the thief and the defender have a fair chance.

### Prompt 8: memory and change

Add memories, grudges, the diary, dreams, personality changes and body changes. Use templates, with no AI calls.

Move on when: two creatures of the same age clearly feel different.

### Prompt 9: the giant, games and secrets

Add The Hollow, table football, racing, hide and seek, island secrets, trick teaching, lost eggs, faraway visits and seasons. Build and test one feature at a time.

Move on when: each one works on real phones.

### Prompt 10: polish

Add a tutorial with very little text, sound, smooth transitions, home screen installation and snapshot sharing. Improve speed and battery use on low-cost phones.

Move on when: a new player understands it without your help.

### Prompt 11: safety and stress test

Review privacy and security, try to cheat the server, and simulate many players. Estimate how many daily players the free tiers can support. Add block, report, delete account and a privacy page.

Move on when: serious problems are fixed and you know the player limit.

### Prompt 12: membership and launch

Add cosmetic membership. Check the payment provider’s current documentation and verify payments on the server. Add a support button and a simple landing page.

Move on when: a real test payment unlocks the right items and cancelling removes them correctly.

## Test checklist

- An Android phone with an iPhone, and two different screen sizes.
- Phones rotated in every direction.
- A phone call, screen lock or closed browser during a crossing.
- Weak or lost internet.
- Motion and mic permission refused.
- Five phones at once.

## Launch and money

- Watch two things in testing: do people come back the next day, and do they invite someone?
- Your first video is simple: film a creature walking from one phone to another, then someone yanking their phone away.
- Cloudflare’s free plan has daily limits, and requests fail once you pass them until the daily reset. Check the current numbers at https://developers.cloudflare.com/durable-objects/platform/pricing/
- Search app stores, websites and trademarks before settling on the name.
- Nobody can promise a game will go viral. Keep Version 1 small enough to learn from real players.
