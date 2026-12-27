# GeoSwell surf map

Reviewed locally on 18 December 2026 in Manila. All 14 destinations in the [spot guide](README.md#choose-a-break) are playable. [SPEC.md](SPEC.md) retains the full product brief, including future work.

## What is playable

- [How to play](https://geoswell.vercel.app/?tutorial=1) is a six-step interactive lesson. The simulation waits for the requested hold, turn or release. An incorrect input stops the practice wave and the next cue explains how to recover. The lesson uses fixed conditions and preserves the selected mode and start for gameplay. The final step requires a small steering correction and centering under the curl.

- The opening tracking view, exploration and surfing share one WebGL2 scene. The [globe](docs/globe.jpg) groups six Philippine breaks under a [country pin](docs/philippines.jpg). Selecting it flies to the region. The country list and search fit each country’s breaks to the viewport. Google Maps keeps all 14 individual pins in its overview. Search, country browsing and the collapsible Discover panel update the same selection. The Google Maps overview uses a fixed framing because a shared iframe does not report native camera changes. The detail view supports native navigation. The initial map lazy-loads the WebGL game on entry. Select a point on the water inside the start boundary or go straight into a ride.
- Live Surf uses a 15-minute forecast cache. The wave generator adjusts the local face, speed, spacing, peel, wind chop and lip with spot exposure, direction, period, wind and sea level. The offshore readings are available separately. The landing camera uses daylight even at night in Siargao.
- Free Surf exposes the conditions and difficulty. Daily fixes the start and gameplay seed for each UTC date. Share URLs preserve the wave settings. The score rewards turns by change of direction, travel on the face, speed and closeness to the breaking section, plus tube time, a clean barrel exit and cutbacks. Repeated maneuvers earn less and variety earns more. Distance adds a small base.
- The rider paddles, stands up, leans, crouches and falls. The board responds to thrust, rail input, slope, pump, drag and moving water. The hull rests on the water at the nose, centre and tail, so it spans the curve of the face. A short brake and steering combination can turn the board back toward whitewater. The foam then helps push it back down the line. Pressing Space at the top of a fast climb launches an air. Low tide makes reefs faster and hollower, and onshore wind crumbles the lip and adds drag. Wipeouts are simulated from forces. Small differences at the start, seeded from the ride and a counter, make every one end differently. Sound is synthesized with Web Audio from the simulation state. Each ride is planned at takeoff. It follows the peel to the 30 m shoreline contour in `src/locations/shallows.ts`, or to the end of the reef, where the wave loses height and closes out. Players can overshoot the face, lose balance, kick out on the shoulder or ride to the beach, then restart or paddle from the nearest permitted start.

- The fourteen-spot regression test selects every pin on both maps at 1366 × 820, 844 × 390, 390 × 844 and 320 × 568. It checks search aliases and starts rides at all fourteen locations. The simulation tests cover full rides with the default conditions, height limits and a daily seed, plus the six-step lesson at each break. Pipeline’s lesson was also exercised in Chrome with keyboard and emulated touch.

- Australian breaks have dedicated coastal viewpoints with direct URLs. The water shader samples the mapped shore distance, computes an approximate refracted bottom at Esperance and uses rock footprints for foam. Bondi has a stepped clubhouse and two pools with animated water. Both viewpoints preserve the selected start and can return directly to surfing.

- The [coastal gallery](docs/coasts.md) links to the 14 individual Explore cameras. The 12 additional locations each have a local water palette, shoal and reef visibility settings, sand color, surf wash and atmospheric haze. The surface uses a modeled seafloor and the shoreline distance grid. Photo and satellite observations guided the placement of new scene geometry. The [source list](REFERENCES.md#coastal-views-and-photo-references) records each location. The follow camera has extra clearance over steep lefts.
- The new coastal browser test opens deep links, returns to the lineup, opens each landmark from Explore, starts a ride and checks the distance traveled. Chrome touch emulation covered all 12 new viewpoints at 390 × 844.

- The location preview stays on screen while the terrain and water assets load. A simulated delayed texture and a failed elevation request followed by **Try again** both recovered in local Chrome. The interactive lesson passed at Guiuan on desktop and in both mobile orientations.

## Visual review

| View | What the review changed |
|---|---|
| [Opening shot](docs/cloud9.jpg) | The first lip blocked most of the opening. Delay the drop, shade the inside more deeply, separate airborne spray and keep the rider in silhouette. |
| [Exploration](docs/explore.jpg) | Thin gaps exposed sand between neighboring wave strips. Match their displacements at the strip edges and extend the outer water beyond the local grid. Position Cloud 9 Boardwalk using the mapped walkway and viewpoint. |
| [Chase](docs/chase.jpg) | A fixed offset frequently hid the head behind the curtain. Carry forward board translation before camera damping, shorten the offset deep in the pocket and correct the sky seam. |
| [Portrait](docs/portrait.jpg) | Move mode controls below the header, shorten the stat row and place actions across the bottom. Check touch takeoff in landscape. |

The tube can be ridden with the camera looking out through the opening. Compared with Cloud 9 photography and the commercial references, the foam, lip edge and joint deformation remain the most visible gaps. Close views can show a faceted lip or streaked reflection. Whitewater at Nazaré is lit as tumbling heaps but still follows one smooth sheet. The camera may briefly intersect water on a hard turn, a miss or extreme manual orbit.

## Verification

- TypeScript and Vite production build passed. Vite reports a large main JavaScript chunk and unused client directives in Lucide. The production output is approximately 9.3 MB on disk including local assets and fonts.
- Twenty Node tests passed for tube clearance, multiple starting points, sustained-turn wipeouts, skipping a wave, daily reproducibility and URL validation, condition mapping, a reversing cutback, input gates, frame-rate independence, location-specific URL limits and wave behavior, rides and lessons on all fourteen breaks, fitting the pins and globe projection.
- Playwright in headless desktop Chrome exercised Explore, point selection, session URL reload, Free Surf edits, takeoff, a barrel, wipeout, restart, pause, camera and graphics selection, completed ride, Daily URL, landscape touch input, portrait layout and a ride with both forecast requests blocked. Captured a separate set of browser screenshots from the production preview.
- A sample Free Surf run recorded 104 m, 11.5 seconds, 7.3 seconds in the barrel and 1,464 points. The browser received a real marine forecast. In the separate offline case the app showed Demo conditions and reached a barrel.
- A 2.4-second requestAnimationFrame sample gave approximately 60 callbacks per second on this Apple Silicon Mac in Chrome at 1440 × 850 during the opening and ride, and at 844 × 390 with touch emulation during the opening. These short samples do not establish sustained GPU performance. There has been no physical Android, iOS, gamepad, WebKit or low-end hardware test.

- Lesson input gates, pause, restart, exit and transfer to gameplay were checked in Chrome. Layouts included 1280 × 760 desktop and emulated touch at 390 × 844 and 844 × 390.

- The map test exercised search, satellite embeds, switching to Bali, starting from Explore, a takeoff, switching back to Cloud 9, and reopening a Seminyak session in Chrome at 1366 × 820, 390 × 844 and 844 × 390.

## Scope and assumptions

- **Geography.** The local metre grids center on Cloud 9 at 9.814° N, 126.167° E and Seminyak at 8.6915° S, 115.1554° E. X runs along the beach and Z toward the coast. Seminyak adds a sand shelf, beach umbrellas and low-rise buildings. The [additional breaks](REFERENCES.md#additional-playable-breaks) each use a separate coastline and elevation map. A single section peels left or right according to each profile. Terrain and coastline come from separate data grids. Height exaggeration, shallow shelf, channel, beach transition, canopy, boardwalk architecture and tower are approximations. Extreme zoom reveals the finite map and procedural scenery. The local reef is handcrafted without a hydrographic survey.
- **Waves.** The CPU and GPU interpolate the same cross-section knots. The board finds the lower branch under the lip. Extra shader turbulence, wake and spray are cosmetic. The background uses repeating swell sheets and traveling ripple components. Reef influence comes from a prescribed shoaling zone. One low sun in `src/rendering/daylight.ts` lights the sky, water, land and surfer, so midday is warmer and lower than in real life. `src/rendering/Finish.ts` adds glow and color grading to the finished frame. Unstad is a night break: `src/rendering/NightSky.ts` paints the aurora, and the sky and the water both read that picture. The local seabed color, refracted detail and reflected sky are approximations. There is no fluid solver or full underwater camera. The home view stages a slow-moving section to keep the tube in frame.
- **Physics.** Assisted trim, an entry window aligned with the chosen start, sampled contact and a balance threshold support an approachable ride. A fall uses a jointed body and a rigid board in a modelled water velocity field, not a full fluid solver. The surface reacts to the board and body on a small patch around the surfer. This omits board flex and volumetric collision while riding. Joint-driven procedural meshes use original sections and simple fabric detail. They can stretch or clip. There is no imported motion capture.
- **Forecast.** Marine and weather data supplies a playable interpretation. Playable height ranges vary from 1.1–2.1 m at Waikiki to 12–24 m at Nazaré. Effective period is limited to 6–18 s. These floors can exaggerate small surf. Sea level is a model estimate relative to global mean sea level. Weather codes are retrieved without recreating local precipitation. Never use the game for sea safety. The Vercel demo uses the free endpoints and a per-browser cache.
- **Performance.** Quality levels change pixel ratio, mesh density, spray count, shadow settings and shader sampling. Auto steps down when measured throughput stays low. Terrain uses near and far grids, vegetation uses instancing and sky imagery is WebP. Water detail is PNG. There is no GPU texture transcoder, streamed world tile system or WebGPU backend.

## Next work

1. Profile sustained play on physical phones. Tune touch and graphics tiers for Safari and Android WebViews, then add Capacitor packaging.
2. Improve the falling fringe and foam persistence, joint skinning and camera clearance. Validate timing, turn radius and score weighting with surfers.
3. Calibrate local exposure against observed sessions and obtain a compatible, higher-resolution local reef survey. Review the forecast usage plan before scaling the demo or offering commercial access.
4. Model multiple peaks and bidirectional breaks. Additional destinations, historical conditions, World Tour, replay export, multiplayer and remote scoreboards remain future milestones.
