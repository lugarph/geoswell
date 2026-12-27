# References and attribution

## Design and mechanics

- [GeoPeaks](https://play.geopeaks.com/) and its [official guide](https://geopeaks.com/en/game/) informed direct browser entry, geographic selection, simple key bindings, camera controls, touch interaction and quality tiers.
- [True Surf](https://play.google.com/store/apps/details?id=com.trueaxis.truesurf) informed contextual touch controls, timing, pressure through turns and the use of modeled conditions.
- [Virtual Surfing](https://store.steampowered.com/app/993340/Virtual_Surfing/) informed camera distance and the visual scale of a hollow wave. [Cloud 9 surf photography](https://www.ksboardriders.com/blogs/news/surfing-in-siargaos-cloud-9) informed the crouched silhouette and translucent lip.
- GeoSwell uses its own board, coastal structures, palms, ride animation and wave geometry. The rider and environment assets are credited below.

## Location selector and Bali

- The globe uses [NASA Earth Observatory, Blue Marble Next Generation with topography and bathymetry](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/), imagery by Reto Stöckli, NASA Earth Observatory. The [July 2004 composite](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x5400x2700.jpg) was downsampled to a 4096 × 2048 WebP. For closer views, the shader blends a 1440 × 1440 WebP tile covering 110–134° E, 1–25° N from the [higher-resolution July 2004 composite](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x21600x10800.jpg). Color grading, atmosphere, star field and labels are rendered separately. [NASA media guidance](https://www.nasa.gov/nasa-brand-center/images-and-media/).
- [Google Maps](https://www.google.com/maps) supplies the regional and local satellite views in a Google-hosted iframe with its own imagery credits. The regional overview uses GeoSwell buttons positioned in Web Mercator at the shared map centre and zoom. The zoomed local embed uses Google's native place marker. The site does not copy or host Google tiles. The spot thumbnails are GeoSwell screenshots from [spot-covers.mjs](scripts/spot-covers.mjs).
- [Surf Indonesia’s Seminyak Beach guide](https://www.surfindonesia.com/bali-surf-spots/seminyak-beach/) informed the beach break and sand profile. The game origin is a chosen point off the mapped shore near Seminyak Beach. The terrain, simulated swell and beach furniture are approximate.
- [Seminyak coast](public/seminyak-coast.png) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), released under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). [Bake script](scripts/seminyak.py) uses ways 1301634188, 542947833 and 542947832. The northern OSM extract bounds are 115.147,-8.701,115.161,-8.678 and southern bounds are 115.157,-8.715,115.164,-8.695. The [Bali elevation grid](public/seminyak-land.png) uses the same Mapzen Terrarium sources and USGS/NOAA credits listed below.

## Data and imagery shipped

- [Rider](public/rider.glb) is built by [scripts/rider.py](scripts/rider.py) from the [MakeHuman base mesh](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj), young adult and muscle targets and [skinning weights](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/rigs/default_weights.mhw), with the young male skins, brown eyes, short01 hair, eyebrow009 and eyelashes01 from the [MakeHuman system assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html). All of it was released under CC0 by Data Collection AB, Joel Palmius and Jonas Hauquier. The game uses a reduced 15-joint rig. The wetsuit is cut from the body mesh and painted in [src/surfer/look.ts](src/surfer/look.ts).
- [Rock Face 03](https://polyhaven.com/a/rock_face_03), [Coast Sand 01](https://polyhaven.com/a/coast_sand_01), [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock) and [Weathered Brown Planks](https://polyhaven.com/a/weathered_brown_planks) supply the local color and normal maps. [Island Tree 01](https://polyhaven.com/a/island_tree_01) was rendered to a cutout for the instanced canopy. All five are from [Poly Haven under CC0](https://polyhaven.com/license).

- Coastline and boardwalk © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The derived database files [coast.png](public/coast.png) and [pier.json](src/terrain/pier.json) are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Retain attribution and share adapted databases under ODbL when distributing. The [bake script](scripts/coast.py) describes the transformation. The OSM map API extract used bounds 126.149,9.798,126.18,9.83 on 2026-12-18 local time. The break is node 5251355122, viewpoint 3393578886, walkway ways 1223994870 and 233593879, coast ways 332263977 and 436976729. OSM is community mapped and has varying precision. The two-metre raster spacing is a sampling choice.
- Elevation in [land.png](public/land.png) was derived from [Mapzen Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) via Terrarium zoom 11. [Provider notices](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) cover SRTM and GMTED2010 terrain courtesy of the U.S. Geological Survey and global ETOPO1 by NOAA. These global sources are available for public use. Input samples near Siargao are approximately 75 m apart. We interpolated onto a 40 m grid, clipped heights to 0–255 m and combined them with the separate shore mask at runtime. Beach slope, tower dimensions, tree positions and offshore channel are artistic estimates.
- [Kloofendal 48d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) from Poly Haven, [CC0](https://polyhaven.com/license). The upper hemisphere of the tone-mapped JPG was downsampled to a 6144 × 1536 WebP and graded in GLSL. It provides clouds and reflected light. This is a lighting reference from another region.
- [water.png](public/water.png) contains generated wave gradients, multiscale noise and warped cellular foam. The generator is [surface.py](scripts/surface.py). No third-party water texture is needed.

## Marine data

[Open-Meteo Marine](https://open-meteo.com/en/docs/marine-weather-api) and [Weather Forecast](https://open-meteo.com/en/docs) provide the values used here. Forecast data is credited under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). GeoSwell combines, rescales and limits readings for play. The model selector is best match. Contributors can include Météo-France MFWAM and SMOC, generated using E.U. Copernicus Marine Service Information ([waves](https://doi.org/10.48670/moi-00017), [currents](https://doi.org/10.48670/moi-00016)), ECMWF, NOAA NCEP and DWD. See the [source licenses](https://open-meteo.com/en/licence).

The hosted free service has [noncommercial terms](https://open-meteo.com/en/terms). Its stated thresholds are fewer than 600 calls per minute, 5,000 per hour and 10,000 per day. Check the current accounting for multiple variables, data providers and cumulative usage before release. A commercial rollout needs an appropriate service agreement or another compatible source. Use a server-side cache for a large deployment and keep paid credentials off the client. This project uses a 15-minute browser cache. The public Vercel demo uses these endpoints directly from the browser.

## Technical comparisons

| Candidate | Assessment and choice |
|---|---|
| [Three.js Water](https://threejs.org/docs/pages/Water.html), Water2, BufferGeometryUtils | MIT. The reflection passes suit relatively flat planes. Extra scene renders are expensive on phones and a plane cannot represent a folded face. Use Three.js geometry, merging, instancing and rendering with a custom sky lookup and analytic profile. |
| [SeedOcean](https://github.com/reed-soul/SeedOcean) and [pySurf](https://github.com/sean-bowman/pySurf) | Spectral oceans add valuable far-field detail. A folded free surface is more useful at the breaking point. WebGPU-oriented FFT and offline numerical solvers introduce compute and portability costs. Research only. No implementation or license dependency imported. |
| [Rapier](https://rapier.rs/) | Apache 2.0. Strong rigid-body contacts, but a moving curling surface would still need custom contact queries. The local board solver avoids a separate WASM runtime. |
| [Martini](https://github.com/mapbox/martini), [Proj4js](https://github.com/proj4js/proj4js) | ISC and MIT respectively. Useful for streaming large worlds and multiple projections. Two fixed grids and a tangent-plane transform have a smaller runtime footprint for one break. |
| [Three.js skeleton and animation tools](https://threejs.org/docs/pages/Skeleton.html), [camera-controls](https://github.com/yomotsu/camera-controls), [NippleJS](https://github.com/yoannmoinet/nipplejs) | Evaluated joint animation, damped orbits and virtual sticks. GeoSwell uses the MakeHuman-derived skeleton with a procedural two-bone leg solve, animated arms and pointer capture. |
| [stats.js](https://github.com/mrdoob/stats.js) | MIT. Useful in development. Counting animation callbacks gives a lightweight in-game estimate. GPU profiling still needs device tools. |
| [Copernicus GLO-30](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf), [GEBCO](https://www.gebco.net/data-products-gridded-bathymetry-data) | A 30 m DEM could improve the land. A 15 arc-second global seafloor grid is hundreds of metres across per cell. Neither resolves Cloud 9's ledge. No survey-grade local bathymetry or licensed local orthophoto was integrated. |

## Dependencies

Three.js, React, React DOM and Scheduler are MIT. Lucide React includes ISC and MIT notices. Manrope and Inter use SIL OFL 1.1 through Fontsource. License texts accompany the browser build in [NOTICES.txt](public/NOTICES.txt). Vite and Prettier are MIT. TypeScript and Playwright are Apache 2.0. Version pins and transitive packages are in package-lock.json.

## Additional playable breaks

The [terrain baker](scripts/breaks.py) uses [OpenStreetMap](https://www.openstreetmap.org/copyright) coastlines and the Mapzen Terrain Tiles source above. All additional `public/{id}-coast.png` databases are © OpenStreetMap contributors and available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The `public/{id}-land.png` heights include global SRTM and GMTED2010 and US 3DEP courtesy of USGS, ETOPO1 by NOAA, and European terrain made using EU-funded Copernicus EU-DEM layers. Australian terrain data © Commonwealth of Australia (Geoscience Australia) 2017. See [Mapzen attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Tahiti uses zoom 13 terrain sampled on a 20 m grid with 6 m per grayscale level for the mountain range. Others use 1 m per level.

To regenerate, save these [OSM map API](https://wiki.openstreetmap.org/wiki/API_v0.6#Retrieving_map_data_by_bounding_box:_GET_/api/0.6/map) extracts as `{id}.osm` in one folder. The final column links to the references for choosing each area. The simulated origins are points in the water selected with the local coastline, at least 110 m from shore. Exact lineup positions, reef depths, visible structures and wave parameters are estimates.

| ID | West, south, east, north | Setting |
|---|---|---|
| uluwatu | 115.073,-8.827,115.099,-8.797 | [Uluwatu](https://en.wikipedia.org/wiki/Uluwatu,_Bali) near Suluban Beach |
| waikiki | -157.85,21.259,-157.816,21.279 | [Waikiki’s Canoes area](https://thewindow.surf/breaks/canoes) |
| pipeline | -158.068,21.651,-158.037,21.682 | [Banzai Pipeline](https://mapcarta.com/26951020) off ʻEhukai |
| teahupoo | -149.27,-17.88,-149.232,-17.846 | [Teahupo’o](https://www.wavesafari.com/teahupoo/) at the mapped reef |
| nazare | -9.107,39.595,-9.068,39.627 | [Praia do Norte](https://en.wikipedia.org/wiki/Praia_do_Norte_%28Nazar%C3%A9%29) north of the mapped lighthouse |
| mavericks | -122.524,37.483,-122.481,37.513 | [USGS field guide to Pillar Point and Mavericks](https://pubs.usgs.gov/gip/2006/16/gip-16_peninsula.pdf#page=29) · offshore reef |
| guiuan | 125.752,10.93,125.832,11.003 | [ABCD Beach on Calicoan Island](https://www.wavesafari.com/calicoan-island/) |
| sanjuan | 120.302,16.638,120.333,16.673 | [Urbiztondo, La Union](https://launion.gov.ph/wp-content/uploads/2024/02/2023_TAs.pdf#page=21) |
| sabang | 121.542,15.739,121.587,15.788 | [Sabang Beach, Baler](https://mapcarta.com/W200248088) |
| elnido | 119.436,11.33,119.485,11.372 | [Duli Beach, El Nido](https://mapcarta.com/W1217360553) |
| longbeach | 119.22,10.515,119.34,10.65 | [Long Beach, San Vicente](https://tieza.gov.ph/flagship-tez-project-2/san-vicente-palawan/) in the Alimanguan section |
| bondi | 151.268,-33.905,151.288,-33.885 | [Bondi Beach](https://www.surfline.com/surf-report/bondi-beach/5842041f4e65fad6a7708bf8/spot-guide) in Sydney |
| esperance | 121.847,-33.91,121.902,-33.865 | [West Beach](https://www.visitesperance.com/west-beach) near Esperance |
| unstad | 13.52,68.25,13.63,68.29 | [Unstad](https://www.surf-forecast.com/breaks/Unstad) in Lofoten, a [left-hander](https://nordnorge.com/en/aktivitet/surf-the-waves-in-unstad-lofoten/) |

The house positions, sizes and directions in [unstad.json](src/terrain/unstad.json) come from the same extract and are also © OpenStreetMap contributors under ODbL 1.0. Colors, windows, lamps, fish racks and boulders are invented. The aurora in [NightSky.ts](src/rendering/NightSky.ts) is an original procedural effect, not a forecast.

## Australian viewpoints

[Bondi Icebergs](https://www.nsw.gov.au/visiting-and-exploring-nsw/locations-and-attractions/bondi-icebergs) and [Waverley Council’s pool guide](https://www.waverley.nsw.gov.au/explore-waverley/our-beaches-and-ocean-pools/our-ocean-pools) informed the main lap pool and smaller pool. Positions and orientations approximate OpenStreetMap ways [354264855](https://www.openstreetmap.org/way/354264855), [450313561](https://www.openstreetmap.org/way/450313561) and [173244796](https://www.openstreetmap.org/way/173244796) in the Bondi extract. The coordinate data in [Australia.ts](src/terrain/Australia.ts) is © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The clubhouse, balconies, promenade, flags and sandstone layers are modeled approximations.

The [Esperance Visitor Centre’s West Beach guide](https://www.visitesperance.com/west-beach) informed the inshore lagoon and reef appearance. The shallow sand, individual rock locations, depth profile, water clarity and light patterns are procedural. They do not represent a depth survey or live visibility measurements.

## Coastal views and photo references

The 14 additional viewpoints use [original 3D models](src/terrain/Landmarks.ts) and [local camera and color settings](src/locations/coasts.ts). Photo and video previews guided the appearance. Google satellite views at each break helped check the shape of bays, reefs, channels and settlement patterns. Seminyak and Pipeline had some cloud cover. The terrain grids come from the OpenStreetMap and Mapzen sources above. No satellite tiles, reference photos or third-party footage are included in the game.

Each scene depicts a representative view. Water palettes, reef shapes, individual buildings, boats, towers, light and vegetation are modeled estimates. The imagery spans multiple years. These scenes do not establish present-day conditions or locations for navigation.

| Break | Image reference | Satellite reference |
|---|---|---|
| Cloud 9 | [Project LUPAD](https://www.projectlupad.com/cloud-9-surfing-in-siargao/) | [Google satellite view](https://www.google.com/maps/@?api=1&map_action=map&center=9.814%2C126.167&zoom=15&basemap=satellite) |
| Seminyak | [La Plancha, Virgin Australia](https://www.virginaustralia.com/au/en/destinations/bali/things-to-do/best-beach-clubs-in-bali/) | [Google satellite view](https://www.google.com/maps/@?api=1&map_action=map&center=-8.6915%2C115.1554&zoom=15&basemap=satellite) |
| Uluwatu | [Suluban drone view](https://www.youtube.com/watch?v=x_tKrR7LKuU) | [Google satellite view](https://www.google.com/maps/@?api=1&map_action=map&center=-8.8143%2C115.0864&zoom=15&basemap=satellite) |
| Waikiki | [Historic Hotels of America](https://www.historichotels.org/us/hotels-resorts/the-royal-hawaiian-a-luxury-collection-resort/) | [Google satellite view](https://www.google.com/maps/@?api=1&map_action=map&center=21.2732%2C-157.8286&zoom=15&basemap=satellite) |
| Pipeline | [Honolulu Civil Beat](https://www.civilbeat.org/2024/06/shootz-memorial-for-a-waterman-and-other-seaside-scenes/) | [Google satellite view](https://www.google.com/maps/@?api=1&map_action=map&center=21.66555%2C-158.0534&zoom=15&basemap=satellite) |
| Teahupo’o | [Tahiti aerial footage preview](https://www.tahitistockfootage.com/stock-video/aerial-view-by-drone-teahupoo-surf-judges-tower-on-the-barrier-reef-4k-uhd-20607) | [Google satellite view](https://www.google.com/maps/@?api=1&map_action=map&center=-17.86673%2C-149.2537&zoom=14&basemap=satellite) |
| Nazaré | [Nazaré Qualifica](https://www.nazarequalifica.pt/en/praia-norte/forte) | [Google satellite view](https://www.google.com/maps/@?api=1&map_action=map&center=39.607%2C-9.0883&zoom=15&basemap=satellite) |
| Mavericks | [USGS Half Moon Bay seafloor maps](https://pubs.usgs.gov/of/2014/1214/) | [Pillar Point shoreline](https://www.openstreetmap.org/#map=15/37.4914/-122.5007) |
| Guiuan | [Calicoan photo report](https://www.waivio.com/%40yzamazing/chasing-waves-at-calicoan-guiuan) | [Google satellite view](https://www.google.com/maps/@?api=1&map_action=map&center=10.9487%2C125.83735&zoom=15&basemap=satellite) |
| San Juan | [The Pinoy Traveler](https://www.thepinoytraveler.com/2018/05/charlies-hangar-surf-hostel-in-san-juan.html) | [Google satellite view](https://www.google.com/maps/@?api=1&map_action=map&center=16.657%2C120.3175&zoom=15&basemap=satellite) |
| Sabang Beach | [Sabang Beach video preview](https://www.youtube.com/watch?v=N33-4MiaSVM) | [Google satellite view](https://www.google.com/maps/@?api=1&map_action=map&center=15.7629%2C121.5697&zoom=15&basemap=satellite) |
| El Nido | [El Nido Adventure](https://www.elnidoadventure.com/single-post/duli-beach-el-nido-a-guide-to-one-of-the-most-beautiful-beach-in-el-nido-and-a-surfing-spot) | [Google satellite view](https://www.google.com/maps/@?api=1&map_action=map&center=11.353%2C119.461&zoom=15&basemap=satellite) |
| Long Beach | [Finding Beyond](https://findingbeyond.com/long-beach-san-vicente-palawan/) | [Google satellite view](https://www.google.com/maps/@?api=1&map_action=map&center=10.606%2C119.322&zoom=15&basemap=satellite) |

Selected OSM anchors include the Single Fin terraces (node 3705035338), Royal Hawaiian (way 61759072), ʻEhukai lifeguard post (node 14129977165), São Miguel Arcanjo fort outline (way 463431490), Charlie’s Hangar site (way 965965166), Nalu Surf Camp (node 11878315995), Duli Beach Resort (way 1590538688) and La Plancha (node 3066504239). Derived coordinates in the site models are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The offshore judging tower, individual beach stalls and boats use illustrative positions.

## Wave motion references

These clips guided the shape, timing and spray in the 13 regular breaks. The game generates the waves procedurally. The parameters are visual estimates for gameplay, and the clips show individual swells and tides. The distant views at Long Beach and Duli Beach mainly show how the lines of foam move.

| Break | Footage reviewed | Motion used in the game |
| --- | --- | --- |
| Pipeline | [Barrel and exit, 0:40](https://www.youtube.com/watch?v=I-jI6_AYPc8&t=40s) · [Pipeline Masters](https://www.youtube.com/watch?v=0rs_tZ-sS-o&t=2s) | A fast, rounded opening with a narrow falling curtain and mist blowing out of the tube. |
| Teahupo’o | [Tahiti Stock Footage, 0:14–0:22](https://tahitistockfootage.com/stock-video/teahupoo-massive-wave-breaking-with-surfer-25330) | A thick slab launches farther out, leaving a wide hollow before a heavy impact. |
| Cloud 9 | [Siargao, 2:25](https://www.youtube.com/watch?v=I0jNG4Ihk8o&t=145s) | A compact, steep peak with a quick pitching lip. |
| Uluwatu | [Bali, 1:48](https://www.youtube.com/watch?v=OKUNTc99aoE&t=108s) | The long shoulder peels through alternating open and hollow sections. |
| Seminyak | [Double Six, 0:31](https://www.youtube.com/watch?v=JwglPQyNhp8&t=31s) | The crest crumbles in patches down the face. |
| Waikiki | [Longboarding, 3:10](https://www.youtube.com/watch?v=XahkIFaVEik&t=190s) | A low, slow spill leaves a long open shoulder. |
| Guiuan | [Calicoan, 1:20](https://www.youtube.com/watch?v=igIuqL3wSu8&t=80s) | A short shoulder pitches and the foam follows quickly. |
| San Juan | [Urbiztondo, 0:11](https://www.youtube.com/watch?v=s8l4zFAQYBY&t=11s) · [Shorebreak, 0:25](https://www.youtube.com/watch?v=JW59ItjoWgI&t=25s) | Short sections fold into shallow bands of foam. |
| Sabang Beach | [Baler, opening sequence](https://www.youtube.com/watch?v=0joI6Z5EitE) | A gentle line spills progressively. |
| El Nido | [Duli Beach, 3:50](https://www.youtube.com/watch?v=EhqrJjICQDk&t=230s) | Uneven peaks break in patches along the sandbar. |
| Long Beach | [Alimanguan, 3:30](https://www.youtube.com/watch?v=w-lZGmu02_0&t=210s) | Broad, low lines roll shoreward. |
| Bondi | [Bondi Beach, 2:25](https://www.youtube.com/watch?v=dnROvESUXPY&t=145s) | Punchy peaks fold over in short, staggered sections. |
| Esperance | [West Beach, 0:18](https://www.youtube.com/watch?v=2M9Z0HZUNyk&t=18s) · [Whitewater, 0:12](https://www.youtube.com/watch?v=D3KdJGlL0I0&t=12s) | Isolated steep peaks send a strong front of whitewater toward shore. |
