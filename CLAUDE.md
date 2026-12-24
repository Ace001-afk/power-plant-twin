# Power plant twin

Browser digital twin of a combined cycle gas plant. Plain HTML, CSS and JavaScript with Three.js r159 (UMD build from a CDN). No build step, no framework.

## Commands
- `npm start` serves the site on port 5173
- `npm run check` checks JavaScript syntax
- `npm run model` rebuilds `models/gas-turbine.glb` with Blender (needs `blender` on the command line)

## Files
- `index.html`: page structure, loads the scripts in order
- `css/style.css`: all styles. Phone layout first (the 3D view sticks to the top), tablet from 760px, desktop from 1080px
- `js/simulation.js`: state `S` and `step(dt)`. Live sensor data should replace `step`
- `js/panels.js`: area list, charts, trip limits, message over the 3D view (`notice`), event log, `PARTS` (areas, texts, readings, camera views), `TOUR`
- `js/models.js`: `loadModel()` loads a GLB and sorts its meshes by object name, `gtPart()` maps Blender names to gas turbine parts
- `js/three-module.mjs`: hands the page's Three.js to the GLB loader (an ES module, fetched from the CDN only when a GLB exists)
- `js/scene.js`: `buildScene()`, all 3D geometry, camera, and `go(dt)`, which draws each frame
- `js/main.js`: buttons, tour timer, main loop
- `blender/gas-turbine.py`: builds the gas turbine model, `gas-turbine.blend` is the same model to open in Blender
- `models/`: GLB exports from Blender (gas turbine so far). Names, position and export settings are in `models/README.md`
- `archive/gas-turbine-hall.html`: first demo, one turbine hall in a single file

The scripts are classic scripts that share top-level names, so load order matters and names must be unique across files.

## Conventions
- 1 unit is about 1 m, simplified and not to scale. X runs along the shafts, +Z faces the default camera
- Gas turbine shaft: y 3, z 0. Steam turbine shaft: y 5.6, z -26
- Static parts go through `box`, `cyl`, `lie`, `beam` and `seg`, which batch into instanced meshes. Do not add hundreds of single meshes: it must run on phones
- `ghosts` controls materials that fade for X-ray or when the camera enters an area
- Gas turbine placeholders are grouped by part in `ph`. `useModel()` swaps each part found in the GLB and keeps the placeholder for the rest
- Look: dark gunmetal and brushed steel. Amber = fuel and selection, teal = healthy, blue = water, white = steam, red = fault only
- Status dots: teal, amber, red. Red never marks a normal reading, also not in charts
- Fault buttons sit with the trip limits. The message over the 3D view repeats them
- Text on the page is plain English, 13px or larger

## Behaviour to keep
- Bearing 2 fault: alarm at 9.3 mm/s, gas turbine trips at 14.7 mm/s, then steam falls and the steam turbine stops
- Cooling pump fault: alarm at 120 mbar, steam turbine trips at 200 mbar, gas turbine keeps running
- All readings are simulated and the page says so

## Next steps
1. Build Blender models for the other areas, steam turbine first
2. Check performance on a real phone
3. Connect real or recorded sensor data in place of `step`
