# GeoSwell

**Surf anywhere in the world. Right now.**

The [globe](https://geoswell.vercel.app/) covers 16 breaks. Select the **Philippines 6** pin to [zoom into the Philippines](https://geoswell.vercel.app/?map=cloud9&country=PH), then choose one of the six individual pins. **All spots** restores the world. **Countries** and search can open any country, including [Australia](https://geoswell.vercel.app/?map=bondi&country=AU). Drag to rotate, pinch or scroll to zoom, and use the crosshair to restore the overview. Click a pin or its label to see the location and conditions. Search by spot, island or country with the search field or Cmd/Ctrl + K.

![GeoSwell globe](docs/globe.jpg)

![Philippines with all six pins](docs/philippines.jpg)

Switch to [Google Maps](https://geoswell.vercel.app/?view=google) for a world satellite overview with all 16 individual pins. Use **Zoom to** for the interactive local satellite map and **All spots** to get back to the overview. On small screens, **Spots** opens the discovery list.

Choose **Enter Cloud 9** for a fast reef break or **Enter Seminyak** for a slower beach break in Bali. Use the map icon or the location name to switch coasts. Drag to look around. Select **Surf now** for the default takeoff, or **Explore** to pick a position inside the dashed boundary.

Each entry starts an 8.4-second 3D flyover. The camera passes the coast’s landmark, cuts to the lineup and follows the surfer down the face. Press **Skip**, **Esc**, **Space** or **Enter** to finish early. Select **Flyover** to replay it. Shared sessions, direct lessons, explicit modes and coastal viewpoints open immediately. Reduced motion also skips automatic playback.

Try the [Nazaré flyover with an 18 m face](https://geoswell.vercel.app/?spot=nazare&mode=Free+Surf&view=flyover). The game stages a big-wave day inspired by [NASA’s account of winter swells at Praia do Norte](https://science.nasa.gov/earth/earth-observatory/monster-waves-of-nazare-149486/). The 12–30 m range is a gameplay choice. The conditions panel shows the offshore forecast separately.

[Mavericks](https://geoswell.vercel.app/?spot=mavericks&mode=Free+Surf) starts at 13 m in Free Surf. On both big-wave breaks, hold Space early so the rising water carries the board into the drop. Release Space after takeoff. Let the board run until about halfway down the face, then hold **D** or steer right for roughly half a second. When the rail bites, release and let the board carry the turn. Running straight into the flats misses the turn. Staying too far forward can bury the nose, and turning too hard up the face can cost you the rail. After a big-wave wipeout the camera follows your surfer underwater. The whitewater rolls you over and pulls you down a second time before you swim up. Bigger sets hold you under longer. The score stops at the wipeout. Press R to skip the sequence and restart.

In **Free Surf**, **Largest set** selects an 18-second swell with a [23.1 m face at Mavericks](https://geoswell.vercel.app/?spot=mavericks&mode=Free+Surf&height=23.1&period=18) or a [30 m face at Nazaré](https://geoswell.vercel.app/?spot=nazare&mode=Free+Surf&height=30&period=18). The game uses the [reported Mavericks measurement](https://www.surfer.com/news/alo-slebir-mavericks-official-wave-measurement) and rounds up a [preliminary 29.15 m Nazaré estimate](https://www.nazarequalifica.pt/index.php/en/noticias/praia-do-norte-em-destaque-em-quatro-trofeus-nos-premios-big-wave-challenge-2026). These settings are illustrative. The lip pitches forward and falls into the trough, sending a foam front across the face.

Every wipeout is simulated, not animated. The surfer is a jointed body with weight, buoyancy and muscles, the board is a loose rigid plank, and a real leash ties them together. What ended the ride decides the first push. After that the falling lip, the rolling foam and the current under the wave do the rest, so no two falls are the same. Bigger waves hold you deeper and for longer, can pull you under twice, and sometimes snap the leash. The water around the surfer reacts too, with wakes, rings and foam wherever the board or body touches it.

A clean finish takes you past the camera with a wave on beginner breaks, a double arm pump on intermediate breaks, or an arms-wide glide out of a barrel on advanced and expert breaks. Both sequences leave your score and retry position at the end of the scored ride.

[Unstad](https://geoswell.vercel.app/?spot=unstad) is always surfed after dark, lit by the moon and the northern lights, so **Time of day** is hidden there. The swell and wind are still live.

Sharks appear only at Esperance. Each wipeout there has a one-in-four chance of a brief underwater sighting. This visual effect has no impact on the score or retry position.

![Cloud 9 in Chrome](docs/cloud9.jpg)

## Choose a break

Each link opens the location directly. On the map, select its pin or name, then press **Enter**. Where breaks sit close together, the lines connect each label to its location.

| Break                                                     | Location                      | Ride                                          |
| --------------------------------------------------------- | ----------------------------- | --------------------------------------------- |
| [Cloud 9](https://geoswell.vercel.app/?spot=cloud9)       | Siargao                       | Fast right-hand barrel by the boardwalk       |
| [Seminyak](https://geoswell.vercel.app/?spot=seminyak)    | Bali                          | Mellow right over sand                        |
| [Uluwatu](https://geoswell.vercel.app/?spot=uluwatu)      | Bali                          | Long left along the cliffs                    |
| [Waikiki](https://geoswell.vercel.app/?spot=waikiki)      | Oʻahu                         | Gentle longboard right                        |
| [Pipeline](https://geoswell.vercel.app/?spot=pipeline)    | Oʻahu                         | Fast hollow left                              |
| [Teahupo’o](https://geoswell.vercel.app/?spot=teahupoo)   | Tahiti                        | Late takeoff into a heavy left                |
| [Nazaré](https://geoswell.vercel.app/?spot=nazare)        | Praia do Norte                | Big right on a 12–30 m simulated face         |
| [Mavericks](https://geoswell.vercel.app/?spot=mavericks)  | Half Moon Bay, California     | Reef right on an 8–23.1 m simulated face      |
| [Guiuan](https://geoswell.vercel.app/?spot=guiuan)        | ABCD Beach, Eastern Samar     | Quick reef left                               |
| [San Juan](https://geoswell.vercel.app/?spot=sanjuan)     | Urbiztondo, La Union          | Short beach right                             |
| [Sabang Beach](https://geoswell.vercel.app/?spot=sabang)  | Baler, Aurora                 | Rolling left for beginners                    |
| [El Nido](https://geoswell.vercel.app/?spot=elnido)       | Duli Beach, Palawan           | Carving left with a short barrel              |
| [Long Beach](https://geoswell.vercel.app/?spot=longbeach) | Alimanguan, San Vicente       | Long, forgiving right                         |
| [Bondi Beach](https://geoswell.vercel.app/?spot=bondi)    | Sydney, New South Wales       | Short right on an urban beach                 |
| [Esperance](https://geoswell.vercel.app/?spot=esperance)  | West Beach, Western Australia | Fast, hollow left                             |
| [Unstad](https://geoswell.vercel.app/?spot=unstad)        | Lofoten, Norway               | Long left at night, under the northern lights |

**How to play** uses a standard practice barrel at every coast so you can finish all six actions. **Surf now** returns to the local wave settings.

## Coastal viewpoints

[Browse all 16 in-game views](docs/coasts.md). Choose **Explore**, then the camera button named for that location. Drag to orbit or pinch to zoom. Choose **Lineup** to return to the takeoff or **Surf now** to ride. Add `&view=coast` to a direct spot URL to open its viewpoint. [Photo references and satellite links](REFERENCES.md#coastal-views-and-photo-references) document the visual sources.

[![Twelve coastal views from GeoSwell](docs/coastal-views.jpg)](docs/coasts.md)

### Australian viewpoints

Choose **Explore** and then **Icebergs** at Bondi or **Shallows** at Esperance. Drag to orbit, zoom with the wheel or pinch, and choose **Lineup** to return to your starting point. You can also start surfing directly from the viewpoint.

| [Bondi Icebergs](https://geoswell.vercel.app/?spot=bondi&view=coast) | [West Beach shallows](https://geoswell.vercel.app/?spot=esperance&view=coast) |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| ![Pools at Bondi](public/bondi.jpg)                                  | ![Reef and sand at Esperance](public/esperance.jpg)                           |

## Run locally

Use Node.js 24 or newer and a browser with WebGL2. Development used Node 26, npm 11 and Google Chrome on macOS.

```sh
npm ci
npm run dev
```

Open the local address Vite prints. The globe texture ships locally. The Google Maps view requires a network connection. The spot selector, previews, rider, game terrain, sky and water textures are bundled locally. High and Ultra include dynamic shadows and water reflections. Optional forecasts use Open-Meteo, cached separately for each break. See [licensing and usage limits](REFERENCES.md) before distributing the build or using the forecast commercially.

## First ride

[Start the interactive lesson](https://geoswell.vercel.app/?tutorial=1) or select **How to play** above **Surf now**. The wave waits for your input. Hold the highlighted key or use the touch controls, then release when prompted. All six steps require your participation. The surfer celebrates after the final barrel before the lesson ends. Press P to pause or resume and Escape to leave. **Restart lesson** returns to paddling. The practice wave is fixed. After completing the barrel, **Surf now** starts a fresh ride using your selected session settings.

Hold **Space** or **Paddle** as the wave approaches. The board turns down the line on takeoff. Release to trim, tap D to climb, then A to come back down. For a sharper top turn, carve down with A, climb with D, then switch back to A while the board is still rising high on the face. The tail slides out and throws spray as the nose comes back down. Try short steering inputs first. A long turn toward the lip can bury the rail. Release the action button to let a set pass while paddling.

**Long rides** last as long as the real distance to the end of the wave. A beach break carries you in until it folds into foam in the shallows, about 25 seconds at Bondi and 45 at Waikiki. Reef breaks run to the end of the reef. The open shoulder has little power, so a board that races ahead slows down until the wave catches up. On the soft beach breaks the foam pushes a learner along, giving time to climb back onto the face or ride straight in. Reefs are less forgiving.

**Momentum and grip** depend on the slope beneath the board. A steep descent builds speed. Climbing, hard turns and sliding the tail cost speed. If the tail starts sliding, ease off to regain grip. When the board skips clear of the water the fins lose their hold until it lands. A compressed stance softens the impact. Beginner breaks help centre the board and keep up with the wave. Expert breaks leave the line and speed management to you.

**Pumping** works best on the middle to upper face, with space below the lip. Hold **D + Space** to climb and compress. When the marker enters the green band, release both and hold **A** to extend and drive downhill. On touch, steer right with **Pump** held, then release **Pump** and steer left. Start with about a third of a second each way. On a big wave, finish the bottom turn first and use a wider arc. Let the board start back down before repeating. Straight-line taps give no pump boost, and shallow turns or turns on the flats produce little drive.

**Barrel riding** at Pipeline, Teahupo’o, Cloud 9, Uluwatu, Guiuan and Esperance rewards a deliberate stall. After takeoff, release Space and hold **S** or pull the stick straight down for about a second. When the lip wraps around you, release the stall and link climbing and descending pumps. The inside section closes faster, especially at Teahupo’o. A long stall or a late pump can leave you in the whitewater. A clean exit after riding deep earns 250 points plus 80 per second spent deep in the barrel.

| Input                                    | Action                                                                                             |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------- |
| W/S, up/down or left stick vertical      | Paddle forward or back, then accelerate or stall                                                   |
| A/D, left/right or left stick horizontal | Steer while paddling, then turn toward the trough or lip                                           |
| S + D                                    | Start a cutback ahead of the foam. Release to resume down the line                                 |
| D, then Space at the lip                 | Launch an air from an open lip. Let the board straighten to land it                                |
| Space or lower gamepad face button       | Paddle and take off in the catch window, then hold while climbing and release as you turn downhill |
| Drag, wheel, pinch                       | Orbit and zoom                                                                                     |
| WASD or two-finger drag in Explore       | Fly along the coast                                                                                |
| C, R, H, M, Escape                       | Cycle cameras, restart, hide interface, mute, pause or resume                                      |

Touch uses the left thumb pad and right action button. Landscape provides the widest view. The default **Chase** camera looks forward from the tail and moves closer inside a barrel. **Board** puts the camera near the rider. **Follow** looks back into the tube.

## Sound

The browser generates all sound as you ride, so there are no audio files to load. The breaking wave grows with the swell and moves with the camera. The board hisses with speed, turns throw audible spray, a barrel closes in around you and a wipeout goes muffled until you surface. Sound starts after your first tap or key press and stops when the game is paused or in the background. Use the speaker button during a ride, **M**, or **Sound** in Settings to turn it off. The choice is remembered.

## Sessions

- **Live Surf** adapts offshore forecasts to local waves. Select the numbers for source time, offshore readings and model notes. Demo conditions appear when the network is slow or unavailable. The game keeps trying and switches to the live forecast between rides.
- **Free Surf** changes face height, period, direction, wind, sea level, daylight and difficulty.
- **Daily** uses a fixed UTC-day seed, starting point and conditions. Scores are local to a ride.
- **Share** copies a URL with the break, starting point, mode, seed and settings. A shared live session uses frozen conditions. Selecting Live Surf again requests the local live view. Links made on localhost only resolve on that machine. Cross-device sharing requires an accessible host.

## Development

```sh
npm test
npm run build
npm run preview
```

With the preview server running, use the following in another terminal. Browser automation expects a local Google Chrome installation. These commands default to the Vite development server without BASE_URL.

```sh
BASE_URL=http://localhost:4173 npm run test:flyover
BASE_URL=http://localhost:4173 npm run test:spots
BASE_URL=http://localhost:4173 npm run test:coasts
BASE_URL=http://localhost:4173 npm run test:australia
BASE_URL=http://localhost:4173 npm run test:regions
BASE_URL=http://localhost:4173 npm run test:globe
BASE_URL=http://localhost:4173 npm run test:map
BASE_URL=http://localhost:4173 npm run test:browser
BASE_URL=http://localhost:4173 npm run test:demo
BASE_URL=http://localhost:4173 npm run screenshots
```

The spots test checks each pin in both map views, searches by alternate names and rides every break using keyboard or emulated touch. The map test checks Google Maps loading, search, switching coasts, starting a ride and opening a shared session. The browser test exercises a real WebGL canvas and reads the HUD. The screenshot script replaces the review images under docs. Run `npm run format` to apply Prettier.

| Module                                                 | Responsibility                                                                                               |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| src/engine/Simulation.ts                               | Fixed 90 Hz simulation, eligibility, board dynamics, scoring, ride lifecycle. No DOM or rendering dependency |
| src/engine/Wipeout.ts, Body.ts, LooseBoard.ts, Flow.ts | Falls: jointed body, loose board, leash and the water velocity that moves them                               |
| src/engine/Balance.ts, Splash.ts                       | How the riding body sways, and how the board and body disturb the water                                      |
| src/ocean                                              | Cross-section sampling, mesh resolution, shaders, procedural ripples and spray                               |
| src/locations and src/terrain                          | Spot parameters, baked geographical grids, beach, boardwalk and instanced vegetation                         |
| src/weather                                            | Provider requests, local face estimate, session parsing and deterministic challenge                          |
| src/input, src/camera                                  | Common actions and viewing transforms                                                                        |
| src/surfer, src/rendering                              | Articulated character, deck, wake, daylight and the final glow and color grading                             |
| src/engine/Game.ts                                     | Browser adapter, pointer handling, fixed-step accumulator and scene lifetime                                 |
| src/ui                                                 | React menus, touch input, controls and HUD                                                                   |

The browser app requires no Python installation. Regeneration of the checked-in terrain uses NumPy, SciPy, Shapely 2, Pillow, requests and a local OSM extract. Run `python3 scripts/coast.py path/to/map.osm` from the root. For Seminyak run `python3 scripts/seminyak.py path/to/north.osm path/to/south.osm`. For the other thirteen, run `python3 scripts/breaks.py path/to/extracts`. Append a spot ID to rebuild only that break. The first two scripts expect the specific way IDs documented in [REFERENCES.md](REFERENCES.md). `python3 scripts/surface.py` regenerates the packed water detail texture. `python3 scripts/rider.py path/to/data path/to/assets` rebuilds the surfer from the MakeHuman files listed at the top of that script.

[Product scope](SPEC.md) · [Implementation and limitations](PROGRESS.md) · [Sources and licenses](REFERENCES.md)

## Live site

Direct links include [Cloud 9](https://geoswell.vercel.app/?spot=cloud9), [Seminyak](https://geoswell.vercel.app/?spot=seminyak) and [the Bali lesson](https://geoswell.vercel.app/?spot=seminyak&tutorial=1).

Every push to `main` on GitHub deploys to the [live site](https://geoswell.vercel.app/). Vercel runs the tests and the build in [vercel.json](vercel.json) first, and a failure leaves the current version live. Other branches get a private preview address. After a deploy, check the live lesson with:

```sh
BASE_URL=https://geoswell.vercel.app npm run test:demo
```

Vercel Web Analytics counts visits without cookies. Each break is reported as its own page, such as `/surf/bondi`, with the map as `/` and the tutorial as `/lesson`. Local runs and automated tests are not counted.

### Gameplay analytics

Run `npm run analytics` for the last seven days or `npm run analytics -- 30` for the last 30. The report uses the signed-in Vercel CLI to access GeoSwell's private store. It also accepts a server-side `BLOB_READ_WRITE_TOKEN`. Keep this token out of Vite and the browser. The report window uses upload time.

- A session is one page load with at least one surf attempt. Switching spots through the map keeps the same session. Reloading starts another. Use `sessionsWithTakeoff / surf.sessions` for the share of play sessions that caught a wave.
- An attempt starts on entry to play. A takeoff requires reaching the ride phase. A retry starts a new attempt directly from play or results in the same mode. Wipeouts and clean finishes count as soon as the simulation resolves them. An incomplete attempt can still be in progress.
- Play time includes paddling and riding while the simulation is running, including waiting for waves. Ride time starts at takeoff. Pauses, post-ride animations and lessons are excluded. The report counts lesson starts and completions separately.
- A returning session means this browser first surfed on an earlier UTC day. Only the first date is saved locally. The report receives a yes/no flag, or unknown if storage is unavailable. Session keys are random and never reused across page loads. This estimates repeat play without counting unique people across days.

Gameplay collection runs only on geoswell.vercel.app and skips WebDriver, Do Not Track and Global Privacy Control. The browser sends changed attempts once a minute, after 24 attempts, or when hidden or leaving. The report merges checkpoints for the same attempt. Offline exits and blocked requests can cause undercounting. Manual tests on the live site can count. There is no public read endpoint.

The production function writes validated batches to private Vercel Blob storage with a 30-day expiry. Monitor [Blob usage](https://vercel.com/docs/vercel-blob/usage-and-pricing) as traffic grows. Each batch costs two advanced operations including expiry. Run `npm run build && npm run test:gameplay` to test the production build in Chrome with intercepted requests and no live writes.
