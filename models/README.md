# Models

Put GLB files exported from Blender here. The page looks for `gas-turbine.glb`, `steam-turbine.glb`, `boiler.glb`, `cooling-towers.glb`, `switchyard.glb`, `gas-supply.glb`, `water.glb` and `control-room.glb` when it opens. If a file is missing or broken, the placeholder shapes stay and the browser console says why.

Each file is built by the script with the same name in `blender/`. To change a model, do one of these:

- Edit the script and run `npm run model:gas`, `npm run model:steam`, `npm run model:boiler`, `npm run model:cooling`, `npm run model:yard`, `npm run model:supply`, `npm run model:water` or `npm run model:control` (`npm run model` does all). It needs Blender on the command line as `blender`. This also rewrites the `.blend` file.
- Open the `.blend` file in Blender, edit it and export with the settings below. Running the script later overwrites such edits.

## Object names in `gas-turbine.glb`

Use these as object names in Blender's outliner (mesh and material names do not matter). Capitals, spaces, dots, underscores and `.001` endings are ignored. Children of a named empty count as that part.

| Object name | X-ray | Open turbines | Bearing fault |
|---|---|---|---|
| `Upper casing` | fades | lifts | |
| `Lower casing` | fades | stays | |
| `Combustor cans`, or one object per can | fades | cans above the shaft lift | |
| `Combustor cans upper` and `Combustor cans lower`, instead of the one above | fades | upper cans lift | |
| `Generator casing` | fades | lifts whole | |
| `Generator casing upper` and `Generator casing lower`, instead of the one above | fades | upper half lifts | |
| `Shaft with blades` | stays solid | stays, turns | shakes |
| `Generator rotor` | stays solid | stays, turns | shakes |
| `Bearing 1` | stays solid | stays | |
| `Bearing 2` | stays solid | stays | glows red |
| `Intake duct`, `Exhaust duct`, `Exciter`, `Base frame` (supports and bearing stands) | stays solid | stays | |

## Object names in `steam-turbine.glb`

| Object name | X-ray | Open turbines |
|---|---|---|
| `LP casing upper`, `HP casing upper`, `Generator casing upper` | fades | lifts |
| `LP casing lower`, `HP casing lower`, `Generator casing lower` | fades | stays |
| `Crossover pipe` | fades | lifts |
| `Shaft with blades`, `Generator rotor` | stays solid | stays, turns |
| `Bearing 1` to `Bearing 5` | stays solid | stays |
| `Steam valves`, `Condenser`, `Exciter`, `Base frame` (supports, railing, stairs) | stays solid | stays |

LP is the low pressure turbine. HP is the casing that holds the high and intermediate pressure turbines.

## Object names in `boiler.glb`

| Object name | Boiler selected | X-ray |
|---|---|---|
| `Casing front` | fades | fades |
| `Casing back`, `Casing roof and floor`, `Inlet duct`, `Outlet duct` | stays solid | fades |
| `Superheater`, `Preheater` and other tube groups (names with `tubes`, `evaporator` or `economiser`) | appears | appears |
| `Drums`, `Boiler pipes`, `Feed pumps`, `Steel frame`, `Stack` | stays solid | stays solid |

- Without a `Casing front` the whole casing fades when the boiler is selected.
- A material whose name ends in `tubes` glows in its own colour with the heat in the steam.

## Object names in `cooling-towers.glb`

The file holds one tower and the pump station. The page draws the tower twice and the pumps once, beside the first tower.

| Object name | Cooling towers selected | X-ray | Cooling pump fault |
|---|---|---|---|
| `Tower front shell` | fades | fades | |
| `Tower shell` | stays solid | fades | |
| `Tower fill`, `Tower spray pipes`, `Tower drift eliminators` | appears | appears | |
| `Tower columns`, `Tower basin`, `Tower pipes`, `Tower stairs`, `Tower ladder` | stays solid | stays solid | |
| `Cooling water pump 1` | stays solid | stays solid | glows red |
| `Cooling water pump 2`, `Cooling water pump base` | stays solid | stays solid | |

- The page adds the water in the basin, the rain, the vapour and the pipes with moving flow.

## Object names in `switchyard.glb`

| Object name | X-ray |
|---|---|
| `Transformer 1 tank`, `Transformer 2 tank` | fades |
| `Transformer 1 core`, `Transformer 2 core` (custom property `inside` = true) | appears |
| Other names with `Transformer 1` or `Transformer 2` (radiators, bushings, pits) | stays solid |
| `Bus ducts`, `Busbar`, `Bay ...`, `Gantry ...`, `Pylon ...`, `Earth wires`, `Station transformer`, `Relay house`, `Yard ground`, `Yard trench covers`, `Yard signs`, `Yard fence` | stays solid |

- Both transformers count as one part, and so do all bays, all gantries and all pylons. Export them together.
- The page adds the live wires. They get darker when their turbine makes less power.
- The bays, gantries, pylons and transformers are copies that share one mesh, so a change to one changes all of them.

## Object names in `gas-supply.glb`

| Object name | X-ray |
|---|---|
| `Gas filter shells`, `Gas heater shell` | fades |
| `Gas filter cartridges`, `Gas heater coil` (custom property `inside` = true) | appears |
| Other names with `Gas filter` or `Gas heater` (fittings, platform, railing) | stays solid |
| `Gas flow meters`, `Gas valves`, `Gas pipe supports`, `Gas skid frames`, `Gas vent stack`, `Gas analyser house`, `Gas station ground`, `Gas station signs`, `Gas station fence` | stays solid |

- A material with the name `Fire tube` glows while the gas turbine runs.
- The page adds the gas pipes, also the coil inside the heater. They get darker when the gas turbine burns less gas.

## Object names in `water.glb`

| Object name | X-ray |
|---|---|
| `Clarifier walls`, `Sand filter shells`, `Ion exchanger shells`, `Water hall shell`, `Pure water tank shells` | fades |
| `Clarifier mud`, `Clarifier 1 scraper`, `Clarifier 2 scraper`, `Sand filter layers`, `Ion exchanger layers`, `Pure water level` (custom property `inside` = true) | appears |
| `Clarifier 1 bridge`, `Clarifier 2 bridge`, `Clarifier fittings` | stays solid |
| `Intake ...`, `Chemical ...`, `Clear water basin`, `Water pumps`, `Water valves`, `Water pipe supports`, `Water switch cabinets`, `Sand filter fittings`, `Ion exchanger fittings`, `Reverse osmosis ...`, `Water hall frame`, `Pure water tank ...`, `Reservoir ...`, `Water plant ground`, `Water plant signs` | stays solid |

- The bridge and the scraper with the same number turn together around the middle of their clarifier. Model them pointing along +X.
- A material called `Water` becomes see-through on the page.
- The page adds the pipes with moving water, the water surfaces and the reservoir.

## Object names in `control-room.glb`

| Object name | Control room selected | X-ray |
|---|---|---|
| `Control room front`, `Control room roof` | fades | fades |
| `Control building walls` | stays solid | fades |
| `Control building stairs` and other names with `Control room`: `Control room desks`, `... chairs`, `... operators`, `... screens`, `... video wall`, `... furniture`, `... carpet` | appears | appears |
| `Equipment room cabinets`, `Equipment room lights`, `Battery racks`, `Lobby floor`, `Lobby furniture` (custom property `inside` = true) | not drawn | appears |
| `Control building floor`, `Control building details`, `Control building roof units`, `Emergency generator`, `Emergency generator details`, `Parked cars`, `Parked car details`, `Radio mast`, `Control room ground`, `Control room garden`, `Control room signs` | stays solid | stays solid |

- The page draws the pictures on the video wall and on the monitors, and the light bar above the wall. `Control room screens` and `Control room video wall` are only the frames behind them.
- Materials with names that start with `Status light` blink.

## Rules for all files

- A part missing from the file keeps its placeholder, so you can export one part at a time.
- One joined `Bearings` object also works. In the gas turbine it is divided halfway between the two bearings.
- A gas turbine shaft material called `Hot blades` glows with the load.
- Custom properties on an object (exported with Include, Custom Properties): `outline` = false leaves it out of the glowing X-ray outline, good for small details. `inside` = true draws it only with X-ray or open casings (in the boiler, the cooling towers and the control room upstairs: when selected or with X-ray), good for blades and tubes. `small` = a number draws it only while 1 m is at least that many pixels high on the screen: 24 suits bolts, 9 suits flanges and thin pipes.
- Objects with other names are shown but do not move or fade. The console lists them.

## Position and size

- 1 Blender unit = 1 m, X along the shaft, Z up. The side facing the default camera is Blender's -Y.
- Turbines: the world origin is on the shaft centre line. The page puts it 3 m above the floor for the gas turbine and 5.6 m for the steam turbine.
- Boiler: the world origin is on the floor under the gas turbine, so X is the same as on the page.
- Gas turbine, positions along X: generator casing -9.35 to -4.05, bearing 1 at -9.95, bearing 2 at -3.05, compressor -0.2 to 3.2, combustor 3.2 to 4.65, turbine 4.65 to 6.75, exhaust to 10.
- Steam turbine, positions along X: generator casing -14.1 to -8.9, LP casing -5.2 to 3.2, HP casing 4.4 to 9.7, bearings at -14.75, -7.75, -5.95, 3.8 and 10.4. The top of the table is at Z -2.2, the floor at -5.6. The page's steam pipes end at X 10.1, Y -3 and X 7.7, Y 3, both at Z -0.7.
- Boiler, positions along X: inlet duct from 14.85, casing 18.5 to 34.6, stack at 38.7. The page's steam pipes start at X 19.4 and 20.5, Y 0, Z 19.1. Its water pipes end at X 33.1 and 34.1, Y 5.3, Z 1.
- Cooling towers: the world origin is on the floor in the middle of the tower. The page puts it at X 22 and X 54, 57 m behind the gas turbine. Shell from Z 3.4 to 36.4. The page's pipes end at X -14.9, Y 0 (warm water in) and X -14.5, Y -5.8 (cold water out), both at Z 0.9. The pumps stand at X -16.6 and -19.4, Y -8.4, between pipes along Y -5.8 and Y -11.6.

- Switchyard: the world origin is on the floor under the gas turbine, so X is the same as on the page. Transformers at X -24, Y 0 and 26. The middle of the bays is at Y 2.5 and 24.5, with phases 3 m apart. Gantries at X -36.5 and -55.5, busbar at X -46, Z 6.3. The page's wires run at Z 4.4 through the bays and end at the bushings (X -24.5, Z 5.4), at the gantries (X -34.95 and -57.05, Z 8.7), at the station transformer (X -40.25, Y 13.5, Z 3.2) and at the pylons (X -72, -112 and -156, Z 17).
- Gas supply: the world origin is on the floor under the gas turbine, as in the switchyard. The station covers X 14.6 to 39.6 and Y -36.4 to -21.8. The page's pipes run at Z 1.2: inlet at Y -29.5, filters and meters at Y -28.3 and -30.7, pressure control at Y -27.8, -29.5 and -31.2. The heater nozzles are at X 25.85 (in) and 24.55 (out), Y -31.5, Z 2. The pipe to the gas turbine leaves at Y -24.4, Z 0.4 and goes under the road at X 2.75.
- Water: the world origin is on the floor under the gas turbine, as in the switchyard. The paved area covers X 46.9 to 75.9 and Y -12 to 13.8. Clarifiers at X 52 and 62, Y -4.5, water level at Z 1.95. Sand filters at X 56, 58.1, 60.2 and 62.3, Y 3.7. Pure water tanks at X 52.6 and 58.2, Y 9. The page's pipes: raw water along X 74.7 and Y -10.6 at Z 0.7, clear water along Y 1.7 at Z 2.1 (to the filters) and Z 0.95 (from the filters), pure water over the tanks at Z 7.1. The pipe to the boiler goes under the ground at X 46.95, Y 9, the one to the cooling towers at X 47.5, Y 5.6.
- Control room: the world origin is on the floor under the gas turbine, as in the switchyard. The paved area covers X -26.8 to 14 and Y -36.4 to -20.4, without the corner of the gas pipe (X above 1.9, Y above -25.6). Ground floor X -15.5 to 1.6, Y -30 to -22.4. Control room X -14.6 to -1, Y -32 to -22.4, floor at Z 4, ceiling at Z 7.55. The page's video wall picture covers X -12.6 to -3.6, Z 5.02 to 7.08 at Y -23.2. Its monitor pictures are 0.62 by 0.36 m, centre at Z 5.12: nine on a circle of radius 5.85 around X -8.1, Y -20.9, and two at X -12.55 and -11.85, Y -30.

## Export

- File, Export, glTF 2.0, format glTF Binary (.glb), +Y up on (the default), Apply Modifiers on.
- Leave Draco compression off. The page has no decoder for it. To make the file about three times smaller, run `npx @gltf-transform/cli meshopt <file>.glb <file>.glb` after the export (the `npm run model` commands already do this).
- Join small pieces, above all the blades, into few objects: it must run on phones.
- Aim for under 20-30 MB for the whole site.
