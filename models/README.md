# Models

Put GLB files exported from Blender here. The page looks for `gas-turbine.glb` when it opens. If the file is missing or broken, the placeholder shapes stay and the browser console says why. Until the file exists, a 404 for it in the console is normal.

## Object names in `gas-turbine.glb`

Use these as object names in Blender's outliner (mesh and material names do not matter). Capitals, spaces, dots, underscores and `.001` endings are ignored. Children of a named empty count as that part.

| Object name | X-ray | Open turbines | Bearing fault |
|---|---|---|---|
| `Upper casing` | fades | lifts | |
| `Lower casing` | fades | stays | |
| `Combustor cans`, or one object per can | fades | cans above the shaft lift | |
| `Generator casing` | fades | lifts whole | |
| `Generator casing upper` and `Generator casing lower`, instead of the one above | fades | upper half lifts | |
| `Shaft with blades` | stays solid | stays, turns | shakes |
| `Generator rotor` | stays solid | stays, turns | shakes |
| `Bearing 1` | stays solid | stays | |
| `Bearing 2` | stays solid | stays | glows red |

- A part missing from the file keeps its placeholder, so you can export one part at a time.
- One joined `Bearings` object also works: it is divided halfway between the two bearings.
- Objects with other names are shown but do not move or fade. The console lists them.

## Position and size

- 1 Blender unit = 1 m, X along the shaft, Z up. The side facing the default camera is Blender's -Y.
- The world origin is on the shaft centre line. The page puts it 3 m above the floor.
- Positions along X: generator casing -9.35 to -4.05, bearing 1 at -9.95, bearing 2 at -3.05, compressor -0.2 to 3.2, combustor 3.2 to 4.65, turbine 4.65 to 6.75, exhaust to 10.
- Bearing stands, intake duct, exhaust duct and exciter still come from the page, so leave them out.

## Export

- File, Export, glTF 2.0, format glTF Binary (.glb), +Y up on (the default), Apply Modifiers on.
- Leave Draco compression off. The page has no decoder for it.
- Join small pieces, above all the blades, into few objects: it must run on phones.
- Aim for under 20-30 MB for the whole site.
