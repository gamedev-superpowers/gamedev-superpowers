# Dash and dodge roll

Also called: dodge roll, evade, air dash, i-frames, dash cooldown, stamina, roll catch, delayed attack, dash cancel, sidestep, blink dodge.

A burst of movement that gets you out, and what you pay for it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/dash-and-dodge-roll/

## Symptoms

- I pressed dodge and nothing happened
- I got hit even though I rolled
- the dash goes the wrong way
- the dash goes through walls
- players just spam roll and nothing can touch them
- the roll carries me off the platform
- the dash feels slow and floaty
- I get stuck inside the enemy after rolling
- dash distance changes with the frame rate

## Use it when

Use a dodge when attacks cover ground you cannot walk out of in time, and a dash when movement itself should cross gaps or close distance. Leave the roll out, or weaken it, when blocking, parrying or holding the right spot is meant to be the skill: a generous roll replaces all three.

## Not when

Do not add an invincible dodge where blocking, spacing or positioning is meant to be the skill, or where it lets players skip the hazards a level is built on. Do not ship a free, uncooled, fully invincible roll. Do not add a dash before checking the level's gaps and walls against its reach.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Distance: what the move can escape and which gaps it crosses.
- Duration and speed curve: whether it reads as a snap, a slide or a tumble.
- Safe window start and length: how late a player may react.
- Recovery: how exposed a badly timed dodge leaves the character.
- Cost (cooldown, stamina, charges): how often it can answer a threat.
- Direction source (stick, facing, camera or lock-on): whether it goes where the player meant.
- Buffer and cancel rules: whether a press during another action comes out.
- Speed handed back at the end: whether the dash flows into running or stops dead.
- Ledge, wall and enemy collision rules: where the move can strand the character.
- Enemy timing, tracking and hitbox duration: whether one early roll beats every attack.

## Shipping bar

What a shipped version does that a first working version leaves out: Celeste pauses as the dash starts and reads the direction after the pause, keeps a faster horizontal speed if you already had one, nudges a sideways dash up onto a ledge it would clip, snaps a level dash down onto a floor just below, and adds rumble and camera shake.

Signs of the first-try version, to look for in a render or a run:
- A dash pressed a moment before the stick goes the old way
- Dashing while already moving fast slows the character down
- A dash that clips a corner stops dead
- Only the position changes: no pause, sound, trail or rumble

From [Celeste Player.cs](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs).

## Targets and checks

Log dash distance and duration at 30, 60 and 144 fps and assert they match within one physics step. Assert that an attack landing on the first step after the press does no damage and one just after the safe window does. Press dash in every attack phase and in the air and compare the result with a table. Dash into a thin wall, off a ledge and through an enemy, and assert no overlap at the end. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Make the dash its own state with a fixed duration and a speed or distance curve stepped on the fixed timestep, overriding acceleration and gravity. For a dash, start at 0.15 s and 2.5 to 3 times run speed (Celeste: 240 against 90), then hand back at a reduced speed, not zero. For a dodge roll, protect from the first frame for a time set in data, separate from the animation length: try 0.3 s, then tune (one designer measured 0.43 s in Dark Souls 3). Direction is the stick, or the facing direction when the stick is inside its dead zone. Buffer the press during attacks and recovery. Give the move one cost: cooldown, stamina, charges refilled on landing, or an exposed recovery. Decide what happens at ledges, at walls and inside enemies, and sweep the movement so a fast dash cannot cross a wall.

- **Unity:** Drive CharacterController.Move or Rigidbody.linearVelocity from an AnimationCurve of distance over time, sampled in FixedUpdate for a Rigidbody. Set gravity to zero for an air dash and restore it after. Put the safe window on the hurtbox layer, not on the collider that stands on the floor.
- **Unreal:** LaunchCharacter with XYOverride and ZOverride for a burst, or a root motion montage for an authored roll. bCanWalkOffLedges decides whether a ground move may leave an edge. Use a gameplay tag or SetCanBeDamaged for the safe window.
- **Godot:** In _physics_process, override velocity for the dash duration (a Curve resource can shape it) and call move_and_slide(). Toggle the hurtbox Area with set_deferred on monitorable for the safe window.

## Traps

Protection that starts a few frames after the press, so a correct reaction still gets hit. Losing a press made during an attack. Making the dash slower than the run it interrupts. Letting a fast dash cross a thin wall. A roll that ends inside an enemy and leaves both stuck. Never deciding whether a dash on the ground stops at a ledge or carries you over it.

## In VR

A forced fast slide of the view causes discomfort. Use a short blink (fade or instant move) and never rotate the camera with a roll.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Dreamscaper: Killer Combat on an Indie Budget](https://www.youtube.com/watch?v=3Omb5exWpd4) (Ian Cofino (Afterburner Studios), 2022, Minutes 7 to 9 and 22 to 23). Why a small team made its dodge safe at once, generous and able to interrupt almost anything.
- [Celeste Player.cs](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs) (Noel Berry, Maddy Thorson (Extremely OK Games), DashBegin, DashCoroutine and the constants). A shipped dash line by line: timing, direction, cooldown, refill, ledge and floor help.
- [Celeste & Forgiveness](https://maddymakesgames.com/articles/celeste_and_forgiveness/index.html) (Maddy Thorson, 2020, The points about dash corners). How a dash that nearly misses a ledge is helped onto it.
- [How iFrames Augment Dodge Rolls](https://critpoints.net/2017/07/25/how-iframes-augment-dodge-rolls/) (Celia Wagar, 2017). Pictures of why the direction of a roll still matters when part of it is safe.
- [Elden Ring’s delayed attacks pummel players and become a meme](https://automaton-media.com/en/news/20220316-10577/) (Nick Mosier (Automaton), 2022). How held attacks answer players who roll on reflex.
- [Antegods Design Update: Tweaking Dash Gameplay](https://gamedeveloper.com/design/antegods-design-update-tweaking-dash-gameplay) (Wytze Kamp (Codeglue), 2016). Four rounds of tuning one dash that reached too far.
- [Anatomy of an Enemy Attack in Dark Souls 3](https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3) (Jerry Zhang, 2022, An Interaction in Dark Souls 3). A frame of reference for how long a shipped roll stays safe, and the attack phases it answers.
