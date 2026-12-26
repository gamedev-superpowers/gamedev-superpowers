# When limits shape the design

Also called: hardware limits, constraints, draw distance, distance fog, pop-in, sprite limit, memory budget, polygon budget, low poly, Silent Hill fog.

Hide it, reuse it or design around it: what teams did when the machine said no. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/hardware-limits-as-creative-catalysts/

## Symptoms

- frame time runs out when you look into the distance
- things pop in at the far edge
- the download or memory use is too big
- only a few enemies fit and the levels feel empty
- fog or a retro filter was added and it is still slow

## Use it when

Use it when the target device cannot hold what you designed, or when time and team size are the real ceiling. First measure which budget is over, then choose: hide, reuse or redesign. Do not copy an old machine's limits unless you want what they do to the game.

## Not when

Do not imitate an old console's limits without an effect the player can feel. Do not hide information the player needs to act on.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Draw distance and fog: how much is submitted and how much the player can plan ahead
- Camera freedom: a track or path bounds what can ever be seen
- Occluders and level layout: what each viewpoint costs
- Reuse (tiles, meshes turned and scaled): storage against visible repetition
- Generation from seeds: storage against hand-made control
- Art style that reads at low resolution or low polygon counts: what detail is needed at all
- Encounter design (fewer, more distinct enemies): load against crowd feeling

## Shipping bar

What a shipped version does that a first working version leaves out: A polygon budget per view is fixed, and the camera path and level geometry are built so that no reachable viewpoint exceeds it, with scenery hiding what lies beyond.

Signs of the first-try version, to look for in a render or a run:
- the budget is checked only at the start position
- fog was added but the hidden objects are still drawn
- the frame rate drops when the camera turns to a long view

Measured cost: Crash Bandicoot on the original PlayStation: at most 800 polygons visible from any position (1,300 in the two sequels).

From [Making Crash Bandicoot – part 3](https://all-things-andy-gavin.com/2011/02/04/making-crash-bandicoot-part-3/).

## Targets and checks

Record frame time and memory on the target device along a fixed camera path, before and after. Walk the path and list every visible pop-in. Check that the farthest threat the player must react to is still visible at the new distance.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Measure which budget is over on the target device before changing the design. Then pick one of three answers and say which: hide what cannot be drawn, reuse or generate what cannot be stored, or redesign so the limit is not reached. State what the player will see differently and measure the same spot again.

- **Unity:** Pair RenderSettings.fog with Camera.farClipPlane for distance, and use Camera.layerCullDistances to drop small objects sooner than large ones. Fog alone does not stop anything being drawn.
- **Unreal:** Cover distance with Exponential Height Fog, and confirm with the profiler that hidden objects are culled, because fog alone does not stop them being drawn.
- **Godot:** Set fog on the Environment (fog_enabled, FOG_MODE_DEPTH), shorten Camera3D.far and give props a GeometryInstance3D.visibility_range_end. Fog alone does not stop anything being drawn.

## Traps

Adding fog, low resolution or a pixel filter before measuring, so the limit is imagined. Hiding what the player needs to see to make a fair choice. Optimizing everything when one budget is over. Expecting fog to save frame time when the hidden objects are still drawn.

## In VR

Fog and a short far plane can cover a tight budget, but things near the player are seen in stereo and at arm's length, so cheap stand-ins show there first.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Making Crash Bandicoot – part 3](https://all-things-andy-gavin.com/2011/02/04/making-crash-bandicoot-part-3/) (Andy Gavin, 2011). A camera on a track, visibility worked out in advance and a polygon budget for every view.
- [Making Crash Bandicoot – part 5](https://all-things-andy-gavin.com/2011/02/06/making-crash-bandicoot-part-5/) (Andy Gavin, 2011). Empty levels, too few enemies, and the crates that fixed both.
- [New Super Mario Bros.: Volume 1, why Mario wears overalls](https://iwataasks.nintendo.com/interviews/wii/nsmb/0/1) (Satoru Iwata, Shigeru Miyamoto). Mario's look explained pixel by pixel.
- [The Pitfalls Of Atari Development: The Industry's First Platformer](https://gameinformer.com/b/features/archive/2013/08/02/the-pitfalls-of-atari-development-a-retrospective-on-the-industry-s-first-platformer) (Game Informer, 2013). David Crane's screens computed from numbers inside 4 KB.
- [Twisting the system seeds](https://elite.bbcelite.com/deep_dives/twisting_the_system_seeds.html) (Mark Moxon). How Elite's source code grows its galaxies from three numbers.
- [Turok: Dinosaur Hunter, the N64's other must-have FPS](https://www.timeextension.com/features/the-making-of-turok-dinosaur-hunter-the-n64s-other-must-have-fps) (Time Extension). A team member on fog as the way to get the frame rate up.
- [E3 2001: Interview with Akira Yamaoka, Takayoshi Sato and Akihiro Imamura](https://www.silenthillmemories.net/creators/interviews/2001.05.17_yamaoka_sato_imamura_ign_en.htm) (IGN, 2001). The Silent Hill team on fog and darkness as fear of the unseen.
- [Silent Hill](https://en.wikipedia.org/wiki/Silent_Hill_(video_game)) (Wikipedia contributors). Fog and darkness as cover for hardware limits and pop-in.
- [Tomohiro Nishikado on making Space Invaders and what makes games fun](https://www.timeextension.com/features/tomohiro-nishikado-on-making-space-invaders-and-what-makes-games-fun) (Time Extension). The limit its author still regrets.
- [NES / Famicom Architecture](https://www.copetti.org/writings/consoles/nes/) (Rodrigo Copetti). How NES backgrounds are built from shared tiles.

Shipped games:

- **Prince of Persia**: When there is no room for new art, ask what one instruction can make out of art you already loaded. [How Prince of Persia Defeated Apple II's Memory Limitations](https://www.youtube.com/watch?v=sw0VfmXKq54)
- **RollerCoaster Tycoon**: Draw what you can in advance, write the busy code tightly, and let a cheap guest behavior pass for a human flaw. [Interview with RollerCoaster Tycoon's Creator, Chris Sawyer](https://medium.com/atari-club/interview-with-rollercoaster-tycoons-creator-chris-sawyer-684a0efb0f13)
- **Super Mario Bros.**: Arrange the space so that a player who panics still gets the good thing and learns from the result. [Iwata Asks: Letting Everyone Know It Was A Good Mushroom](https://iwataasks.nintendo.com/interviews/wii/nsmb/0/3)
