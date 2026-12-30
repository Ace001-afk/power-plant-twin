# Power plant twin

A 3D digital twin demo of a combined cycle gas power plant that runs in the browser.

    npm start

Then open http://localhost:5173. It needs internet access for Three.js and the font.

The readings are simulated. The page can also play back a recording: a made-up example day or your own CSV file, or compare two of them. The menu at the top right opens them and always shows where the readings come from. The columns are explained in `data/README.md`. An early warning says when a rising reading is expected to reach its limit. The cost of a fault shows the lost power in money, with prices you can change.

## Finding your way

- While the page loads, the plant stands there in lines. Every area grows with the share of its 3D model that has arrived. On a slow connection **Open the plant now** opens the page at once with simple shapes, and the detailed models follow.
- Left: the output with **Load** and **Air**, and the areas of the plant. Right: **Details** of the chosen area, **Limits and faults**, and **Events**. A dot on **Limits and faults** is amber with an early warning and red when a limit is passed.
- Below: X-ray, open turbines, the tour along the energy, fast motion, cost, maintenance and training. On a phone the last four are behind **More tools**, and the output has its own tab.

## Live demo

The page can also show readings that arrive every second over MQTT, the usual protocol of IoT sensors. The connection is real, the sensors are a program that makes up its readings, and the page says so. Start it with

    npm run live

and open http://localhost:5173/#live=1. How to start faults, show it on a phone, and connect real sensors is explained in `live/README.md`. The live demo can also send an email to the person responsible when a part is going to fail or needs maintenance: `npm run mail` sets it up.

## Expected and actual

Next to each reading stands what it should be at this load. A reading that is off by more than normal turns amber, and when it stays off for half an hour the page says so, names a likely cause and what it costs a day. A slow loss shows up this way long before an alarm.

- Try it: **Dirty compressor** lets the compressor of the simulation get dirty. No limit is near, but the gas turbine makes almost 7% less. In a real plant this takes weeks, here half a minute. **Wash compressor** cleans it.
- In the simulation and the example days, expected means a clean plant. For your own file it means what the plant did in its first hour at the same load in that file.
- A hot day also takes output and raises the condenser pressure. When your file has a column with the air temperature, the page takes that into account, so a hot day does not look like a loss.

## Best day to wash

Dirt on the compressor blades costs a little more every day. A wash costs money once, because the plant stands still for it. Choose **Compressor** and press **Best day to wash**: the page shows the day on which both together cost least, the days around it that cost almost the same, and what washing today or a month later would cost.

- Try it with the second example day, or with **Dirty compressor** in the simulation.
- You can change the last wash, the hours the plant stands still and the price of the work. The first numbers are examples. Prices of power and gas come from **Cost of a fault**.
- For your own file the page measures how fast the dirt comes. It needs at least three days, and it sees earlier washes by itself.

## Shift notes

With a recording open, **Add note** writes a note at the time shown, such as "Oil filter changed". It appears as a white dot on the timeline and among the events, and **Next event** stops there. Press a note in the events to change or delete it.

The notes stay in your browser. **Save notes** writes them to a file, which a spreadsheet can open too, and **Open notes** reads such a file. Notes are not in a link.

## Two days compared

**Compare two days** puts two recordings side by side, for example before and after a repair. It starts with two made-up days: on the first a pump and a bearing fail, on the second both are repaired and it is warmer, but the compressor is dirty. **Open your own two files** compares yours. Or choose two files at once under **Open file**.

The page says what is better and what is worse at the same output, because a day with less demand would look worse otherwise. When both files hold the air temperature, a hot day does not look worse either. Below are charts with both days and a table. Click an area to see its readings on both days at the same time.

## Fast motion

**Fast motion** opens a menu with three things that take hours in a real plant. Pause at any time, move the slider, or choose a step in the list. Times and values are round examples.

- **Start the plant**: a full start from standstill, two days after the plant stopped. Cooling water, blowing out old gas, the flame, the gas turbine, the boiler and at last the steam turbine. Three hours in about two minutes. It ends at the load and air temperature that were set before.
- **Stop the plant**: a planned stop in nine steps. A chart and a small table beside it compare the stop with a trip: how much the gas in the turbine cools at once, how much power is lost at once, and how long the grid has to react.
- **A day on the grid**: demand rises in the morning and in the evening, and solar power is strong at midday. The plant follows what is left, and the page counts gas, CO₂ and money. The price of power changes with the time of day, its average is the price you set under **Cost of a fault**. At midday the plant can lose money, in the evening it earns it back.

## Day and night

The light follows the clock on the page: your own time in the simulation, the recorded time in a recording, and the time of day in fast motion. After dark the lamps, windows and halls are lit. The light button at the top changes to always day, then always night.

## Weather, maintenance and training

- **Air** changes the outside temperature of the simulation. Hot air is thinner, so the gas turbine makes less power, and warmer cooling water leaves the condenser less reserve. The page says how much the plant can make at that temperature.
- **Maintenance** shows running hours, last service and next inspection of every part, the most urgent first. A part that has caused a trip moves to the top. The service data is made up.
- **Training** hides five faults, one after the other and each faster than the last. Find the area where a reading leaves its normal value and act there. A fault is worth 100 points at its start and fewer every second, 15 less after the alarm and 20 less for each wrong action. If a turbine trips you get none.

## Link to a view

The link button at the top copies an address that opens the page as you see it: the moment in the example day or in fast motion, two example days compared, the area, the camera, the cost with your prices and hours, the best day to wash, the maintenance view, the air temperature, the light, or a fault in the simulation, which starts again. For example, the bearing trip with its cost:

    https://ace001-afk.github.io/power-plant-twin/#day=example&time=23:00&area=brg&cost=1

Prices you put in can be read by everyone who has the link. A file you opened cannot be in a link, it stays on your device. A training cannot be in a link either.

Alarm limits are examples and the layout is simplified. Have a plant engineer check them before showing a client.
