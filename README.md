<div align="center">

# 🏍️ Nepal Ride

**Ride six real-world motorcycles from the old gallis of Kathmandu to the high road to Manang, in first person, in your browser.**

[**▶ Play it now**](https://games-sujan.netlify.app)

![Three.js](https://img.shields.io/badge/Three.js-0.170-000000?logo=threedotjs)
![JavaScript](https://img.shields.io/badge/JavaScript-ES_modules-f7df1e?logo=javascript&logoColor=black)
![No build step](https://img.shields.io/badge/build_step-none-2ea44f)
![Map data](https://img.shields.io/badge/map-OpenStreetMap-7ebc6f?logo=openstreetmap&logoColor=white)

<img src="docs/pass.jpg" alt="Riding a Himalayan 450 on the climb to Nagdhunga pass as a painted truck comes the other way" width="100%">

</div>

## About

Nepal Ride is about the feeling of travelling by bike: squeezing through Asan, climbing to Nagdhunga behind painted trucks, and following a dirt road under Annapurna. The Kathmandu and Manang roads come from real map and height data. The bikes, buildings, people and traffic are modelled in code, with no 3D model files.

## Screenshots

| | |
|:---:|:---:|
| <img src="docs/asan.jpg" alt="Classic 350 in the streets of Asan"><br>**Asan**, Classic 350, morning | <img src="docs/swayambhu.jpg" alt="Hunter 350 on the Ring Road at sunset"><br>**Swayambhu**, Hunter 350, evening |
| <img src="docs/manang.jpg" alt="Himalayan 450 on the dirt road near Pisang"><br>**Pisang**, Himalayan 450, day | <img src="docs/mustang.jpg" alt="Xpulse 200 on a long dusty straight"><br>**Mustang valley**, Xpulse 200 4V, day |
| <img src="docs/highway.jpg" alt="Continental GT 650 on the highway at Naubise"><br>**Naubise**, Continental GT 650, evening | <img src="docs/kalanki.jpg" alt="Duke 250 at Kalanki at night"><br>**Kalanki**, Duke 250, night |
| <img src="docs/pines.jpg" alt="Continental GT 650 on a cracked road through tall pines"><br>**Pine road**, Continental GT 650, evening | <img src="docs/asan-night.jpg" alt="Hunter 350 under the street lamps of Asan at night"><br>**Asan**, Hunter 350, night |

## The bikes

| Bike | Engine | Power | Torque | Weight | Character |
|---|---|---|---|---|---|
| Royal Enfield Hunter 350 | 349 cc | 20.2 bhp | 27 Nm | 181 kg | Low, relaxed, made for gallis |
| Royal Enfield Classic 350 | 349 cc | 20.2 bhp | 27 Nm | 195 kg | Slow-revving and thumpy |
| Hero Xpulse 200 4V | 199.6 cc | 18.9 bhp | 17.35 Nm | 158 kg | Light and tall, happiest off the tarmac |
| Royal Enfield Himalayan 450 | 452 cc | 39.5 bhp | 40 Nm | 196 kg | Strong pull for the climbs |
| KTM Duke 250 | 249 cc | 30.6 bhp | 25 Nm | 163 kg | Sharp, and quick to rev |
| Royal Enfield Continental GT 650 | 648 cc | 47 bhp | 52 Nm | 211 kg | Café racer twin for the open highway |

Each has its own handlebar, working instruments, mirrors, paint choices, gearing, suspension and engine sound.

## Where you can ride

- **Kathmandu to the Prithvi Highway:** Asan, Basantapur, Swayambhu, Kalanki, Nagdhunga pass and Naubise.
- **The Manang road, Annapurna:** about 30 km through Chame, Pisang and Braka. A few gaps in the survey are filled in by hand.
- **Pine road:** a worn tar road through tall pines, past rock walls and above a river. Invented.
- **Off-road trails:** Mustang valley, with red cliffs and a river canyon, and Forest hills, with jumps and streams. These two are invented.

Every place can be ridden in the morning, day, evening or night.

## Features

**Riding**
- Ignition key, starter button and engine kill switch that turn, press and click on the bike
- Manual gears with neutral, clutch and engine stalling, or automatic if you prefer
- Suspension that reacts to speed bumps, potholes, kerbs and rough ground, differently on each bike
- Grip that changes on tarmac, gravel, mud and sand, so you can slide or fall
- Working mirrors, speedometer, rev counter, gear display and turn directions

**World**
- Traffic, pedestrians, zebra crossings, shops, temples, stone villages and prayer flags
- Soft shadows, puddle reflections, and light passing through leaves and cloth
- Rough, worn and damp surfaces, drifting dust, and a colour look for each time of day
- Engine, gear and clutch sounds

## Controls

| Key | Action |
|---|---|
| `I` | Ignition key on / off |
| `B` | Starter |
| `K` | Engine kill switch |
| `W` / `↑` | Throttle (hold `Shift` for part throttle) |
| `S` / `↓` | Brake, then roll back |
| `A` `D` / `←` `→` | Steer and lean |
| `Space` | Rear brake |
| `E` / `Q` | Gear up / gear down |
| `M` | Manual or automatic gears |
| `F` | Cruise along the main road or trail |
| Mouse drag / `V` | Look around / look back |
| `H` / `L` | Horn / headlight |
| `T` / `N` | Change time of day / sound on or off |
| `R` | Put the bike back on the road |
| `P` / `Esc` | Pause |

Touch buttons appear on phones and tablets.

**Game controller:** left stick steers, right trigger is throttle, left trigger is brake, and the right and left shoulder buttons shift up and down.

> **First ride:** turn the key with `I` and press `B` to start the engine. You are in neutral: press `E` for first gear, then `W`. If the engine stalls, press `Q` down to first or neutral, then `B` to restart.

## Run it on your computer

You need [Node.js](https://nodejs.org) and an internet connection, because Three.js and the fonts load from the web. There is nothing to install or build.

```bash
git clone https://github.com/SujanShrestha33/nepal-ride.git
cd nepal-ride
node serve.mjs
```

Then open <http://localhost:5178>.

To host it, upload the contents of `game/` to any static host. `studio.html`, a close-up bike viewer for development, can be left out.

## Project layout

```text
game/                 The whole game
  main.js             Game loop, riding physics, camera and menus
  world.js            Roads, buildings and terrain
  trail.js            The pine road and the two off-road trails
  wild.js             Pines, ferns, rock walls, boulders and sunbeams
  village.js          Hill villages (terrace.js: farm terraces)
  specs.js            Bike data and paint colours
  bikes.js, hunter.js, classic.js, xpulse.js, himalayan.js, duke.js, gt.js
                      Bike models
  lock.js             Ignition key, kill switch and starter
  tall.js             Parts the Himalayan and Xpulse share (mirrors, screens, tank top)
  fall.js             Coming off the bike
  meters.js           Instruments (mirrors.js: mirrors)
  rider.js, hand.js   Rider's arms and hands
  traffic.js, vehicles.js, people.js
                      Traffic and pedestrians
  light.js, photo.js  Lighting, reflections and surface materials
  city.js, shops.js    Street lamps at night and shop fronts
  audio.js            Sounds
  world.json, manang.json
                      Processed map data
  img/                Textures and sky
tools/                Scripts that download and build the map and textures
  photos/             Original surface photographs
docs/                 Screenshots
serve.mjs             Small local server
```

<details>
<summary><b>Rebuilding or changing the maps</b></summary>

<br>

- Raw map downloads go in `tools/raw/`, which is not in this repository, so fetch them first.
- `python tools/fetch_data.py`, then `node tools/build_world.mjs`, makes `game/world.json`.
- `python tools/fetch_manang.py`, then `node tools/build_manang.mjs`, makes `game/manang.json`.
- For a new Kathmandu-side route, change `WAYPOINTS`, `CITY` and `CORRIDOR` in `fetch_data.py`, plus the area constants in `build_world.mjs`.
- To change a trail, edit `path`, `bumps`, `crags`, `gorge` and `pal` in `game/trail.js`.
- `tools/trail.mjs`, `tools/overlap.mjs` and `tools/slopes.mjs` check trails, ground covering roads, and road grades.

</details>

## Licence

Code: [MIT](LICENSE). Map data and photographs have their own licences: see [DATA-LICENSE.md](DATA-LICENSE.md).

## Credits

- **Roads, buildings and place names:** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database License (ODbL)
- **Heights:** [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/)
- **Surface photographs and sky:** [Poly Haven](https://polyhaven.com) (CC0)
- **3D engine:** [Three.js](https://threejs.org) (MIT)

This is a fan project. It is not affiliated with or endorsed by Royal Enfield, Hero, KTM or any other maker. Bike names belong to their owners.

<div align="center">

**Made in Nepal 🇳🇵 Ride safe.**

</div>
