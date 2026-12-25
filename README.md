# Power plant twin

A 3D digital twin demo of a combined cycle gas power plant that runs in the browser.

    npm start

Then open http://localhost:5173. It needs internet access for Three.js and the font.

The readings are simulated. The page can also play back a recording: a made-up example day or your own CSV file. The columns are explained in `data/README.md`. An early warning says when a rising reading is expected to reach its limit. The cost of a fault shows the lost power in money, with prices you can change.

Alarm limits are examples and the layout is simplified. Have a plant engineer check them before showing a client.
