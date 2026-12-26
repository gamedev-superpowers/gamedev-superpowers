# Horror and dread

Also called: survival horror, psychological horror, dread, jump scare, stalker enemy, menace gauge, tension and release, safe room, resource scarcity, hide and seek horror, monster AI.

The monster is at its worst while you are still waiting for it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/horror-and-dread/

## Symptoms

- my horror game is not scary
- the monster stops being scary after a few minutes
- jump scares stop working
- players laugh when they die
- players run straight past the monster
- players found a spot where the monster cannot reach them
- the monster always knows where I am and it feels cheap
- retrying the chase is just frustrating
- it is so stressful that people quit
- nobody ever runs low on ammo or batteries

## Use it when

When the pleasure you want is being careful: listening, deciding whether to move, getting away with it. It suits small spaces, few enemies and first-person or close cameras. If players should feel strong and improve at killing, make an action game with a frightening setting and balance it as an action game. Scares inside another genre work as a short chapter that takes a tool away, then gives it back.

## Not when

Don't build a horror loop around killing: a weapon that reliably works turns the threat into a target. Don't add more jump scares to fix a lack of tension. Don't let the monster itself read the player's position to seem clever. Don't lower the light until players cannot navigate, because being lost is not the same as being afraid.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- positional sound and silence: whether the player can picture the threat
- how often the monster is seen: how fast it becomes familiar
- ways to fight back or block it: whether fear turns into a task
- ammo, light and saves: what each decision costs
- spacing of scares: whether the next one can surprise
- length of relief: whether the player can stand the next peak
- death and retry: whether failing ends the fear
- AI exploits and safe spots: whether players can switch the fear off
- story clues before the meeting: what the player imagines
- light and camera: what stays hidden
- the errand: why the player leaves safety at all

## Targets and checks

Watch a new player in headphones without helping. Log pressure over time: it should rise and fall, with no flat top and no long flat bottom. Log deaths per encounter and note the reaction to the second and third. Ask them to point at where the threat is from sound alone. Hunt for safe spots, doorways the threat cannot pass and states it gets stuck in. Check after twenty minutes whether they still slow down at corners. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build one playable loop before any content: leave a safe place, fetch something, come back, with one threat that cannot be killed. Give the threat unaware, searching and hunting states, and have it find the player only through sight and sound. A separate director may send it to search the area around the player, never the exact spot. Every movement it makes emits a positional sound. Add a pressure value from 0 to 1 that rises with proximity and line of sight; at 1, once no hunt is running, walk the threat away for 30 to 45 seconds as a starting value. Give the player one way to hide that can fail in a readable way, and one scarce resource. Delay death with a first grab that can be escaped.

- **Unity:** AudioSource with Spatial Blend at 1 and Audio Mixer snapshots to drop ambience when the threat is near; NavMesh.CalculatePath for walking distance; your own sight raycasts and noise events for perception.
- **Unreal:** AI Perception with sight and hearing senses and Report Noise Event; a Sound Attenuation asset with occlusion on every monster sound; get path length from the navigation system for distance.
- **Godot:** AudioStreamPlayer3D on the monster, an audio bus for ambience that you lower by script, NavigationServer3D.map_get_path for walking distance, Area3D and RayCast3D for sight.

## Traps

A monster in plain view for long stretches, so it becomes a familiar animation. Weapons or tricks that always work. Loud scares back to back. A death that costs a long replay of the same scripted chase. An AI that knows exactly where the player hides, or one with a safe spot it cannot reach. Sounds that play at random and have no source in the world, so listening stops paying off.

## Build it in this order

1. One dark room and a point that walks around with footsteps. Done when a tester can point at it with their eyes shut.
2. A safe place, a thing to fetch and the way back. Done when testers stop at the door before they leave.
3. A monster that searches, hears and sees, and one hiding place that can fail. Done when a tester who is caught can say why.
4. The pressure gauge and the rest. Done when the log shows peaks with quiet between them.
5. One scarce resource, and a first grab that can be escaped.
6. Story, more rooms and the monster's final look.

## In VR

A creature at arm's length is far stronger in a headset than on a screen, so offer a gentler setting. Never turn or move the camera for a scripted scare or death.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [9 Years, 9 Lessons on Horror](https://frictionalgames.com/2019-10-9-years-9-lessons-on-horror/) (Frictional Games, 2019, Lessons 2 to 4 and 7). The makers of Amnesia on what failed in their own games: weapons, crowded scares, safe spots and systems that were too clear.
- [Alien: Isolation and The Two Hardest Problems in Horror](https://frictionalgames.com/2014-05-alien-isolation-and-the-two-hardest-problems-in-horror/) (Frictional Games, 2014). Why death and long looks at a monster drain the fear, with things to try against both.
- [Seeing with your ears: the audio of Alien: Isolation](https://www.pcgamer.com/the-audio-of-alien-isolation) (PC Gamer, interview with Jeff van Dyck (Creative Assembly), 2015). How ambience, footsteps and a monster that is really in the vents let players track it by ear.
- [The Perfect Organism: The AI of Alien: Isolation](https://www.gamedeveloper.com/design/the-perfect-organism-the-ai-of-alien-isolation) (Tommy Thompson (AI and Games)). The split between a director that knows where you are and a creature that has to find you, and the menace gauge that pulls it away.
- [How Creative Assembly Brought Fear To Alien: Isolation](https://gamedeveloper.com/design/how-creative-assembly-brought-fear-to-i-alien-isolation-i-) (Game Developer, on Alistair Hope's GDC talk, 2015). Why the player was made weak, the creature was not scripted and the camera went first person.
- [Resident Evil's creator reveals the formula behind its famously scarce ammunition](https://mixed-news.com/en/resident-evil-shinji-mikami-original-ammo-formula-ink-ribbons/) (MIXED, on Shinji Mikami's G-CON remarks). A concrete way to set how much ammunition a horror game places. It is second hand: it quotes a translation of Korean coverage of the talk.
- [Replayable Cooperative Game Design: Left 4 Dead](https://cdn.fastly.steamstatic.com/apps/valve/2009/GDC2009_ReplayableCooperativeGameDesign_Left4Dead.pdf) (Michael Booth, 2009, Adaptive Dramatic Pacing). Build up, peak and relax written as rules, with the length of the quiet.

Shipped games:

- **Darkest Dungeon**: Give stress its own visible meter that breaks into behavior the player cannot fully control, and close the tactics that let players ignore it. [Darkest Dungeon: A Design Postmortem](https://www.youtube.com/watch?v=0IUaGQhlPwo)
- **Darkest Dungeon**: Write a creative direction that does not depend on taste, then test art, camera, voice, features and trailers against it and cut what it does not need. [A Torch in the Dark: Using Creative Direction to Light The Darkest Dungeon](https://www.youtube.com/watch?v=k4ETK1C1KNs)
