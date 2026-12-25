# Power plant twin

A 3D digital twin demo of a combined cycle gas power plant that runs in the browser.

    npm start

Then open http://localhost:5173. It needs internet access for Three.js and the font.

The readings are simulated. The page can also play back a recording: a made-up example day or your own CSV file. The columns are explained in `data/README.md`. An early warning says when a rising reading is expected to reach its limit. The cost of a fault shows the lost power in money, with prices you can change.

## Start the plant

**Start the plant** shows a full start from standstill, two days after the plant stopped: cooling water, blowing out old gas, the flame, the gas turbine, the boiler and at last the steam turbine. Three hours pass in about two minutes. Pause at any time, move the slider, or choose a step in the list. The view follows the steps until you choose another area. The start ends at the load and air temperature that were set before. Times and values are round examples.

## Weather, maintenance and training

- **Air** changes the outside temperature of the simulation. Hot air is thinner, so the gas turbine makes less power, and warmer cooling water leaves the condenser less reserve. The page says how much the plant can make at that temperature.
- **Maintenance** shows running hours, last service and next inspection of every part, the most urgent first. A part that has caused a trip moves to the top. The service data is made up.
- **Training** hides five faults, one after the other and each faster than the last. Find the area where a reading leaves its normal value and act there. A fault is worth 100 points at its start and fewer every second, 15 less after the alarm and 20 less for each wrong action. If a turbine trips you get none.

## Link to a view

**Copy link** copies an address that opens the page as you see it: the moment in the example day or in the start of the plant, the area, the camera, the cost with your prices and hours, the maintenance view, the air temperature, or a fault in the simulation, which starts again. For example, the bearing trip with its cost:

    https://ace001-afk.github.io/power-plant-twin/#day=example&time=23:00&area=brg&cost=1

Prices you put in can be read by everyone who has the link. A file you opened cannot be in a link, it stays on your device. A training cannot be in a link either.

Alarm limits are examples and the layout is simplified. Have a plant engineer check them before showing a client.
