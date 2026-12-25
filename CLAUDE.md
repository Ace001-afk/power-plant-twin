# Power plant twin

Browser digital twin of a combined cycle gas plant. Plain HTML, CSS and JavaScript with Three.js r159 (UMD build from a CDN). No build step, no framework.

## Commands
- `npm start` serves the site on port 5173
- `npm run check` checks JavaScript syntax
- `node data/make-example.js` writes `data/example-day.csv` again
- `npm run model` rebuilds all GLB files with Blender (needs `blender` on the command line). `npm run model:gas`, `npm run model:steam`, `npm run model:boiler`, `npm run model:cooling`, `npm run model:yard`, `npm run model:supply`, `npm run model:water` and `npm run model:control` rebuild one

## Files
- `index.html`: page structure, loads the scripts in order
- `css/style.css`: all styles. Phone layout first (the 3D view sticks to the top), tablet from 760px, desktop from 1080px
- `js/simulation.js`: state `S` (`NORMAL` is the state at the start), `step(dt)`, the weather (`setAir()`, `cap()`, `most()`), the alarm and trip limits (`LIMIT`) and `rec`, the recording that is played back (null while the page simulates)
- `js/forecast.js`: early warning. `forecast()` follows a rising reading to its next limit, `followRecording()` and `ahead()` use it for a file, `followSimulation()` for the simulation, `S.early` holds the result, `span()` writes the time. No page code, so it can be tested in Node
- `js/cost.js`: cost of a fault. `findFaults()` finds the faults of a recording with the power that was not made and the gas that was not burned, `lossAt()` gives the loss up to a time, `lossFor()` the loss for a number of hours, `cost()` and `money()` turn it into an amount. `MONEY` holds currencies and example prices. No page code, so it can be tested in Node
- `js/service.js`: maintenance. `SERVICE` holds the made-up service data of every part, `plan()` sorts parts by what is due first, `wear()` says what the readings ask for. No page code, so it can be tested in Node
- `js/training.js`: training. `DRILLS` holds the six hidden faults with action, clue and limits, `ACTS` also the actions that never help, `drillStep(dt)` runs a fault and is called by `step()`, `act(k)` is what the player does at part `k`, `drillNotice()` the message. No page code, so it can be tested in Node
- `js/recording.js`: `readRecording()` reads a CSV file and finds alarms, trips, stops and starts in it. `COLUMNS` lists the sensors. No page code, so it can be tested in Node
- `js/playback.js`: `setTime()` fills `S` from the recording, play, timeline, next event, speed, and `useSource()`, which switches between simulation and recording
- `data/`: the example day, the script that makes it, and `README.md` with the columns and rules for files
- `js/panels.js`: area list, charts, trip limits, message over the 3D view (`notice`), short reading and colour of each area (`states`), event log, cost of a fault (`costPanel()`), maintenance (`servicePanel()`), `PARTS` (areas, texts, readings, camera views), `TOUR`
- `js/models.js`: `loadModel()` loads a GLB and sorts its meshes by object name, `gtPart()`, `stPart()`, `hrPart()`, `ctPart()`, `ydPart()`, `gsPart()`, `wtPart()` and `rmPart()` map Blender names to parts of the gas turbine, steam turbine, boiler, cooling towers, switchyard, gas supply, water area and control building
- `js/three-module.mjs`: hands the page's Three.js to the GLB loader (an ES module, fetched from the CDN only when a GLB exists)
- `js/scene.js`: `buildScene()`, all 3D geometry, camera, `tap()` (a tap on the plant chooses the area or part, `LAND` and `ALONG` say where they are), and `go(dt)`, which draws each frame
- `js/link.js`: link to a view. `viewLink()` writes what is shown into an address, `openLink()` reads it when the page opens or the part after the `#` changes. `camView()` in `js/scene.js` gives and sets the camera
- `js/main.js`: buttons, tour timer, main loop (calls `replay(dt)` with a recording, else `step(dt)`)
- `blender/gas-turbine.py`, `blender/steam-turbine.py`, `blender/boiler.py`, `blender/cooling-towers.py`, `blender/switchyard.py`, `blender/gas-supply.py`, `blender/water.py`, `blender/control-room.py`: build the models. The `.blend` files are the same models to open in Blender
- `blender/kit.py`: shared by the scripts: materials, mesh builder, generator, bearings, flanges, steel frames, handrails, fences, signs, valves and pipe supports (`pipework()`), paving, copies that share a mesh, baked shading and export. After a change here rebuild all models
- `models/`: GLB exports from Blender (both turbines, the boiler, the cooling towers, the switchyard, the gas supply, the water area and the control room). Names, position and export settings are in `models/README.md`
- `.github/workflows/pages.yml`: puts the site on GitHub Pages after every push to `main`. A new file or folder the page needs must be added to its copy step
- `archive/gas-turbine-hall.html`: first demo, one turbine hall in a single file

The scripts are classic scripts that share top-level names, so load order matters and names must be unique across files.

## Conventions
- 1 unit is about 1 m, simplified and not to scale. X runs along the shafts, +Z faces the default camera
- Gas turbine shaft: y 3, z 0. Steam turbine shaft: y 5.6, z -26
- Static parts go through `box`, `cyl`, `lie`, `beam` and `seg`, which batch into instanced meshes. Do not add hundreds of single meshes: it must run on phones
- `ghosts` controls materials that fade for X-ray or when the camera enters an area
- Gas turbine placeholders are grouped by part in `ph`. `useModel()` swaps each part found in the GLB and keeps the placeholder for the rest. The steam turbine works the same way with `useSteam()`, its keys in `ph` start with `st`. The boiler works the same way with `useBoiler()`, its keys start with `hr`, the cooling towers with `useTowers()`, keys `ct`, the switchyard with `useYard()`, keys `yd`, the gas supply with `useGas()`, keys `gs`, the water area with `useWater()`, keys `wt`, and the control building with `useRoom()`, keys `rm`
- The front wall of the boiler is its own part. It fades when the boiler is selected, the other walls only with X-ray. Tubes are drawn only when they can be seen and glow with the heat in the steam (`S.q`)
- `cooling-towers.glb` holds one tower and the two cooling water pumps. The page draws the tower twice and the pumps once. The front panel of the shells fades when the towers are selected (`ctCut`), the whole shell only with X-ray. Rain, vapour and flow slow down with the cooling flow (`S.cw`)
- Switchyard: each generator feeds its transformer through bus ducts, two bays bring the power to the busbar, two bays take it to the lines, and a small station transformer supplies the site. The page draws the live wires (`wire()` in `js/scene.js`, one mesh per source: `p1` gas turbine, `p2` steam turbine, `p` busbar and lines), so their ends must match the terminals in `blender/switchyard.py`. Only the transformer tanks fade, with X-ray
- Gas supply: gas flows from right to left through the inlet valve, two filters, two flow meters, a water bath heater and three pressure control lines. The page draws the amber gas pipes as one mesh (`gas()` in `js/scene.js`), also the coil inside the heater, so they must match the valves and flanges in `blender/gas-supply.py`. The filter and heater shells fade with X-ray. The fire tube in the heater glows with the load
- Water: the water runs in an S. Front row, right to left: raw water from the reservoir into two clarifiers. Middle row, left to right: clear water pumps and four sand filters. Back row, right to left: reverse osmosis, ion exchange, two pure water tanks, pumps to the boiler. A branch behind the clear water pumps tops up both cooling towers. The page draws the pipes (`wet()` in `js/scene.js`, one mesh per kind: `raw` grey, `clear` blue, `pure` light blue), the water surfaces and the reservoir, whose outline must match the bank in `blender/water.py`. The clarifier bridges turn (`turn`). Walls, vessels, tanks and the hall fade with X-ray. A material called `Water` becomes see-through. Raw and clear water follow the heat released, pure water follows the steam
- Control room: upstairs is the control room, downstairs equipment room, lobby and batteries. The front and the roof fade when the area is selected (`rmCut`), the walls and the view into the ground floor only with X-ray. The page draws all screens as one picture (`paint()` in `js/scene.js`), with the same readings, limits and messages as the panels, about twice a second and only while they can be seen. Their places must match the frames in `blender/control-room.py`. The light bar above the video wall is teal, or has the colour of the current message. The amber gas pipe passes right of the building, so nothing may stand there
- Pipes that cross a road or go to the second tower run under the ground
- Steam pipes end at the valves on the steam turbine table, so nothing crosses the casings when they open
- Parts marked `small` in Blender are drawn only while they are large enough on the screen, parts marked `inside` only when they can be seen (X-ray, open casings, boiler, cooling towers or control room selected). This keeps phones fast
- Look: dark gunmetal and brushed steel. Amber = fuel and selection, teal = healthy, blue = water, white = steam, red = fault only
- Status dots: teal, amber, red. Red never marks a normal reading, also not in charts
- Fault buttons sit with the trip limits. The message over the 3D view repeats them
- Text on the page is plain English, 13px or larger

## Behaviour to keep
- Bearing 2 fault: alarm at 9.3 mm/s, gas turbine trips at 14.7 mm/s, then steam falls and the steam turbine stops
- Cooling pump fault: pump 1 glows red, alarm at 120 mbar, steam turbine trips at 200 mbar, gas turbine keeps running
- The page always says where the readings come from: simulated, made-up example, or the name of the file. An opened file never leaves the browser
- With a recording, a sensor that is missing or silent shows "No data" (`rd()` in `js/panels.js`), never a made-up number. New readings must use `rd()` too. A stop is called a trip only when the trip limit was passed before
- With a recording, the state for a time comes from that time alone, so jumping back and forth always gives the same picture
- Early warning: followed are bearing 2 vibration, condenser pressure and bearing 2 temperature. A forecast uses only readings before the time shown, names only the next limit (first the alarm, then the trip), and is always a range, never one exact time. Without a clear rise there is none, nor in the first hour after a start or with a silent sensor. It is amber, red begins at the alarm limit
- Cost of a fault: sales lost less the gas that was not burned. With a recording it is measured: from the first alarm until every turbine that ran before is back and the output has stopped rising, against the average of the hour before. Times without readings are not counted, and without a gas flow the page says "No data" and gives the cost without the gas. A stop without an alarm is not counted. In the simulation a fault takes seconds, so the cost is worked out for a number of hours. Prices and hours are examples until the user changes them, the page says so, and they stay in the browser (`localStorage`). Amounts are rounded to three figures
- Weather: only the simulation has it. At 15 °C the plant is as rated (432 MW) and all numbers are as without weather. A change of the air must never look like a fault, so `setAir()` moves the condenser readings along. A recording counts as 15 °C, and nothing about the air is shown
- Maintenance: made-up service data, the page always says so, with an opened file also that it is not from the file. Dates count from the day shown. What the readings say comes before the plan: a trip puts the part first, red only while it must be checked before the next start
- Training: until the alarm limit is passed nothing may give the fault away: no warning, no colour, no event, and the message does not say whether a fault has started. Normal values stand beside the readings. Every area has an action, also those that never help. No early warning, cost, link or sliders during a training. Stop, a recording or a link ends it and the plant runs normally
- Gas pressure, boiler water level and transformer temperature are simulated only. With a recording they show "No data"
- Link to a view: whoever opens it sees the same source, time, area, cost, maintenance, X-ray, casings, load, air, camera, prices and hours. Everything stands after the `#`, so it is never sent to a server. A recording opened by a link stands still. A running fault starts again from the beginning. Prices from a link are shown as the link's prices and never replace the saved ones. An opened file cannot be in a link, the page says so. A training cannot either, the button is hidden. Values that make no sense are left out. Keep old links working: do not rename the keys of `PARTS` or the names in the address

## Status
The twin is a demo and complete. There is no real plant behind it, so no live connection is planned. If that changes, let new readings fill `S` the way `setTime()` does. The alarm and trip limits are examples until a plant engineer has checked them
