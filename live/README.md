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

## Messages by email

When a part is going to fail or needs maintenance, the person responsible for it gets an email. This program sends the emails, never the page. Without the setup below nothing is sent, and the page shows who would be told: **Events**, then **Who is told**.

Set it up once:

```bash
npm run mail
```

It asks for a mailbox that sends, its app password, and the addresses, one for everyone or one for each person. For Gmail, switch on 2-Step Verification and make an app password at https://myaccount.google.com/apppasswords. Outlook and Hotmail do not allow app passwords any more. At the end it can send a test email. Then start with `npm run live` as usual.

| Message | When | To |
|---|---|---|
| Maintenance due | Service due in less than 45 days, at most once a week. Made-up service data, so only with the made-up sensors | whoever is responsible for the part |
| Slow loss | A reading has been worse than expected for half an hour | the same |
| Early warning | A reading is rising to its alarm limit | the same |
| Alarm, trip limit passed, trip | At once | the same |

- A person gets a new message only when it gets worse, not again and again for the same fault. Messages within 4 seconds become one email, and more than 20 emails in an hour are not sent. The page then says so.
- An email that cannot be sent is tried twice more. The page says for every message whether it was sent, and if not, why.
- From the made-up sensors every email begins with `[Live demo]`.
- The settings are in `power-plant-twin-mail.json` in your home folder (Windows: `C:\Users\<name>`), outside the project. Names and addresses can be changed there. The file holds the app password: do not share it. Delete it to stop the emails.
- With `--lan` every device in the network can send readings, so it can also cause emails. Pages see names, never addresses or the password.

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

This is a demo. An email can arrive late or not at all, so it never replaces the alarms of the plant. The broker here has no password and no encryption, readings are kept for two hours and only in the page, and the alarm and trip limits are examples. A real plant needs a broker with accounts and encryption, a read-only connection out of the control network that its operators have approved, a database, and limits checked by a plant engineer.
