# The northern range

Open [Crosslings on this PC](http://localhost:5173/) and choose **Explore now**. On a phone, move with the left thumb, drag the scenery to look around and tap the right button to jump. On a keyboard use WASD, Shift to sprint, Space to jump and M for the map. Drag with the mouse to look around and scroll to change camera distance.

![Pinewatch and its lake](docs/preview/range.png)

The 2,048 m by 2,048 m range has one trail network with 12 named destinations. The starting view is a highland forest. An island save gives the range that island's vegetation, ground materials, water, weather and sky. The geography and route through the six gates stay the same. In [camp](http://localhost:5173/?view=camp), open **Settings → Explore in 3D**. From the range, use the book button to return to camp.

![Nine views from the game renderer](docs/preview/regions.jpg)

The rows show the free-roam highlands, Jungle and Snow, followed by Desert, Ocean and Volcano, then Mushroom, Sky and Swamp. The gallery uses the developer camera to show the environments without touch controls. See the [island gallery](ISLANDS.md) for the fixed-angle camp, family and bridge artwork.

## Take a walk in any climate

Choose **Landscapes** on the title screen or **Choose a landscape** in the Field guide. Each entry opens a playable walk with the trail fox. The link works even with no island. These walks do not request account data, send game actions or change which native traits an island can pass on. Use the palm tree to change landscapes, the weather button to change light or precipitation and the book button to return to the opening view.

| Landscape | Start |
| --- | --- |
| [Sky](http://localhost:5173/?trail=sky) | Hanging gardens, looking through the blossoms toward the keep |
| [Mushroom](http://localhost:5173/?trail=mushroom) | Luminous lagoon, with a close view of the gills and waterfalls |
| [Ocean](http://localhost:5173/?trail=ocean) | Anchorage, swimming beside the sails |
| [Volcano](http://localhost:5173/?trail=volcano) | Cinder ridge, beside the bronze stag |
| [Jungle](http://localhost:5173/?trail=jungle) | Whitewater, in the spray from the falls |
| [Snow](http://localhost:5173/?trail=snow) | Glacier pass, looking toward the aurora |
| [Desert](http://localhost:5173/?trail=desert) | Sandstone arch, above the valley |
| [Swamp](http://localhost:5173/?trail=swamp) | Mangrove shallows, among lily pads and roots |

### Camera and album

Tap the camera or press C while standing or swimming. Drag to turn. Try a short focal length for architecture or a longer one for a portrait. Use **Distance**, **Lens**, **Height** and **Frame** with the slider or the step buttons. The grid helps line up the horizon. The footprints button hides the fox. **Hide** clears the controls until you tap the settings icon. Reset restores the initial camera. Leaving photo mode also restores play.

Use the shutter, P or Space. Save downloads a PNG. Turn off **Postcard** for a clean image. The game renders the requested frame once at a higher pixel budget, then restores the normal buffer. The limit depends on screen shape, battery settings and device class. UI, grid and account information stay outside the image.

Tap **Keep** to store a smaller JPEG in this browser. The main trail and island albums each have twelve landmark pages. Landscape walks also have an **Off the path** page for a view taken outside the landmark circles. Replacing a photo takes two taps. The landscape chooser uses the most recent picture from each walk as its cover. **My travel print** assembles those pictures into a single sheet, with a compass in each space left to fill.

![An eight-landscape collection captured in play](docs/preview/print.jpg)

Use `npm.cmd run test:landscapes` with the local server running to check controls, camera resolution, downloaded image content, reloads, separate albums, all eight maps, time of day and the absence of account requests. Run `node tests/trail-controls.mjs` for the seven touch layouts. It checks the centre of each visible movement and camera control against the browser hit test, opens the run panel, checks horizontal overflow and records screenshots. Set `$env:ENGINE='webkit'` to repeat with desktop WebKit.

## Race a previous run

From free roam, a landscape or your island's 3D view, choose **Trail run**. Start at Pinewatch and follow the compass through the six gold gates. Reach the last gate at Stag Point in 85 seconds. Tap the race timer to stop. The clock keeps running while you look at the map or switch apps.

On your next run, a translucent blue fox follows the fastest route you recorded in this browser. It fades close to your companion and when far away. The label beneath the compass compares your time at each gate. Open **Field guide → Personal best** to compare individual sections, turn the replay off, or clear this trail's time and path. Other trail records, photos and map progress remain intact. Older times without a path get a replay the next time you set a record.

![The six-gate results, the path toward the arch, and the replay fox before Stag Point](docs/preview/pace.jpg)

Use `npm.cmd run test:pace` for two runs through the browser controls. It checks all six gates, the lead or gap, storage, replay and removal. The route uses points in the game world and no device location access.

## Where to look

| Location | Details |
| --- | --- |
| Pinewatch and Wayfarer’s Arch | Pine needles, flower spikes, stone voussoirs, a view across the lake and lantern glass at night |
| Stag Point and the Drowned Keep | A patinated bronze stag, three towers, the vaulted gate, iron hinges and embroidered banners |
| Whitewater and Frostspire | Two cascades, spray, blue ice and a summit compass |
| Mistvale and the Red Cliffs | Low drifting clouds, hanging bells, wind-blown pennants and exposed strata |
| Driftwood Bay and Ashen Circle | A hand-built fishing shelter, chimney smoke and an armillary sphere |
| Eastwatch and Wolf’s Rest | A bronze bell with a damaged roof, a fallen tree and tracks across the snow |

![Light, mist and the night sky](docs/preview/twilight.jpg)

## Around the lake

The aqueduct spans the northern slope. Follow the lakeshore to see the stone arches, two spillways, banners, workshops, drying racks and windmill. The highland road passes through different scenery depending on the island save.

| Island | What to look for |
| --- | --- |
| Jungle | Tangled roots, lilies and limestone towers |
| Snow | Fractured blue ice, snow tracks and a moving aurora |
| Desert | A sandstone window above the pass, eroded mesas and wind ripples |
| Ocean | Moored sailing ships and reflected light on the shoals |
| Volcano | Ash columns, embers and molten seams in the cooling rock |
| Mushroom | Clusters of luminous caps reflected across the lake |
| Sky | Gardens, masonry and waterfalls suspended above the valley |
| Swamp | Mangrove roots, trailing greenery, lily pads and fireflies |

The regional charts use one set of surveyed heights and paths. The vegetation and ink colours vary by region. Point the camera up from the trailhead to see the night sky. Check the [local review guide](README.md#local-visual-review) for a tour and day and night comparisons.

## Rendering notes

- The Three.js scene uses WebGL 2. The GPU evaluates a fitted Hošek–Wilkie sky model. The light direction also drives terrain shading, cloud highlights and shadows. Haze is integrated through several samples along each view ray, using exponential height falloff, terrain elevation and moving noise. Fewer samples are used on compact touch screens.
- The terrain combines rotated fractional Brownian motion, ridges and terraces. A moving band of detailed mesh follows the player. Web Worker updates transfer vertex buffers as the camera moves. Terrain and masonry use physically based materials with local colour, surface normal and roughness textures. Steep surfaces sample from multiple directions.
- Branches, needles, leaf clusters and roots are built in code. Vertex shaders bend them in the breeze. Distant trees use pre-rendered views, with a coverage transition between 22 and 31 metres. Grass is instanced, culled by camera direction and bent around the companion.
- The lake has a depth field, wave displacement, reflections, a wake and shore foam. Screen-space contact shading complements filtered shadow maps and lighting baked into the terrain. Reflection updates and pixel density adapt to the view and sustained frame cost.
- The fox has an articulated body, fur, facial details and four independent foot targets on the visible ground mesh. The camp uses its own PixiJS character renderer and ray-lit scenery. Animal ownership, island progression, visits and raids remain in the original systems.
- The sky combines the atmospheric fit with cloud coverage, direct light and a skylight term integrated through eight offline cloud volumes. The lunar relief and star band load at night. The star band comes from 240 slices of procedural dust and stellar light.
- Nearby terrain shares vertex data across smaller sections. The main camera, water reflection and sun use separate visibility lists. The water shader interpolates a sequence of 32 wave fields. Each paw leaves an impression shaped to the slope of snow or sand.
- Shore buildings use separate lighting textures for each habitat. When the quay geometry or placement changes, rerun the two quay scripts in the [build guide](README.md) and copy the lighting textures before comparing the changes.

## Verification

From the project folder run `npm.cmd test` and `npm.cmd run build`. With the development server running, use `npm.cmd run test:range` for controls, `npm.cmd run test:scenes` for camp and `node --import tsx tests/rigging.mjs` for the four bridge directions. The following optional camera tests write to `test-results` and use a development page without an account.

```powershell
$env:MAPS='Range,Jungle,Snow,Desert,Ocean,Volcano,Mushroom,Sky,Swamp'
$env:VIEWS='title,0,1,2,3,4,5,6,7,8,9,10,11'
$env:TAKE='daylight'
node tests/visual.mjs
$env:TAKE='movement'
node tests/traverse.mjs
```

The moving test repeats the same route in each environment, turns the camera, switches weather and changes orientation. It records frame times and WebGL resource counts. Install the matching Playwright WebKit engine and set `$env:ENGINE='webkit'` to repeat in desktop WebKit. Neither desktop browser predicts heat, touch behaviour or memory pressure on a real handset.

### Results on the development PC

The scripted route ran twice per environment at a 390 × 844 CSS pixel viewport, rotating to landscape and back, at device scale 2. The following numbers come from local desktop browsers during this graphics pass. Each run covered 180 five-second segments. The last two columns count individual frames.

| Engine | Mean segment fps | Slowest segment fps | Frames over 100 ms | Total frames |
| --- | ---: | ---: | ---: | ---: |
| Chrome | 57.9 | 38.5 | 0 | 52,245 |
| WebKit | 27.4 | 15.9 | 136 | 24,733 |

The keep was the most demanding location. Its 18 segments averaged 49.3 fps in Chrome and 22.7 fps in WebKit. A separate 32-segment WebKit comparison at the keep and in the forest found little benefit in skipping alternate shadow updates. The renderer keeps the original update schedule. The comparison can be repeated with `node tests/shadow-cost.mjs`. Neither route lost a WebGL context. The renderer also passed a separate survey of the opening angle and 12 arrival views across all nine environments in daylight and at night. The main measurements to repeat on phones are startup time, first-lap stutter and sustained performance after the phone heats up.

The packaged game requests 13.23 MB of landscape assets on a fresh visit to Pinewatch. It fetches the selected forest species and surface maps together. On localhost, three fresh sessions per browser took 4.4–7.4 seconds in Chrome and 7.9–8.9 seconds in desktop WebKit from navigation to the opening scene. This includes shader setup and the fading title screen. The local tour is an offline capture with a fixed frame interval and does not measure rendering speed.

### On two phones

For a physical check, use the same configured HTTPS deployment on an Android phone in Chrome and an iPhone in Safari. Give each phone its own island. Check the view at Pinewatch, swim to the Keep, rotate both ways and reopen the map. In camp open **Bridge → Invite friends** on one phone and **Bridge → Enter a bridge code** on the other. Align the edges and alternate 20 crossings. Interrupt one crossing, reconnect and verify the creature appears on only one side. Test the tap fallback with motion access declined. The local PC URL is for that PC only.

## Credits

The code and geometry for the scenery, sky rendering, animals and interface are included here. The two external data sources are used offline during asset preparation.

- The [Hošek–Wilkie daylight model](https://cgg.mff.cuni.cz/projects/SkylightModelling/) uses the [reference RGB coefficients distributed with PBRT](https://github.com/mmp/pbrt-v3/blob/master/src/ext/ArHosekSkyModelData_RGB.h). The [BSD license](public/wild/SKY-LICENSE.txt) is included in the client distribution.
- [Poly Haven](https://polyhaven.com/license) supplied the CC0 material photographs and surface maps. The [per-material links](public/wild/pbr/CREDITS.txt) ship with the packed textures. There are no remote texture calls during play.

See the [build instructions](README.md#regenerate-the-art) to regenerate the art with free tools.
