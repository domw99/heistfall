<p align="center"><a href="https://domw99.github.io/heistfall/"><img src="media/hero.webp" alt="HEISTFALL. Rob the building. Beat the fall. A skyscraper falls apart at sunset." width="100%"></a></p>

<h1 align="center">HEISTFALL</h1>

<p align="center"><b>Eight thieves. One condemned building. 110 seconds until it comes down.</b><br>A first-person multiplayer parkour heist that runs in your browser.</p>

<p align="center"><a href="https://domw99.github.io/heistfall/"><img src="media/play.png" alt="Play now, free" width="360"></a></p>

<p align="center">No install. No sign-up. Click, and you're falling.</p>

<p align="center"><a href="https://domw99.github.io/heistfall/trailer.html"><img src="media/trailer.webp" alt="Watch the HEISTFALL trailer" width="88%"></a><br><b><a href="https://domw99.github.io/heistfall/trailer.html">Watch the trailer</a></b> (48 seconds, sound on)</p>

<img src="media/h-job.png" alt="The job" width="100%">

<table>
<tr>
<td width="50%"><img src="media/run.webp" alt="First-person parkour through three collapsing buildings" width="100%"><br><b>Get in.</b> Vault, slide, wall run, grapple and zipline through a tower that's losing floors as you cross them.</td>
<td width="50%"><img src="media/loot-run.webp" alt="Thieves carrying loot through the bank and the building site" width="100%"><br><b>Grab everything.</b> Loot piles up on your back. Drop into a green chute to bank it, or it doesn't count.</td>
</tr>
<tr>
<td width="50%"><img src="media/rivals.webp" alt="A thief lands on a loaded rival and the loot flies out, then the Landlord attacks" width="100%"><br><b>Trust nobody.</b> Charge rivals, land on their heads and take what falls out. Dodge the Landlord, who wants his rent.</td>
<td width="50%"><img src="media/collapse.webp" alt="The building site and the casino collapse" width="100%"><br><b>Get out.</b> Jump before it lands. The later you leap, the more your haul is worth.</td>
</tr>
</table>

<img src="media/h-maps.png" alt="Six buildings. All condemned." width="100%">

<table>
<tr>
<td width="33%"><img src="media/map-1.jpg" alt="Bank of Regret" width="100%"></td>
<td width="33%"><img src="media/map-2.jpg" alt="Hotel Slightly Tilted" width="100%"></td>
<td width="33%"><img src="media/map-3.jpg" alt="Museum of Oops" width="100%"></td>
</tr>
<tr>
<td width="33%"><img src="media/map-4.jpg" alt="Unfinished Business" width="100%"></td>
<td width="33%"><img src="media/map-5.jpg" alt="Casino Wobbleau" width="100%"></td>
<td width="33%"><img src="media/map-6.jpg" alt="The Vertical Zoo" width="100%"></td>
</tr>
</table>

Every round builds a new layout, hides the loot somewhere else and falls apart its own way.

<img src="media/h-loot.png" alt="Most wanted" width="100%">

<img src="media/loot.png" alt="Loot: Golden Goose $10,000, Entire T-Rex Head $15,000, Unpaid Panda $14,000, Emotional Support Crocodile $13,000, Entire Toilet $6,500, Occupied Portaloo $12,000, Buffet Lobster $2,400, CEO's Toupee $3,300, Furious Goose $9,500, Haunted Fax Machine $1,200, Elvis's Guitar $7,200, One Paperclip $2" width="100%">

<img src="media/h-moves.png" alt="Your moves" width="100%">

| Key | Move |
|---|---|
| <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> + mouse | Run and look |
| <kbd>Space</kbd> | Jump, climb, wall run |
| <kbd>Shift</kbd> | Slide, roll |
| Left click | Charge |
| Right click | Grappling hook |
| <kbd>F</kbd> | Throw loot |

Play online, open a private room with a four-letter code, or go solo. Bots fill the empty spots. Touch and gamepad controls are built in.

<p align="center"><a href="https://domw99.github.io/heistfall/"><img src="media/play.png" alt="Play now, free" width="360"></a></p>

<details>
<summary><b>Under the floorboards</b></summary>

- Plain JavaScript and WebGL. No build step and no game server: open `index.html` from any static host.
- Players connect to each other over WebRTC (PeerJS introduces them), and the room owner's browser runs the round.
- The models, textures, music and sounds are all made in code.
- `node test.mjs` checks the rules and every parkour move.
- Uses three.js and PeerJS, both MIT. Licences are in `vendor/`.

</details>
