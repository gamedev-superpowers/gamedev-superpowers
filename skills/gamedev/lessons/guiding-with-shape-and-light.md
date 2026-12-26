# Guiding players with shape and light

Also called: wayfinding, player guidance, leading lines, landmark, weenie, affordance, environmental guidance, lighting for navigation, signposting, triangle rule, contrast.

Make the way forward the thing they look at. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/guiding-with-shape-and-light/

## Symptoms

- players don't know where to go
- players don't notice the door or exit
- testers walk in circles
- players try to climb things that aren't climbable
- I had to add a waypoint arrow
- nobody looks up at the objective

## Use it when

Any place where the player has to find an exit, an objective or a climbable edge without a marker. Not where getting lost, or working out the route, is the point of the game.

## Not when

Not where finding the route is the challenge (mazes, exploration, horror meant to disorient). Don't force the camera or add particle trails before trying layout and light. Don't signpost so heavily that optional exploration stops. Don't light a space without knowing the approach direction.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Approach direction and camera height: decide what is on screen when the choice is made
- Brightness and color contrast at the exit: the cheapest strong pull to tune
- Shape and framing: openings, leading lines and pinches that aim the eye
- Landmarks: a far goal that stays visible and orients
- Movement and sound: when a static cue is missed
- Consistency of the affordance mark: one false use teaches players to ignore it
- Competing detail: clutter elsewhere outshines a cue more often than the cue is too weak

## Shipping bar

What a shipped version does that a first working version leaves out: The practice David Shaver describes from Naughty Dog: affordance shape and color stay consistent through the whole game, affordances and denied affordances go into the blockmesh before art, every denied route shows why it is denied, and failed grab attempts are recorded so the geometry that invites them gets changed.

Signs of the first-try version, to look for in a render or a run:
- A HUD arrow is the only cue
- Blocked ways are invisible walls
- The climbing color also appears on plain scenery

From [Invisible Intuition: Blockmesh and Lighting Tips to Guide Players](http://davidshaver.net/DShaver_Invisible_Intuition_DirectorsCut.pdf).

## Targets and checks

Playtest with people new to the level and give no hints: log the first direction taken at each decision point and the time to leave each space; a wrong exit or a stall (start at 30 s and adjust per game) marks that view for rework. In a grayscale screenshot the way forward still stands out.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

At each point where the player chooses a direction, check the view from eye height on the approach they actually take: the way forward must have the strongest contrast in value, shape, light or movement, and false ways must be visibly blocked or muted. Give each affordance (climb, open, interact) one mark, use it everywhere it works and nowhere it does not. Add no HUD marker until a playtest shows the level cue failing; then strengthen cues one step at a time.

- **Unity:** Light components (spot and point) for contrast at exits; one shared material or prefab per affordance; Debug.DrawLine to replay logged paths.
- **Unreal:** Spot and Point Lights for contrast at exits; one shared material per affordance; Draw Debug Line to replay logged paths.
- **Godot:** SpotLight3D and OmniLight3D for contrast at exits; one shared material resource per affordance; ImmediateMesh to draw logged paths.

## Traps

Lighting everything evenly so that nothing leads. Using the climbing color on something that cannot be climbed. Relying on color alone. Stopping players with invisible walls instead of a visible reason. Placing lights without knowing which way the player will arrive.

## Variants

Each cue does a different job and fails in a different way. Strong rooms use two or three that agree.

- **Affordance mark** (climbable and usable things): One color or shape means you can climb or use this, everywhere in the game. Cost: a rule the whole team has to keep. Good: read at a glance once learned. Watch out: one false use breaks the trust in all of them.
- **Light and contrast** (the player arrives from a known side): The exit is the brightest or most contrasted thing in view. Cost: lighting has to be in the blockout and follow the approach direction. Good: cheap and needs no teaching. Watch out: stops working when the player arrives from another side.
- **Landmark** (large or open areas): A large shape, visible from far away, gives a direction to walk in. Cost: sightlines kept open for it. Good: orients the player across a whole area. Watch out: says where the goal is, not which path reaches it.
- **Openings and leading lines** (the first blockout): Doorways, pinches and lines in the geometry aim the eye and the feet. Cost: shapes the layout, so decide early. Good: works in gray boxes. Watch out: clutter added later can bury the line.
- **Partial reveal** (open terrain and exploration): A hill or block hides what is behind it and shows the top of the next thing worth visiting. Cost: terrain shaped around what is hidden. Good: pulls players off the straight line and rewards going around. Watch out: can hide the way forward as easily as a surprise.
- **Movement** (a static cue was missed): Birds, a swinging door or a flickering lamp catch the eye. Cost: an effect or animation to build. Good: noticed even at the edge of view. Watch out: easy to overuse, and a sign the static layout missed.

## In VR

Cue with light, sound and motion placed in the world and never move the player's camera to point at something. Players turn their heads freely, so test the cue from wherever they really stand and give a sound to anything above or behind them.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Invisible Intuition: Blockmesh and Lighting Tips to Guide Players](http://davidshaver.net/DShaver_Invisible_Intuition_DirectorsCut.pdf) (David Shaver, 2018). Fourteen ways a blockmesh guides players, with before and after examples from shipped games.
- [Level Design Workshop: Invisible Intuition: Blockmesh and Lighting Tips to Guide Players and Set the Mood](https://www.gdcvault.com/play/1025179/) (David Shaver, Robert Yang, 2018). The Vault page of the session: layout first, then light, as ways to guide without HUD markers.
- [GDC 2018: How To Light A Level, slides and transcript](https://www.blog.radiator.debacle.us/2018/03/gdc-2018-how-to-light-level-slides-and.html) (Robert Yang, 2018). A lighting workflow that starts from the blockout and lights exits, setpieces and encounters.
- [The Level Design Book: Wayfinding](https://book.leveldesignbook.com/process/blockout/wayfinding) (The Level Design Book). Aids ranked from subtle to direct, and an argument against treating players as things to steer.
- [The Level Design Book: Lighting](https://book.leveldesignbook.com/process/lighting) (The Level Design Book). How light tells players which door matters, and why to light early.
- [An inline image version of Matt Walker's translation of CEDEC 2017 talks by Nintendo](https://gist.github.com/idbrii/e39fe96279aa1670319bfa521d907399) (Matt Walker (translator), 2017). Secondhand notes on Breath of the Wild: triangles that hide and reveal, and structures that pull players by how visible they are.
- [Beyond Depth Cues: Lighting and visual complexity as factors in navigation](https://discovery.ucl.ac.uk/10194320/1/sss142024_final_paper_39.pdf) (Hugo Loydell, Sean Hanna, 2024). An experiment on how light and surface detail relate to the corridor people choose.

Shipped games:

- **ABZÛ**: Draw fish as instanced static meshes and animate them with vertex math and a few blend shapes, then keep the picture readable with iconic shapes, tuned fog and cards that brighten the way. [Creating the Art of ABZU](https://www.youtube.com/watch?v=l9NX06mvp2E)
- **Mirror's Edge Catalyst**: Agree on a few keywords and concrete references, strip detail until only what has a purpose remains, settle the big shapes while the level is simple, and let color point the way. [Mirror's Edge Catalyst: Evolving and Creating a Style](https://www.youtube.com/watch?v=0N2-6ZTl5bs)
- **Manifold Garden**: Give each outdoor space a layout recognizable at a glance, so its repeated copies act as a map, shape architecture so it shows how it is used, and put windows where hallways turn. [Manifold Garden: Level Design in Impossible Geometry](https://www.youtube.com/watch?v=ed2zmmcEryw)
- **Outer Wilds**: Show the big hooks as physical events, let players fetch text when they want it, offer direction only to those who ask, and keep a log of what each clue proves for certain. [Sparking Curiosity-Driven Exploration Through Narrative in 'Outer Wilds'](https://www.youtube.com/watch?v=QaGu9tGCNbI)
