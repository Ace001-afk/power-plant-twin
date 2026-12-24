# Models

Put GLB files exported from Blender here. The page looks for `gas-turbine.glb`, `steam-turbine.glb`, `boiler.glb` and `cooling-towers.glb` when it opens. If a file is missing or broken, the placeholder shapes stay and the browser console says why.

Each file is built by the script with the same name in `blender/`. To change a model, do one of these:

- Edit the script and run `npm run model:gas`, `npm run model:steam`, `npm run model:boiler` or `npm run model:cooling` (`npm run model` does all). It needs Blender on the command line as `blender`. This also rewrites the `.blend` file.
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

## Rules for all files

- A part missing from the file keeps its placeholder, so you can export one part at a time.
- One joined `Bearings` object also works. In the gas turbine it is divided halfway between the two bearings.
- A gas turbine shaft material called `Hot blades` glows with the load.
- Custom properties on an object (exported with Include, Custom Properties): `outline` = false leaves it out of the glowing X-ray outline, good for small details. `inside` = true draws it only with X-ray or open casings (in the boiler and the cooling towers: when selected or with X-ray), good for blades and tubes. `small` = a number draws it only while 1 m is at least that many pixels high on the screen: 24 suits bolts, 9 suits flanges and thin pipes.
- Objects with other names are shown but do not move or fade. The console lists them.

## Position and size

- 1 Blender unit = 1 m, X along the shaft, Z up. The side facing the default camera is Blender's -Y.
- Turbines: the world origin is on the shaft centre line. The page puts it 3 m above the floor for the gas turbine and 5.6 m for the steam turbine.
- Boiler: the world origin is on the floor under the gas turbine, so X is the same as on the page.
- Gas turbine, positions along X: generator casing -9.35 to -4.05, bearing 1 at -9.95, bearing 2 at -3.05, compressor -0.2 to 3.2, combustor 3.2 to 4.65, turbine 4.65 to 6.75, exhaust to 10.
- Steam turbine, positions along X: generator casing -14.1 to -8.9, LP casing -5.2 to 3.2, HP casing 4.4 to 9.7, bearings at -14.75, -7.75, -5.95, 3.8 and 10.4. The top of the table is at Z -2.2, the floor at -5.6. The page's steam pipes end at X 10.1, Y -3 and X 7.7, Y 3, both at Z -0.7.
- Boiler, positions along X: inlet duct from 14.85, casing 18.5 to 34.6, stack at 38.7. The page's steam pipes start at X 19.4 and 20.5, Y 0, Z 19.1. Its water pipes end at X 33.1 and 34.1, Y 5.3, Z 1.
- Cooling towers: the world origin is on the floor in the middle of the tower. The page puts it at X 22 and X 54, 57 m behind the gas turbine. Shell from Z 3.4 to 36.4. The page's pipes end at X -14.9, Y 0 (warm water in) and X -14.5, Y -5.8 (cold water out), both at Z 0.9. The pumps stand at X -16.6 and -19.4, Y -8.4, between pipes along Y -5.8 and Y -11.6.

## Export

- File, Export, glTF 2.0, format glTF Binary (.glb), +Y up on (the default), Apply Modifiers on.
- Leave Draco compression off. The page has no decoder for it. To make the file about three times smaller, run `npx @gltf-transform/cli meshopt <file>.glb <file>.glb` after the export (the `npm run model` commands already do this).
- Join small pieces, above all the blades, into few objects: it must run on phones.
- Aim for under 20-30 MB for the whole site.
