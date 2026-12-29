# Live demo

Shows the plant with readings that arrive every second over MQTT, the usual protocol of IoT sensors. The connection is real. The sensors are not: a program makes up their readings, and the page says so.

## Start

It needs [Node.js](https://nodejs.org) 22.19 or newer and an internet connection. In the folder of the project:

```bash
npm run live
```

Then open http://localhost:5173/#live=1. In the window with the program, type a letter and press Enter:

| Letter | What happens |
|---|---|
| `b` | Bearing fault: early warning after 1 to 2 minutes, alarm after 3, trip after 4 |
| `p` | Cooling pump fault, the same for the steam turbine |
| `s` | The vibration sensor falls silent: the page says "No data" after 15 seconds. Again: it is back |
| `n` | Back to normal, a turbine that has tripped starts again |
| `q` | Stop |

To show it on a phone in the same Wi-Fi, use the address that this prints:

```bash
npm run live -- --lan
```

Then every device in the network can open the page and send readings, without a password. Do this only in a network you trust.

## How it works

```
sensors.js  --MQTT-->  broker in start.js  --WebSocket-->  js/live-panel.js  -->  js/live.js
made-up sensors        port 1883                /mqtt       the page              a recording that grows
```

The page only listens. The broker refuses anything a page tries to send, so nothing can be controlled from it.

## Real sensors

Start page and broker without the made-up sensors:

```bash
npm run live -- --no-sensors --lan
```

Let the sensors, or a gateway that reads the control system over OPC UA or Modbus, send to port 1883 with MQTT:

- One topic for each sensor: `plant/` and a column name from [data/README.md](../data/README.md), for example `plant/gt_mw` or `plant/bearing2_vibration_mm_s`. The units are the same as in a file.
- The message is the number, `264.9`, or `{"value": 264.9}`. The time is the time of arrival.
- `plant/gt_mw` and `plant/st_mw` are needed. Any other sensor that is missing shows "No data".
- A sensor counts as silent after 15 seconds, or after four times its usual pause when it sends less often.
- Messages that the broker has kept (retained) are not used, because they may be old.
- Made-up readings must say so: send `{"made": true}` to `plant/about`, retained.

The public page can show the live demo of your own computer too, but the browser asks first whether the page may reach the local network. Without that it is blocked. http://localhost:5173/#live=1 needs no permission.

Another broker works too: choose **Live sensors** in the menu at the top right and enter its WebSocket address. The public page is encrypted, so there the address must begin with `wss://`, or be this computer.

## Before a real plant uses it

This is a demo. The broker here has no password and no encryption, readings are kept for two hours and only in the page, and the alarm and trip limits are examples. A real plant needs a broker with accounts and encryption, a read-only connection out of the control network that its operators have approved, a database, and limits checked by a plant engineer.
