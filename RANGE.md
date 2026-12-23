# The northern range

Open [Crosslings on this PC](http://localhost:5173/) and choose **Explore now**. On a phone, move with the left thumb, drag the scenery to look around and tap the right button to jump. On a keyboard use WASD, Shift to sprint, Space to jump and M for the map. Drag with the mouse to look around and scroll to change camera distance.

![Pinewatch and its lake](docs/preview/range.png)

The 2,048 m by 2,048 m range has one trail network with 12 named destinations. The starting view is a highland forest. An island save gives the range that island's vegetation, ground materials, water, weather and sky. The geography and route through the six gates stay the same. In [camp](http://localhost:5173/?view=camp), open **Settings → Explore in 3D**. From the range, use the book button to return to camp.

![Nine views from the game renderer](docs/preview/regions.jpg)

The rows show the free-roam highlands, Jungle and Snow, followed by Desert, Ocean and Volcano, then Mushroom, Sky and Swamp. The gallery uses the developer camera to show the environments without touch controls. See the [island gallery](ISLANDS.md) for the fixed-angle camp, family and bridge artwork.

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

## Rendering notes

- The Three.js scene uses WebGL 2. The GPU evaluates a fitted Hošek–Wilkie sky model. The light direction also drives terrain shading, cloud highlights and shadows. Haze is integrated through several samples along each view ray, using exponential height falloff, terrain elevation and moving noise. Fewer samples are used on compact touch screens.
- The terrain combines rotated fractional Brownian motion, ridges and terraces. A moving band of detailed mesh follows the player. Web Worker updates transfer vertex buffers as the camera moves. Terrain and masonry use physically based materials with local colour, surface normal and roughness textures. Steep surfaces sample from multiple directions.
- Branches, needles, leaf clusters and roots are built in code. Vertex shaders bend them in the breeze. Distant trees use pre-rendered views, with a coverage transition between 22 and 31 metres. Grass is instanced, culled by camera direction and bent around the companion.
- The lake has a depth field, wave displacement, reflections, a wake and shore foam. Screen-space contact shading complements filtered shadow maps and lighting baked into the terrain. Reflection updates and pixel density adapt to the view and sustained frame cost.
- The fox has an articulated body, fur, facial details and four independent foot targets on the visible ground mesh. The camp uses its own PixiJS character renderer and ray-lit scenery. Animal ownership, island progression, visits and raids remain in the original systems.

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
| Chrome | 58.2 | 34.5 | 3 | 52,572 |
| WebKit | 30.6 | 13.9 | 62 | 27,641 |

WebKit had the most pauses during the first trips through the highlands and Jungle. Neither route lost a WebGL context. The renderer also passed a separate survey of the opening angle and 12 arrival views across all nine environments in daylight and at night. The main measurements to repeat on phones are startup time, first-lap stutter and sustained performance after the phone heats up.

The packaged game requests about 6.3 MB of landscape textures on a fresh visit to Pinewatch. It fetches the selected forest species and surface maps together. The local tour is an offline capture with a fixed frame interval and does not measure rendering speed.

### On two phones

For a physical check, use the same configured HTTPS deployment on an Android phone in Chrome and an iPhone in Safari. Give each phone its own island. Check the view at Pinewatch, swim to the Keep, rotate both ways and reopen the map. In camp open **Bridge → Invite friends** on one phone and **Bridge → Enter a bridge code** on the other. Align the edges and alternate 20 crossings. Interrupt one crossing, reconnect and verify the creature appears on only one side. Test the tap fallback with motion access declined. The local PC URL is for that PC only.

## Credits

The code and geometry for the scenery, sky rendering, animals and interface are included here. The two external data sources are used offline during asset preparation.

- The [Hošek–Wilkie daylight model](https://cgg.mff.cuni.cz/projects/SkylightModelling/) uses the [reference RGB coefficients distributed with PBRT](https://github.com/mmp/pbrt-v3/blob/master/src/ext/ArHosekSkyModelData_RGB.h). The [BSD license](public/wild/SKY-LICENSE.txt) is included in the client distribution.
- [Poly Haven](https://polyhaven.com/license) supplied the CC0 material photographs and surface maps. The [per-material links](public/wild/pbr/CREDITS.txt) ship with the packed textures. There are no remote texture calls during play.

See the [build instructions](README.md#regenerate-the-art) to regenerate the art with free tools.
