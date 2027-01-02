# PowerPeakV
Original cel-shaded planet-wrecking fighter for the browser. Three.js + Blender, no external assets.

**Play: https://fuzzin-cl.github.io/powerpeakv/**

![The planet splitting open](screenshots/epic-1-planet-splits.jpg)

`npm run dev` then open http://localhost:5178. Rebuild models: `blender/build.ps1 fighter|props` (Blender Store build).

## Stages
1. **World, flight, destruction** (done)
2. **Combat** (done): opponent + AI, lock-on, combo hits and knockback, guard, vanish, health / energy HUD, dummy mode (now the sandbox, or `?dummy`), AI level via `?ai=easy|normal|hard|brutal`
3. **Escalation** (done): forms earned with the pink meter (`Z`), second wind, beam and fist clashes, spheres that drag people into the ground, fissures and eruptions, planet break-up into drifting fragments you keep fighting on
4. **Modes and menus** (done): title menu, 1v1, 1v2, 2v2, free-for-all, sandbox, four difficulty levels, pause, settings, results, music (five songs by the game's author), a new random planet on request

5. **Online** (done): rooms with a five-letter code, up to 8 players (16 in battle royale for sixteen): versus, together against the computer, teams, free-for-all
6. **Looks**: light and nature (done): energy, lava and the sun glow, contact shadows, smooth ink lines, thick wind-blown grass, painted leafy trees
7. **Lighting** (done): moving time of day with sun, dusk, moon and lit windows, three-step sun shadows, coloured light from beams, spheres and auras, reflections on water and glass, light shafts, physically based roughness, metal and relief for every surface. Settings > Time of day fixes the hour
8. **Techniques** (done): pick four of nine before every match and put them on `Q` `E` `F` `R`. New: mouth blast, full nova, precision finger blast, after images, self destruct. The computer brings a random four
9. **Polish** (done): glazed arena floor with an inlaid star and reflections, molten craters that cool into cracked plates and light up what is around them, petals, fireflies and embers in the air, cheaper reflections, Settings > Graphics (automatic, high, medium, low, super low) and View distance (how far off buildings, trees and clouds are drawn)
10. **Magic** (done): choose your arts before a match and mix freely. Left click: fists or zaps. Right click: smash, arc slash or ward. `Q` `E` `F` `R`: any four of the fifteen ki techniques and six spells (teleport, telekinesis, invisibility, drain, slow web, specters)

11. **Hearing and sensing** (done): every sound has a side, a distance and whatever stands in between, echoes in tunnels, craters and streets, other fighters' wind, charging and beams, and sense ki on `CTRL`
12. **Art style** (done): ink outlines and crisp drawn shadow edges in natural sunlight, on clean surfaces. Settings > Art style also has Original, Battle anime and Cinematic
13. **More ki techniques** (done): scatter shot, seeker swarm, guided sphere, sky rain, ki mines, binding ring. Shots that behave differently carry `x` in `G.shots`. Every ki technique except ki blasts and the grab charges: a tap costs its `cost` in `tech.js` and gives the smallest version; holding on draws energy, exponentially faster the longer you hold (`STEEP` in `fighter.js`), up to all you have, and it gets bigger, stronger and reaches further with it, on top of what the form adds. Self destruct burns energy first, then health (slower, each point worth three of energy), shown on the health bar. Beam and mouth blast take energy from the first moment their key is held again while they fire, ever faster, and go on until it is gone. Size and damage stay what the charge made them. Both then need to cool down (`cd` in `tech.js`: 6 and 5 s, from the end of the beam), and whoever they hold can mash to break out, harder against more charge, a rarer beam or a higher form (`src/game/caught.js`). Mashing, there and in a clash, is one button: left click, `X` on a controller, a tap on a touch screen. The other charged techniques, except guided sphere, after images and self destruct, go off again at the strength they were charged, for the same price, while the key is held or pressed again after firing (`AGAIN` in `fighter.js`); a mere tap does not repeat. Energy does not come back while a ki technique is charging or firing. Every form throws further: `reach` in `TIERS` for beams and the finger blast, `LONG` in `fighter.js` for everything thrown

![Before and after](screenshots/s6-1-before-after.jpg)
![Lighting, before and after](screenshots/s7-1-before-after.jpg)
![Arena and craters, before and after](screenshots/s9-1-before-after.jpg)
![Art style, before and after](screenshots/s10-1-before-after.jpg)

## Start and forms
Every match starts on foot in the arena: a flat white tile square, 240 m a side, on the grass next to the first city (`Planet.pickArena`, `ARENA` in `heightfield.js`). It is ordinary ground, so it breaks like everything else. A tall stone spire stands outside each corner, on the lower stone step that runs round the floor (`APRON`) (`SPIRE` in `city.js`); it is cut, toppled and shattered like a building, but is not counted as one.

| Form | Hair and aura | Gains |
| --- | --- | --- |
| Base | black, no flames | on the ground: run, sprint, jump (also off crater walls). Punches and smashes do not break buildings, rock or ground |
| 1 Awakened | black, white and gray flames | flight |
| 2 Legendary | yellow | cruise speed, drilling through ground and buildings |
| 3 Red, 4 God, 5 Supergod | red, cyan, white | faster and stronger |

Base has no aura of any kind. Every form from Awakened on has an outline aura that is always lit. Its thickness follows the ki bar, and a full bar makes it flare, with energy streaming up through it and lightning crackling in it. It goes out while someone is invisible or hiding among after images.

The higher the form, the more of the planet goes: tunnels flown through rock, or made by somebody knocked, thrown or carried through it, get wider with every form, and the harder the hit the wider still (`tunnelR` in `grab.js`). Impact craters grow the same way (`craterR`). Whoever is knocked into the ground is hurt by it, more the faster they hit and the further they are driven through rock (`crash` in `fighter.js`).

Basic attacks are slowest in Base (70%) and speed up with each form to full speed at Supergod (`PACE`). Legendary is the biggest step up, in attack speed and in movement.

The numbers are in `TIERS` in `fighter.js`; `ground: true` keeps a form on foot. Once the planet has broken apart, or deep down a shaft, everyone floats.

![A slow web](screenshots/s10-2-slow-web.jpg)

## Grab
Grab is a technique like any other (12 energy, plus 12 a second while holding; 6 seconds before the next). Press its key close to somebody, guard or not, and you fly them where you look: `SHIFT` for full speed, `S` to brake. Every wall, building and stretch of rock hurts them, each a little less than the last. Press it again to let go, and they fly on with all that speed, unable to move, into the ground and through it. Higher forms are faster, so they go further and take more.

The one held can do nothing for 1.5 seconds. Then both mash (click, `SPACE`, or `E`): the held one wins and breaks free, leaving the other open, or the holder wins and has 2.3 more seconds until the next round, which is harder to win. `src/game/grab.js`; it runs in place of a clash (`G.clash`), and the flight after a throw is `slam` in `fighter.js`.

## Sense ki
`CTRL` makes every opponent's ki glow for seven seconds, then rests for three. In plain sight it rings them; hidden by rock, buildings, after images or invisibility it sways around the true spot; off screen it waits at the edge on the side to turn to. Bigger means stronger, faster beats mean nearer. Without pressing anything you also feel an opponent off screen, within 160 m, who is powering up or firing a big attack at you. While it lasts you automatically lock on to the nearest opponent in reach, even behind rock; `TAB` steps round the others, and holding it lets go until the next sense. In duos your partner is always marked, more quietly: a thin ring in view, a small arrow at the edge of the screen otherwise, with the distance. Free, always available, and only on your own screen (`sense`, `sensing` in `main.js`).

## Maps
A round minimap sits in the corner of the fight, turned so that up is where you look. It zooms out the higher and faster you go, until the whole planet fits, and shows streets, every standing building and the craters. `M` (VIEW on a controller), or MAP in the title and pause menus, opens the whole planet: drag to turn it, scroll to zoom, or pick a place from the list, with how much of each city still stands. Friends always show. Opponents show only while you could see them or sense their ki, within the reach your form gives; out of sight, the last place you saw them fades within 2.5 seconds (`spots` in `main.js`). Settings > Minimap turns the small one off. `src/game/map.js`. During a fight the map screen also has a leaderboard (`UI.board`): teams still standing by knockouts, then damage, then the fallen in the order they finished.

![Minimap and planet map](screenshots/s15-1-maps.jpg)

## Moon and sun
From the second form on you can fly to both. They have fixed places over the starting arena; signposts show the way once you are in space, and dashing roughly towards one takes you there. The moon is a tiny green world, 46 units in radius, with gravity all round, a road, houses, trees and a car. It can be cratered or blown away on its own, and it outlives the planet. The sun burns anyone closer than 55 m and throws back whoever touches it, so knock opponents into it. Opponents follow you out there.

`src/world/gravity.js` says where they are and which way is up: use `upAt(p)` rather than normalising a position, and `height(p)` for the height above the nearest ground. `src/world/orbs.js` builds how they look. The moon's ground is one extra voxel chunk (`Planet.makeMoon`), so all attacks and online play treat it like the planet.

Techniques can be moved between keys by dragging or clicking, on the arts screen and in the pause menu, or without stopping the fight: `T` (L3 on a controller, SWAP on touch), then two of the four technique keys. Whatever is on them changes places, and one may be empty (`swapMode` in `main.js`, `G.arrange`; online the host applies it for everyone).

## Battle royale
Eight fighters start in Base with only fists and smash. They fly in from space together, and each chooses where to land. Last one standing wins. Solo, with split screen, or online with the computer filling up to eight.

SOLO 16 and DUOS 16 are for sixteen fighters on a bigger planet: 1.4 times the radius, so twice the ground, with eight cities, 50 trainers and twice the supply drops. `src/world/size.js` picks the size while the page loads (`sessionStorage.wbBig`), so changing it reloads the page; online the room decides and everybody follows. Write sizes from `R0` or `K`, never as a plain 1000, and keep them whole where they go into a shader.

- **The drop** (`src/game/pod.js`): everybody starts 1300 m up in a ball just big enough for one. It thrusts by itself along whatever you look at while the planet pulls it down: look at a place to go there, along the horizon to go round to the far side. Dash dives, back brakes, left and right slide. The sign LANDING says what lies ahead and how far off. Landing takes 12 to 45 seconds, and the fight is already on for whoever is down. Nobody can be hurt or locked on to in a pod, and supply drops wait until everyone has landed. `f.pod` is set while somebody is in one.
- **Duos** (`royale2` in the menus; in play `G.mode` is `royale` with `G.duos` set): four pairs that start side by side. A knockout fills the bar of both, computer allies stay near their partner, and a pair's place is set when its second fighter falls.
- **Trainers** (`src/game/trainers.js`): 25 of them (50 on the big planet), each knowing one technique and standing under a 10 m beam of light that only shows within 100 m. Stand close for a moment to learn it; the trainer then leaves, so each teaches only one fighter. Their signs, like fighters' names, the bounty's and those over pickups, only show within 40 m and in plain sight: rock, buildings and treetops hide them. Common (10), rare (7), epic (5) and legendary (3) versions differ in damage (x1, 1.25, 1.5, 1.9) and in energy and cooldown (100, 85, 70, 50%): the `RARITY` table. In this mode ki blasts also do 20% less damage and the beam 30% less (`EXTRA` in `tech.js`), so that what is learned is clearly better than the two everybody starts with. They only stand at landmarks (`src/world/landmarks.js`, picked by `Planet.pickPads`), so an empty one means its trainer is gone: on a small palm island out at sea, by a beach house (always legendary, taught by the one with a turtle shell on their back), in front of four tournament grounds, on eight small arenas, in six boxing rings (a giant raised fist behind them) and ten sword arenas (a circle of planted swords), and in front of six temple halls and six giant cherry trees in blossom. Apart from the beach house, any trainer may stand at any of them, a different one each match, so a place never gives away what is taught there; the map does not show trainers either. With four techniques, learning waits until you press the key of the one to swap out. Computer fighters give up their weakest, and only for something rarer.
- **Forms** come from the pink bar, as in the other modes (`Z` when it is full, and nobody stays down while theirs is at least 80% full: they transform with 20% health). A knockout fills 40% of it (`KO` in `stakes.js`). It holds up to 120% (`FULL` in `fighter.js`): the extra shows in gold and starts the next bar. Some supply capsules hold a whole form, which does not touch the bar.
- **Basic attack trainers** (`ARTS` in `trainers.js`, kind `art`): the left and right click attacks have 16 trainers of their own (32 on the big planet), dealt out over the same places as the others. The ones dressed in coral teach the left click (zaps, fists), the ones in teal the right click (arc slash, ward, smash). Basic attacks have the same four versions as the techniques, with the same damage, energy and cooldown (`RARITY`; a ward's cooldown never drops below 70%, and a better ward sends blasts back harder): `ARTS` lists which trainers there are, and the light over each has the colour of its version. A better version of the attack you have is learned just by standing close; a different one only after you press the button it goes on (`art()`). Nothing is chosen before the match: everyone starts with common fists, a common smash, a common ki blast and a common beam, and two empty keys (`START` in `tech.js`; an empty key is `null` in `kit.s`).
- **Supply drops and loot** (`src/game/loot.js`): the first capsule falls after 50 seconds, then one every 55, with at most three lying around. Each holds the next form, a legendary technique, or a full recovery (all health and energy, and half a pink bar), one of each in every three, and lands as near as it can to three teams at once (`between`), never on top of anyone. The ring around it (15 m) is its reach: whoever stands in it opens the capsule, but not while somebody from another team is in there too. A knocked-out fighter leaves their rarest technique behind, unless they only had the two everyone starts with. While a capsule falls (12 seconds, `FALL`), everyone sees its sign wherever they are; after that only from close by. Both are taken once, by standing close (3 to 5 seconds for a capsule, about half a second for what a fighter dropped), and are diamonds on the map. They live in the trainers' list.
- **Bounty** (`src/game/stakes.js`): from two knockouts on, the fighter with the most has a price on them. Everyone sees them on the map unless they are invisible or behind after images, and beating them fills the whole bar.
- **Bringing a partner back** (duos, `src/game/stakes.js`): hold any small arena for 10 seconds. Leaving runs the clock back, being hurt stops it for two seconds. The partner returns once per match, in the form they had, with half their health and without the technique they dropped.
- Sense ki (`CTRL`) reaches further with every form, in all modes: 200 m, 300 m, 400 m, 550 m, 700 m (1.4 times that on the big planet), and only the last form everywhere (`RANGE` in `main.js`).

## Menus
The title has VS, Battle royale and Online, then Split screen, Sandbox and the map. VS and Battle royale (`GROUPS` in `ui.js`) each have a page. Split screen and online rooms use the same box of choices (`#opts` in `index.html`) with the two as tabs. A guest sees the host's choices there. The pause menu has a Controls button listing what each player's keys or buttons do.

## Phones and tablets
On a touch screen the game shows its own controls, in any mode except split screen. The left thumb moves, and pushing it well past the ring sprints or dashes. Dragging anywhere else looks around, also while a button is held, so beams can be aimed. ATTACK, HEAVY and the four techniques sit round the right thumb, with GUARD, VANISH, LOCK, JUMP / UP / DOWN, CHARGE and SENSE KI beside them. TRANSFORM appears when the pink bar is full, and a tap on the minimap opens the planet map. Sideways is best; Android goes full screen by itself. Settings has the touch speed. Using a mouse, keyboard or controller hides the buttons again. The code is in `src/game/touch.js`, which sends the same key codes as the keyboard; the layout is the `.touch` rules in `index.html`.

## Split screen and controllers
Split screen on the title menu: two players side by side, each on keyboard and mouse or a controller (at least one controller). Versus, together, two on two, free-for-all. Swap sides with the button there or in the pause menu, `F2`, or View on a controller; it is remembered. The planet breaking up, transformations in versus, and clashes between the two players take the whole screen for a moment.

Controllers also work alone, online and in the menus: sticks move and look, A up, RB down, X light, Y heavy, LB + X / Y / B / A techniques, RT dash, LT guard, B vanish, R3 lock on, d-pad up transform, down charge, left sense ki, Menu pause. The line under Settings shows whether the browser sees a controller. If Windows sees it but the browser does not, close the browser completely and reopen it. Keys and clicks that Steam's desktop layout makes from the controller are ignored (`noCopies`).

`src/game/pads.js` turns buttons into the keyboard's key codes. In `main.js` each person at this computer has a `View` (fighter, camera, HUD, `Post`). `me`, `cam`, `cs`, `G.me` and `G.hud` belong to the current view: use `each(fn)` for all, `G.mine(f, fn)` for the owner of a fighter, and `H(sel)` instead of `$` for anything in the HUD.

![Split screen](screenshots/split-1-broken-planet.jpg)

## Online
Online opens the lobby: open games on the left; on the right, create a public game (listed for everyone) or a private one (only with the link or five-letter code), and a box for a code. The host can switch between public and private at any time. In every mode except Players only the host can start alone against the computer. In duos the lobby shows the pairs: pick an empty place to move there, or another player's to ask for a swap, which happens once they pick you back. Places nobody takes go to the computer.

While a public game is being fought, a light flashes at the top right of the title, pause and result screens. It opens the lobby, where you take over one of that fight's computer fighters. Once the planet starts breaking up nobody new gets in until the next fight. When a player leaves, the computer takes their fighter back.

No game server: the host's browser runs the fight and guests connect straight to it (WebRTC). PeerJS's free public service introduces the browsers and relays only if a network blocks direct connections (`src/game/p2p.js`).

`npm run online` is the alternative for a home network: it serves the game and its rooms on port 5180. Add `?p2p` to a local address to use direct connections there.

`src/game/hall.js` is the public list. With our own server the server keeps it. On the published page a public host pins a small card (room code, mode, difficulty, who is a player or a computer) on two free public message boards (MQTT: broker.emqx.io and broker.hivemq.com). Anyone can read or write there, so cards hold nothing personal and are checked before use. Private rooms never connect to them.

`src/game/sync.js` lets somebody in mid-fight: the host packs every changed chunk, building, tree and pickup, the newcomer unpacks it, then the usual events carry on. New world state that is not in chunks, `alive` flags or the fighters needs adding there. `f.slot` is the character, `f.seat` the player in it (-1: the computer).

`server/rooms.js` holds the room rules for both. `src/game/net.js`: guests send keys, the host sends snapshots plus a list of every carve, effect and sound (`tap`), which guests replay (`play`) on their own copy of the same seeded planet. Anything new that changes the world must go through a tapped call.

Publish: `npm run build`, then push `dist` to the `gh-pages` branch.

## Map
- `src/fighter/hair.js` strand hair: two sets of styles, Original (default) and Free-flowing (Settings > Hair), guide curves per style (`STYLES`), thousands of instanced ribbons, wind and motion lag in the vertex shader, fewer strands with distance.
- `src/world/heightfield.js` planet shape, constants (shared with workers). `worker.js` surface-nets meshing. `planet.js` voxels, carving, queries.
- `toon.js` shared cel lighting; `scenery.js` terrain/ocean/sky/trees/clouds/grass; `city.js` slicing, toppling, debris.
- `fighter/model.js` rig, poses, face, forms; `game/fighter.js` movement + attacks (`TIERS` = destruction per form).
- `game/tech.js` what can go on each button (`LIGHT`, `HEAVY`, `TECH`, `PRESETS`), with costs and texts. A fighter's `kit` is `{ l, h, s: [Q, E, F, R] }`. A new ki technique also needs a pose, `use()` and a case in `attacks()` in `fighter.js`.
- `game/mirage.js` after images: each copy's random plan (flee, weave, lunge for no damage).
- `game/magic.js` zaps, slash, ward and the six spells. Spell objects live in `G.shots`, so online guests see them.
- `game/ai.js` opponent brain, `LEVELS` = difficulty.
- `game/cine.js` transformation scene, `game/clash.js` clashes, `game/doom.js` planet decay + break-up cutaway (`Planet.crack/split/drift` do the real fracturing).
- `world/light.js` time of day, the three shadow sizes and the eight brightest energy lights; the surface shading itself is `toon()` in `world/toon.js` (`RO` roughness, `ME` metal, `bump()`, `relief()`, `mirror()`).
- `world/drift.js` petals, fireflies and embers. `G.quality(n)` in `main.js` sets what each graphics level draws.
- `game/ui.js` menus, `MODES`, settings; `G.start(mode, difficulty)` in `main.js` sets up a match. `game/music.js` plays `public/music/1.mp3` to `5.mp3` in turn.
- `game/foley.js` renders every effect in several takes, in two workers; `game/audio.js` plays them, with simple live versions until they are ready. `/sounds.html` on the dev server compares old and new. Sounds in the world need a place: `sfx(name, strength, position)`; without one they come from the fighter being updated (`from`), and `null` plays flat. `hear()` in `main.js` feeds it the camera and the surroundings. `$ears()` in the console shows what it hears.
- `game/post.js` ink outlines, speed lines, drawn impact frames. `public/dbg.js` console test helpers.
