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

- Capitals, spaces and units in brackets do not matter: `GT MW [MW]` is read as `gt_mw`. Other columns are ignored and listed on the page.
- Commas, semicolons or tabs between the columns. With semicolons, a comma inside a number is a decimal comma. Lines that start with `#` are ignored.
- Times: `2026-03-14 17:30:00`, `14/03/2026 17:30`, `17:30:05`, seconds from the start, or seconds or milliseconds since 1970. The day comes before the month, unless a date in the file can only be read the other way round. The page shows times as they are written and ignores time zones.
- The lines may have any spacing and any order. Up to 100 MB.

## What the page does with it

- Between two lines the readings change evenly. A sensor that sends nothing for more than 5 minutes and 10 times its usual interval shows "No data".
- A sensor that is not in the file shows "No data" too. In the 3D view that part looks as in normal operation.
- Efficiency, CO₂ and the energy split need `fuel_kg_s`. Gas temperatures, air and water flows are always estimates.
- Alarms and trips are found with the limits in `LIMIT` (`js/simulation.js`). A stop counts as a trip only when the trip limit was passed before, otherwise the page says "stopped".

## Early warning

The page follows bearing 2 vibration, condenser pressure and bearing 2 temperature. When one of them clearly rises towards a limit, it says so before the alarm and gives a time range, for example "in 10 to 30 min".

- It uses only the readings before the time shown, so a recording shows what would have been known then.
- It fits a line and a curve to the last 5, 15, 45 and 120 minutes (or the last 6 readings) and looks at most three times as far ahead.
- It names the next limit only: first the alarm, then the trip.
- There is no forecast in the first hour after a start, because a machine that warms up looks like a fault.
- It is an estimate. A fault that suddenly speeds up comes earlier than forecast. In the example day the warning comes 57 minutes before the vibration alarm, but for about half of that time the forecast is too late, because the made-up fault speeds up twice.

## The example

`example-day.csv` is made up by `node data/make-example.js`. It is not from a real plant.
