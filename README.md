# HEISTFALL
A first-person multiplayer parkour heist in the browser. Rob the building while it falls over, then jump out before it lands.

No build step and no server: open `index.html` from any static host. Players connect to each other with WebRTC (PeerJS introduces them), and the room owner's browser runs the round. `node test.mjs` checks the rules and every parkour move.

Uses three.js and PeerJS (both MIT, licences in `vendor/`).
