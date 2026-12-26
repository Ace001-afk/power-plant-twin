# Recorded sensor data

The page can play back a recording in place of the simulation. Choose **Example day** or **Open file** under "Where the readings come from". A file you open stays in the browser, nothing is uploaded.

## The file

A CSV file with the column names in the first line and one line per time. `example-day.csv` is a pattern to copy.

| Column | Reading | Unit | |
|---|---|---|---|
| `time` | date and time, see below | | needed |
| `gt_mw` | gas turbine output | MW | needed |
| `st_mw` | steam turbine output | MW | needed |
| `gt_rpm`, `st_rpm` | shaft speeds | rpm | |
| `fuel_kg_s` | natural gas to the gas turbine | kg/s | |
| `steam_kg_s` | steam from the boiler | kg/s | |
| `bearing2_vibration_mm_s` | vibration of gas turbine bearing 2 | mm/s | |
| `bearing2_temp_c` | metal temperature of bearing 2 | °C | |
| `bearing2_oil_pct` | oil flow to bearing 2 | % of normal | |
| `cooling_flow_pct` | cooling water flow | % of normal | |
| `condenser_mbar` | condenser pressure | mbar, absolute | |
| `load_setpoint_pct` | load set point of the gas turbine | % | |
| `air_temp_c` | temperature of the outside air | °C, can be below zero | |
| `note` | shift note at this time, see below. `comment` and `remark` work too | text | |

- Capitals, spaces and units in brackets do not matter: `GT MW [MW]` is read as `gt_mw`. Other columns are ignored and listed on the page.
- Commas, semicolons or tabs between the columns. With semicolons, a comma inside a number is a decimal comma. Lines that start with `#` are ignored.
- Times: `2026-03-14 17:30:00`, `14/03/2026 17:30`, `17:30:05`, seconds from the start, or seconds or milliseconds since 1970. The day comes before the month, unless a date in the file can only be read the other way round. The page shows times as they are written and ignores time zones.
- The lines may have any spacing and any order. Up to 100 MB.

## What the page does with it

- Between two lines the readings change evenly. A sensor that sends nothing for more than 5 minutes and 10 times its usual interval shows "No data".
- A sensor that is not in the file shows "No data" too. In the 3D view that part looks as in normal operation.
- Gas pressure, boiler water level and transformer temperature have no column yet and show "No data".
- Efficiency, CO₂ and the energy split need `fuel_kg_s`. Gas temperatures, air and water flows are always estimates.
- Alarms and trips are found with the limits in `LIMIT` (`js/simulation.js`). A stop counts as a trip only when the trip limit was passed before, otherwise the page says "stopped".

## Expected values and slow losses

Next to a reading stands what it should be at this load. When it stays off for half an hour, the page says so, long before an alarm limit.

- For an opened file the page learns the expected values from the file itself: the average of the first hour in which the plant ran steadily at about this output (steps of 5%). Until there has been such an hour, there is no expected value. So a loss that was there from the start of the file cannot be seen, only one that comes later. A recording of some weeks is best.
- Steady means: both turbines have run for more than an hour, no alarm, and the output has changed by less than about 5% in half an hour.
- Only readings before the time shown count, so a recording shows what would have been known then.
- For the example days the page knows how a clean plant of this kind behaves and uses that.
- Normal is up to 2% more gas, 4% less steam or steam turbine output, 12 mbar more condenser pressure, 1.2 mm/s more vibration and 6 °C more bearing temperature. These are round examples (`NORMS` in `js/expected.js`).
- With `air_temp_c` the expected values follow the weather: warm air takes output and efficiency and raises the condenser pressure. How much is an estimate from the plant of this page (`atAir()` in `js/expected.js`), so the normal range grows with the distance to the temperature at which a value was learned, by half at 20 °C. While the sensor is silent there is no expected value for gas, steam, output and condenser pressure.
- Without `air_temp_c` a hot day can look like a loss, and the page says so.
- The likely cause is a guess from one reading.
- What it costs a day counts the extra gas and the power that is not made, at the prices under **Cost of a fault**.

## Two days compared

- Choose two files, or open one and press **Compare two days** to add the second. The earlier one stands on the left. Files with dates are laid over each other by the time of day, others from their start.
- Better or worse is measured at the same output: both days are averaged for every 5% of output, only from steady running without an alarm, and compared where both have been. If they never ran at the same output, only the totals are shown.
- When both files have `air_temp_c`, all readings are first changed to what they would be at 15 °C.
- A difference counts from 0.4 points of plant efficiency, 0.5 points of gas turbine efficiency, 5 mbar, 0.4 mm/s or 3 °C (`SAME` in `js/compare.js`). Smaller ones are called "same".
- Both files need `fuel_kg_s` to compare the efficiency. Times without readings are not counted in the totals.

## Best day to wash

- A day costs on average: price of a wash / days between two washes + half of what the dirt costs on the last day. The page looks for the number of days at which this is lowest. It takes the dirt to come evenly.
- Price of a wash: what the plant does not sell while it stands still, less the gas it does not burn, plus work and cleaner. Dirt: the extra gas and the power that is not made. Both are averages of the last 24 hours, so the result does not jump with the load.
- For an opened file the growth is measured: a line through the extra gas since the last wash, in steps of 6 hours, only from readings before the time shown. It needs three days and a clear rise. A sudden fall that lasts counts as a wash.
- 12 hours of standstill and the price of the work are examples (`WASH` in `js/wash.js`). The start of the plant and the wear from it are not in it.

## Shift notes

- A file of notes has the columns `time` and `note` and no output. **Save notes** writes one, with the times as in the recording. **Open notes** or **Open file** reads it for the recording that is open, or choose the recording and its notes at once.
- Notes outside the time of the recording are left out, and the page says how many. A note that is there already is not added twice.
- Notes from a `note` column of the recording are shown but cannot be changed on the page. The same text in several lines one after the other is one note.
- A note has up to 200 characters. In the file, a text that begins like a formula gets a `'` in front, so that a spreadsheet does not run it.

## Early warning

The page follows bearing 2 vibration, condenser pressure and bearing 2 temperature. When one of them clearly rises towards a limit, it says so before the alarm and gives a time range, for example "in 10 to 30 min".

- It uses only the readings before the time shown, so a recording shows what would have been known then.
- It fits a line and a curve to the last 5, 15, 45 and 120 minutes (or the last 6 readings) and looks at most three times as far ahead.
- It names the next limit only: first the alarm, then the trip.
- There is no forecast in the first hour after a start, because a machine that warms up looks like a fault.
- It is an estimate. A fault that suddenly speeds up comes earlier than forecast. In the example day the warning comes 57 minutes before the vibration alarm, but for about half of that time the forecast is too late, because the made-up fault speeds up twice.

## Cost of a fault

The button **Cost of a fault** shows what a fault costs: the sales that were lost, less the gas that was not burned.

- It is counted from the first alarm until every turbine that ran before is back and the output has stopped rising. The average output and gas flow of the hour before the alarm are taken as what the plant would have gone on with.
- Times without readings are not counted. Without `fuel_kg_s` the gas that was saved is not known, and the page gives the cost without it.
- A stop without an alarm before may be planned, so it is not counted. Finding a trip needs the reading that causes it: `bearing2_vibration_mm_s` for the gas turbine, `condenser_mbar` for the steam turbine.
- "Planned stop" is a comparison: the same turbines off for the number of hours you enter.
- The prices are examples, not market prices. Put in your own, they are kept in the browser. One price counts for the whole time. The gas price is per MWh of heat, with 49 MJ in a kg of gas.
- Repairs, damage, wear from the start and penalties are not in it.

## The examples

Both are made up by `node data/make-example.js`. They are not from a real plant.

- `example-day.csv`, 14 March: a cooling pump fails in the morning, a bearing trips the gas turbine in the afternoon.
- `example-later.csv`, 28 March: pump and bearing are repaired and nothing fails. It is about 10 °C warmer. But the compressor has become dirty since the wash on 13 March, so the gas turbine burns about 3% more gas.
