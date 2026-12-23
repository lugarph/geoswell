# Build a real-time, geographically accurate, browser-based 3D surfing simulator

Build a visually stunning, immersive 3D surfing simulator where players can explore and surf iconic locations around the world using real-world ocean conditions.

The experience should combine geographically grounded exploration, beautiful natural environments, satisfying surfing physics and instant browser-based gameplay.

**Core product tagline: Surf anywhere in the world. Right now.**

## 1. Primary product references

Study the following products before beginning implementation.

### GeoPeaks — primary product and technical reference

https://play.geopeaks.com/

GeoPeaks is the primary reference for the overall product experience.

Study its approach to:

- Browser-based 3D sports simulation.
- Geographically grounded environments.
- Seamless transitions between exploration and gameplay.
- Interactive location selection.
- Selecting arbitrary starting points.
- Free-roaming exploration cameras.
- Minimal and unobtrusive gameplay interfaces.
- Instant gameplay without installation.
- Graphics quality and performance settings.
- Shareable locations.
- Immersive outdoor environments.

The goal is to create the surfing equivalent of GeoPeaks.

Instead of exploring mountains and skiing down slopes, players should explore coastlines, discover surf breaks, paddle into the ocean and ride waves.

### True Surf — surfing mechanics reference

Study True Surf for:

- Surfboard movement and responsiveness.
- Wave shape and breaking behavior.
- Barrel riding.
- Carving and pumping.
- Surfing animations.
- Real-world surf condition integration.
- Mobile-friendly controls.

### Virtual Surfing — visual reference

Study Virtual Surfing for:

- Realistic 3D ocean rendering.
- Third-person surfing perspectives.
- Wave scale and immersion.
- Surfer animations.
- Water and lighting effects.

Use these products as quality benchmarks, not as sources of proprietary code or assets.

## 2. Technology stack

Preferred stack:

- TypeScript, React and Vite.
- Three.js for 3D rendering.
- Custom GLSL shaders for ocean and breaking waves.
- Custom surfboard physics, supplemented by Rapier where useful.
- Capacitor for eventual iOS and Android packaging.
- Open-Meteo Marine API for ocean conditions.
- Appropriate open geographical datasets for terrain and coastline generation.

Evaluate alternative rendering or physics libraries if they offer meaningful advantages.

Keep the game engine independent of React and platform-specific input systems.

The same core game engine should support:

- Desktop browsers.
- Mobile browsers.
- Android applications.
- iOS applications.

Reuse existing open-source libraries, shaders, physics implementations, geographical tools and commercially compatible 3D assets wherever possible.

Do not reinvent components unnecessarily.

Research existing implementations before building complex systems from scratch. Document asset sources, dependencies and licenses.

## 3. Graphics and visual quality — highest priority

The game should look like a polished indie surfing simulator, not a basic Three.js technical demo.

Aim for a realistic, cinematic tropical aesthetic with physically inspired lighting and beautiful natural environments.

The player should want to explore the world even when they are not actively surfing.

### Ocean rendering

Implement:

- Beautiful turquoise and deep-blue ocean water.
- Realistic water reflections and refraction.
- Depth-dependent water coloration.
- Fresnel reflections.
- Translucent sunlight passing through breaking waves.
- Subsurface scattering approximations.
- Detailed water surface normals and ripples.
- Sunlight reflections across moving water.
- Dynamic whitewater, foam, spray and splash particles.
- Multiple layers of ocean swells.
- Properly curling waves with hollow, surfable barrels.
- Visible shallow reefs and underwater terrain where appropriate.
- Natural transitions between deep and shallow water.

The ocean should be the visual centerpiece of the game.

### Environment rendering

Implement:

- Geographically recognizable coastlines.
- Tropical beaches.
- Palm trees and coastal vegetation.
- Mountains and distant islands where geographically appropriate.
- Atmospheric sky and clouds.
- Atmospheric perspective and distant haze.
- Natural shadows and lighting.
- Golden-hour lighting.
- Dynamic time-of-day settings.
- Underwater reef and seabed visualization.

### Surfer rendering

Implement:

- A properly modeled and textured human surfer.
- Realistic surfboard geometry and materials.
- Skeletal animations.
- Paddling, takeoff, standing and crouching animations.
- Body leaning during turns.
- Responsive weight shifting.
- Wipeout animations.
- Believable contact between the surfer, board and water.

Use high-quality existing assets where available.

### Camera

Implement:

- Cinematic third-person follow camera.
- Smooth camera damping.
- Dynamic camera positioning during turns.
- Smooth transitions when entering and exiting barrels.
- Optional first-person or board-level camera.
- Free-roaming exploration camera.
- Cinematic replay camera in a later milestone.

Avoid excessive camera shake and disorienting camera movement.

### Visual restrictions

Avoid:

- Low-poly placeholder environments.
- Flat blue water.
- Generic sinusoidal waves presented as breaking waves.
- Primitive humanoid models.
- Excessively cartoonish styling.
- Plastic-looking water.
- Repetitive, obviously tiled textures.
- Excessive bloom or artificial visual effects.

Use procedural geometry, shaders, instancing, level-of-detail systems and adaptive rendering quality to achieve excellent visuals without excessive computational cost.

## 4. Geographical world and exploration engine

This is a major product differentiator inspired by GeoPeaks.

Build a geographically grounded world rather than a collection of disconnected, generic surfing levels.

Players should be able to select a real surfing destination, explore its coastline in 3D and choose where to enter the water.

### Geographical data

Investigate appropriate sources including:

- Copernicus DEM for land elevation.
- GEBCO for ocean bathymetry.
- OpenStreetMap for coastlines and geographical features.
- Openly licensed satellite imagery and terrain textures.
- Higher-resolution local bathymetric datasets where available.

Verify licenses, attribution requirements, resolution and commercial usage restrictions before integrating any dataset.

Use actual geographical coordinates for surf spots.

Generate terrain using real elevation data where practical.

Use real coastline geometry as the foundation of each environment.

### Exploration mode

Implement a 3D exploration mode where players can:

- Fly above the coastline.
- Rotate and zoom the camera.
- Explore beaches, reefs and surrounding terrain.
- Identify named surf breaks.
- Inspect current ocean conditions.
- Select a surf break.
- Choose a valid starting point in the water.
- Transition directly into surfing gameplay.

The transition between exploration and gameplay should feel seamless, similar to GeoPeaks.

Avoid requiring players to navigate through multiple menus before entering the game.

### Surf spot generation

Each surf spot should be defined through a configurable data structure containing:

- Name and country.
- Latitude and longitude.
- Coastline orientation.
- Terrain data.
- Bathymetry or handcrafted seabed profile.
- Reef geometry.
- Break type.
- Left-hand or right-hand breaking behavior.
- Swell exposure.
- Typical wave characteristics.
- Environmental assets.
- Valid player starting positions.

Global geographical datasets are often too coarse to reproduce individual surf breaks accurately.

Use handcrafted reef and seabed profiles for individual surf spots where necessary.

Clearly distinguish geographically sourced terrain from approximated local underwater geometry.

Do not require perfect geographical accuracy before producing enjoyable gameplay.

## 5. Procedural wave engine

Build a reusable procedural wave engine that generates convincing, surfable breaking waves.

Use two complementary systems.

### Background ocean

Use Gerstner waves, spectral techniques or another efficient ocean simulation method for:

- Large-scale ocean swells.
- Multiple incoming swell directions.
- Wind-generated surface disturbances.
- Small surface ripples.
- Continuous ocean movement.
- Distant waves.

### Playable breaking waves

Use a dedicated parametric breaking-wave mesh or another suitable representation for the actual surfable wave.

The playable wave must have:

- A clearly defined wave face.
- A moving breaking point.
- A curling lip.
- A genuinely hollow barrel.
- A shoulder that the surfer can ride along.
- A trough.
- Whitewater behind the breaking section.
- A predictable but dynamic progression.

A simple heightfield or sinusoidal surface is insufficient for a hollow, overturning wave.

The wave representation must support overhanging geometry and curling lips.

Support configurable:

- Wave height.
- Swell period.
- Swell direction.
- Wave speed.
- Breaking intensity.
- Barrel size.
- Peeling speed.
- Wave steepness.
- Wave frequency.
- Left-hand and right-hand breaks.
- Reef, beach and point breaks.
- Wind conditions.
- Tide levels.

### Wave lifecycle

Simulate the progression of a wave through:

1. Incoming offshore swell.
2. Shoaling as the wave approaches shallow water.
3. Increasing steepness.
4. Initial breaking.
5. Peeling and barrel formation.
6. Collapse into whitewater.
7. Dissipation.

Use simplified, physically inspired approximations.

Account for how the local reef, seabed, coastline orientation and incoming swell influence breaking behavior.

The visual wave geometry and physics surface must use a consistent underlying model so the surfboard follows the visible water correctly.

Do not attempt expensive full computational fluid dynamics.

Prioritize convincing visual realism, predictable gameplay and computational efficiency.

## 6. Surfing mechanics

The player should be able to:

- Paddle freely in the ocean.
- Position themselves to catch incoming waves.
- Select which wave to ride.
- Time their takeoff.
- Stand up on the surfboard.
- Accelerate down the wave face.
- Carve left and right.
- Perform bottom turns.
- Perform cutbacks.
- Ride inside barrels.
- Generate speed through pumping.
- Ride along the wave shoulder.
- Exit waves naturally.
- Lose balance and wipe out.
- Paddle back out after completing a ride.

The player should not simply follow a predetermined animation or fixed track.

Allow meaningful control over board position, speed, direction and orientation.

### Physics

Implement simplified but believable:

- Momentum.
- Gravity.
- Drag.
- Buoyancy.
- Board lift.
- Rail engagement.
- Water-relative velocity.
- Board orientation.
- Wave-induced acceleration.
- Turning inertia.
- Balance and stability.
- Collision with breaking lips and whitewater.

Use a fixed simulation timestep and interpolate rendering where appropriate.

Avoid jitter, unstable collisions and unrealistic board movement.

Provide an arcade-assisted control mode initially.

The experience should be approachable for someone who has never surfed before while rewarding players who learn proper positioning and timing.

### Desktop controls

- WASD or arrow keys for movement.
- Space for paddling and takeoff.
- Mouse for camera control where appropriate.
- Additional controls only where necessary.
- Optional gamepad support.

### Mobile controls

- Touch-based steering.
- Simple contextual action buttons.
- Minimal on-screen controls.
- Landscape gameplay.
- Optional accelerometer controls later.

Abstract all inputs into a common game action system so desktop, mobile and gamepad controls share the same gameplay logic.

## 7. Real-world surf conditions

Integrate the Open-Meteo Marine API:

https://open-meteo.com/en/docs/marine-weather-api

Retrieve available current or forecast values for:

- Significant wave height.
- Wave period.
- Wave direction.
- Swell height.
- Swell period.
- Swell direction.
- Secondary swell.
- Wind-wave conditions.

Use complementary weather and tide data sources where appropriate.

Retrieve:

- Wind speed.
- Wind direction.
- Tide or sea-level estimates.
- Weather conditions.
- Local sunrise and sunset times.

### Translate real-world data into gameplay

Develop a mapping layer between offshore marine conditions and the local simulated surf break.

For example:

- Swell height influences wave scale.
- Swell period influences wave spacing, energy and breaking behavior.
- Swell direction influences exposure and wave orientation.
- Wind direction influences surface texture and spray.
- Onshore wind creates rougher conditions.
- Offshore wind can produce cleaner breaking faces.
- Tide levels influence local breaking behavior.
- Reef geometry influences barrel formation and peeling speed.

Account for local coastline orientation and swell exposure.

Do not directly assume that offshore significant wave height equals the breaking wave face height.

Use a configurable transformation model for each surf spot.

### Live conditions architecture

- Retrieve the latest available conditions.
- Display the source and forecast timestamp.
- Cache conditions to avoid unnecessary requests.
- Introduce centralized caching when a backend is needed.
- Provide fallback conditions when APIs are unavailable.
- Support deterministic conditions for competitive challenges.
- Allow players to override conditions in Free Surf mode.

Verify API usage limits and commercial licensing before public deployment.

Clearly distinguish modeled offshore conditions from simulated local breaking waves.

Do not claim that individual waves exactly reproduce real-world conditions.

## 8. Surfing locations

Design the system to eventually support hundreds of surfing destinations worldwide.

Initial target locations:

### Cloud 9, Siargao, Philippines

- Tropical reef environment.
- Powerful, hollow waves.
- Recognizable coastline and surroundings.
- Barrel-focused gameplay.

### Uluwatu, Bali, Indonesia

- Dramatic coastal cliffs.
- Long left-hand reef breaks.
- Extended carving opportunities.

### Waikiki, Hawaii

- Gentle, rolling waves.
- Beginner-friendly gameplay.
- Longboard surfing.

### Pipeline, Hawaii

- Powerful, hollow reef breaks.
- Advanced barrel riding.

### Teahupo'o, Tahiti

- Heavy, steep reef waves.
- Challenging takeoffs.
- Large barrels.

### Nazaré, Portugal

- Large-scale ocean swells.
- Extreme big-wave surfing.
- Advanced gameplay.

Each location should have a distinctive visual identity and wave behavior.

Do not simply reuse the same wave with a different background.

Focus on making Cloud 9 exceptionally polished before implementing other locations.

## 9. Game modes

### Explore

Inspired by GeoPeaks.

Explore a real coastline using a free-roaming 3D camera.

Discover surf breaks, inspect conditions and choose where to start surfing.

### Live Surf

Surf waves generated from the latest available real-world ocean conditions at a selected location.

The experience should change throughout the day as ocean conditions change.

### Free Surf

Customize:

- Wave height.
- Swell period.
- Swell direction.
- Wind.
- Tide.
- Time of day.
- Wave difficulty.

Allow players to create their ideal surfing conditions.

### Daily Challenge

All players receive the same deterministic wave sequence.

Compete based on:

- Ride duration.
- Distance traveled.
- Barrel time.
- Maneuvers.
- Speed.
- Overall surfing performance.

### Historical Surf

Eventually allow players to recreate historical swell conditions using available historical marine datasets.

### World Tour

Explore and unlock famous surfing destinations.

Implement this after the core surfing experience is polished.

## 10. User interface and product experience

Use GeoPeaks as the primary reference for interface simplicity and immersion.

Create a premium, minimalist interface that keeps the 3D environment at the center of the experience.

### Landing experience

When the player opens the website:

- Load directly into a beautiful interactive 3D environment.
- Show a minimal location selector.
- Display current surf conditions.
- Allow the player to start surfing immediately.
- Do not require authentication.
- Do not show unnecessary introductory screens.

The website itself should feel like the game.

### Location exploration interface

Include:

- Searchable surf spot selector.
- Interactive geographical map or 3D terrain view.
- Named surf breaks.
- Current swell conditions.
- Difficulty indicators.
- Clickable starting points.
- A clear Surf button.

### Gameplay HUD

Display only essential information:

- Current speed.
- Ride duration.
- Score.
- Barrel time.
- Distance traveled.
- Wave height where appropriate.

Use subtle translucent overlays and modern typography.

Allow players to hide the HUD for an immersive experience.

### Pause menu

Include:

- Continue.
- Restart.
- Return to exploration.
- Change location.
- Change conditions.
- Graphics settings.
- Controls.
- Camera settings.

### Sharing

Support shareable URLs containing:

- Surf spot.
- Starting position.
- Game mode.
- Wave conditions.
- Deterministic wave seed where applicable.

A player should be able to send a link to a friend who can immediately experience the same location and wave conditions.

Add screenshot capture and replay sharing in later milestones.

Avoid cluttered dashboards, generic enterprise-style interfaces and unnecessary menus.

## 11. Performance and mobile compatibility

The game must be browser-first without sacrificing visual quality.

Target:

- 60 FPS on capable desktop devices.
- 60 FPS on capable mobile devices where achievable.
- A playable 30 FPS fallback on lower-powered devices.
- Fast initial loading.
- WebGL2 compatibility.
- Responsive mobile layouts.
- Efficient memory usage.

Implement:

- Adaptive render resolution.
- Dynamic shader complexity.
- Terrain level of detail.
- Ocean mesh level of detail.
- Frustum culling.
- Instanced vegetation.
- Efficient particle rendering.
- Texture compression.
- Compressed 3D models.
- Lazy-loaded environments.
- Asset caching.
- Resource disposal when changing locations.
- Quality-dependent shadow and reflection settings.

Include Low, Medium, High and Ultra graphics settings.

Consider an automatic graphics quality setting based on measured device performance.

Investigate WebGPU as a future enhancement, but do not make it a requirement for the initial version.

Prioritize visual quality on capable devices while preserving mobile playability.

Measure actual performance instead of assuming optimization is sufficient.

## 12. Software architecture

Keep the application modular and extensible.

Separate the following systems:

- Core game engine.
- Rendering engine.
- Background ocean simulation.
- Breaking-wave simulation.
- Surfboard physics.
- Surfer animation.
- Terrain generation.
- Geographical data loading.
- Surf spot configuration.
- Weather and marine data integration.
- Input abstraction.
- Camera system.
- Game modes.
- Scoring.
- User interface.
- Platform-specific integrations.

Suggested project structure:

src/
  engine/
  rendering/
  ocean/
  waves/
  physics/
  terrain/
  geography/
  surfer/
  camera/
  input/
  locations/
  weather/
  gameplay/
  ui/
  platform/
  assets/

Avoid coupling gameplay logic directly to React components.

React should primarily handle application state, menus and overlays.

The game engine should manage the simulation and rendering lifecycle independently.

Design surf spots as data-driven configurations so new locations can be added without modifying the core engine.

## 13. Open-source research and reuse

Before implementing major systems, investigate existing open-source solutions for:

- Three.js ocean rendering.
- Gerstner and spectral wave shaders.
- Procedural breaking-wave geometry.
- Water foam and spray rendering.
- Terrain generation from elevation data.
- Geospatial coordinate transformations.
- Terrain tile streaming.
- Character animation.
- Surfboard or watercraft physics.
- Third-person camera systems.
- Mobile joystick controls.
- Tropical environment assets.
- Performance monitoring.

Evaluate each candidate based on:

- Visual quality.
- Performance.
- License compatibility.
- Maintainability.
- Mobile compatibility.
- Ease of integration.

Prefer adapting proven, commercially compatible implementations over building inferior replacements.

Do not copy proprietary implementations from GeoPeaks, True Surf or Virtual Surfing.

Maintain a REFERENCES.md file documenting relevant projects, datasets, assets and licenses.

## 14. Implementation sequence

Build incrementally.

### Phase 1 — Visual foundation

- Research reusable open-source implementations.
- Set up the rendering engine.
- Build an exceptionally beautiful ocean environment.
- Implement realistic lighting and atmosphere.
- Create a convincing curling and breaking wave.
- Establish a cinematic camera.

Do not proceed until the ocean and breaking wave are visually convincing.

### Phase 2 — Core surfing experience

- Implement a controllable surfboard.
- Synchronize board physics with wave geometry.
- Add the animated surfer.
- Implement paddling and takeoff.
- Implement carving, pumping and barrel riding.
- Implement wipeouts and restarting.

Make surfing genuinely enjoyable before expanding the world.

### Phase 3 — Geographical environment

- Build the Cloud 9 environment.
- Integrate real coastline and terrain data where practical.
- Create a handcrafted local reef profile.
- Implement the exploration camera.
- Implement selectable starting points.
- Enable seamless exploration-to-gameplay transitions.

### Phase 4 — Live ocean conditions

- Integrate the marine API.
- Implement condition-to-wave parameter mapping.
- Display current modeled ocean conditions.
- Add fallback conditions.
- Implement Free Surf customization.

### Phase 5 — Product polish

- Refine the interface.
- Implement scoring.
- Add shareable URLs.
- Add deterministic daily challenges.
- Improve visual effects and animations.
- Optimize loading and rendering performance.

### Phase 6 — Mobile and expansion

- Refine mobile controls.
- Test on actual mobile devices where available.
- Prepare Capacitor packaging.
- Add additional surfing destinations.
- Expand geographical data integration.

Do not prioritize authentication, payments, multiplayer, databases or leaderboards until the core surfing experience is genuinely enjoyable.

## 15. Visual quality assurance and acceptance criteria

Do not consider the initial implementation complete simply because the game runs.

Use GeoPeaks, True Surf and Virtual Surfing as quality benchmarks.

The initial playable version must satisfy the following:

- The ocean looks convincing even when gameplay is paused.
- The breaking wave has a genuinely hollow, surfable barrel.
- The surfer maintains believable contact with the water.
- Water does not look like plastic, glass or a solid blue mesh.
- Whitewater and spray appear naturally around breaking waves.
- The wave face has believable shape, scale and movement.
- The surfer's animations respond to board movement.
- The camera feels cinematic without disorienting the player.
- The environment feels like a recognizable tropical surfing destination.
- The player can freely explore the coastline.
- The player can select a starting position and enter gameplay.
- Real-world marine conditions meaningfully influence wave generation.
- Gameplay remains responsive at supported graphics settings.
- The player can complete a ride, wipe out and immediately try again.

Use browser screenshots and gameplay testing to evaluate each iteration.

Compare the results against reference imagery and identify the most noticeable visual deficiencies.

Iteratively improve:

- Wave geometry.
- Water materials.
- Lighting.
- Foam.
- Animations.
- Terrain.
- Camera movement.
- Surfing responsiveness.

Do not accept the first technically functional version as the finished product.

## 16. Development instructions

Act as a senior game developer, graphics engineer, geospatial engineer and product designer.

Build the actual working application, not merely a plan or mockup.

Start by inspecting the reference products and researching reusable implementations.

Make reasonable technical decisions independently.

Run the application in a browser, inspect screenshots, test gameplay and iteratively improve visual quality and performance.

Test the application at both desktop and mobile viewport sizes.

When browser automation is available, use it to verify actual rendered results and interactions.

Do not claim that features work unless they have been implemented and tested.

Maintain:

- SPEC.md — complete product specification.
- REFERENCES.md — research, datasets, assets and licenses.
- PROGRESS.md — implementation progress, known issues and next steps.
- README.md — setup, architecture and development instructions.

Maintain modular, readable code.

Document important assumptions and limitations, especially those involving wave physics, geographical accuracy, marine forecasts and performance.

When tradeoffs are necessary, prioritize:

1. Beautiful, convincing breaking waves.
2. Enjoyable surfing mechanics.
3. Immersive geographical exploration.
4. Smooth performance.
5. Real-world surf conditions.
6. Additional features.

## 17. First milestone

Deliver one exceptionally polished, fully playable surfing location: Cloud 9, Siargao.

The player should be able to:

1. Open the website without installing anything.
2. See a beautiful 3D representation of the Cloud 9 coastline.
3. Explore the coastline using a free-roaming camera.
4. View the latest available ocean conditions.
5. Select a starting point in the water.
6. Paddle toward an incoming wave.
7. Catch the wave.
8. Carve along its face.
9. Ride inside a realistic barrel.
10. Complete the ride or wipe out.
11. Immediately surf again.
12. Share the experience with a friend.

The result should feel like a legitimate, visually impressive surfing simulator rather than an experimental graphics demo.

Build one incredible surfing experience before attempting to build the entire world.

The long-term vision is a geographically grounded global surfing simulator that lets anyone explore and surf the world's coastlines directly from their browser or mobile device.

**GeoPeaks for the ocean. Surf anywhere in the world. Right now.**
