# Wildstep

Wildstep is the main game. Its design comes from the Wildstep brief and the decision to retire the previous island game. The world is a continuous natural landscape. Keep modern buildings out of it. Use free resources, run the game without AI calls, and keep the renderer usable on phone-sized screens.

## Choosing a trail

Start in Sakura Grove, Aurora Tundra, Sahara Oasis, Coral Beach or Alpine Meadow. The remaining regions are Misty Bamboo Valley, Redwood Canopy and Lavender Hills. Drag the live scene to turn the camera. Choose a wolf, capybara or red panda, a public trail name and a human avatar. The avatar fights in place of the animal.

## Walking

An accepted metre of walking advances about 1.8 world metres. Under 1.5 km/h counts as idle, 1.5 through 7 as walking, and speeds above 7 as running. GPS is optional. Motion assistance estimates strides from acceleration on supported phones. Indoor players use the joystick or keyboard. Use the local clock for daylight, the moon, stars and ambience after leaving the preview.

Generate terrain as the player travels. Keep a stable noise seed within a walk, stream the surrounding tiles and release old geometry. Keep near props visible when the player passes them. Use accurate bounds, a 0.1 camera near plane and partial fading on obstructions.

## Rest and risk

Health ranges from zero to 100. Walking costs one point per minute. Running costs two. Low health slows the animal. Sleeping restores two points per actual hour, including time away. Offer rest during idle time, let the player decline, and ask to explore again on movement. After confirmation the fire goes out, the tent folds up and the satchel moves into place over one minute.

A hunter may challenge a solo explorer who is standing still or sleeping. Require an explicit summons to start the fight. Strikes have startup and recovery times. Blocks and rolls build charge for counters. Damage carries back to the trail. Each victory grants a 24-hour reprieve and multiplies the next hunter's health by 1.2. Friendly matches use separate health and award a heart badge.

## Other explorers

Nearby participation is optional and separate from GPS. Only join after the player chooses to share. Show names and activity over other companions. A tap waves hello. Direct chat works by name in the current world. A player may block another for that session.

Duo has two places, shared rest, lanterns, cuddles, matching scarves, a journal and photos. Expedition groups start races with three or more members. They share tents, stories and photos. Both modes support friendly one-on-one spars and prevent hunter encounters. Room codes are private invitations. Send short state changes, never a stream of camera frames.

## Trail memories

Keep recent prints, record timed loops and replay a route as a blue ghost. Distance, night travel, nature time and exploration unlock wings, glow, flowers, scarves and a rare coat. Keep location and usage permissions optional. Snapshot mode pauses walking and hides the HUD from saved pictures. Only share a picture when the player chooses to share it.

The numerical rules are in `shared/config.ts`. The run instructions, implementation boundaries and device checks are in [README.md](README.md).
