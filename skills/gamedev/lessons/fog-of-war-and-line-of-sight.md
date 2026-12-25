# Fog of war

Also called: fog of war, line of sight, field of view, FOV, shadowcasting, visibility, shroud, explored map, vision radius, maphack, wallhack.

What your units see now, what they saw before, and what nobody has seen. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/fog-of-war-and-line-of-sight/

## Symptoms

- units can see through walls
- I get shot by an enemy I cannot see
- the fog never closes again after a unit dies
- the frame rate drops when a big army moves
- the fog edges look like stair steps
- enemies pop into view late around corners online
- units on low ground can see up onto the cliff
- a map hack shows the whole enemy army
- the computer player knows where I am through the fog

## Use it when

Strategy, tactics, roguelikes and survival games where not knowing is part of play: scouting, ambushes, exploring. Keep all three states when the map itself is a secret. Drop "never seen" when the map is public, as on a known arena. For one guard's cone of sight, cast a few rays instead. For light and shadow around free-form walls, use a visibility polygon built from line segments.

## Not when

Do not add fog to a game whose fun is reading the whole board, such as most puzzle games. Do not build a grid system for one guard looking for one player: use raycasts and an awareness meter. Do not rely on hiding units in the renderer in a competitive online game. Do not use a flood fill where walls must cast shadows.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- sight radius: how much map a unit opens and what one update costs
- grid resolution: smoother edges against more cells to update
- algorithm, flood, rays or shadowcasting: which corners and gaps are visible
- symmetry: whether anyone can be attacked by something unseen
- height and blockers: where ambushes can happen
- what explored cells remember: terrain only, buildings or last known units
- update budget per tick: how late a newly seen cell lights up
- upscaling, blur and fade time: whether the edge is smooth and still readable
- server filtering and look-ahead: what a cheat can see against late pop-in
- AI access: whether the computer player obeys the same fog

## Shipping bar

What a shipped version does that a first working version leaves out: The server withholds hidden enemies, reveals them slightly before the player could see them so that latency causes no pop-in, and restores effects that started while a unit was hidden.

Signs of the first-try version, to look for in a render or a run:
- An enemy appears a moment after rounding the corner
- A unit leaving the fog stands in the wrong pose or misses its effect
- A wallhack shows units on the far side of the map

Measured cost: Riot reported under 2% of server frame time for VALORANT's system, down from 50% in the first prototype, after replacing raycasts with a precomputed cell-to-cell visibility table and checking less often.

From [Demolishing Wallhacks with VALORANT's Fog of War](https://www.riotgames.com/en/news/demolishing-wallhacks-valorants-fog-war).

## Targets and checks

Assert symmetry: for random pairs of floor cells at the same height, A sees B exactly when B sees A. After a long random run of moves, deaths and wall changes, rebuild the counts from zero and compare. Put one unit on the very edge of a cliff and one below: the upper one sees down, the lower one does not see up. Time the visibility pass with the largest army. In multiplayer, dump what one client received and confirm hidden units are absent. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Keep visibility as game state per team on the simulation grid, apart from how it is drawn: per cell, a count of viewers and an explored flag. Compute each viewer's field of view with symmetric shadowcasting, with walls and higher ground blocking. Shadowcasting also reports the blockers it hits: leave cells higher than the viewer out of the counts, or units on the edge of a cliff are seen from below. Store the list of cells each viewer added and subtract that exact list before adding a new one. Update a viewer only when its cell, radius or height changes, or a blocker changes within its radius, and spread large batches over several ticks. Draw from a texture with one texel per cell, upscaled or filtered into a narrow soft edge. In multiplayer, have the server leave hidden enemies out of what it sends, with a margin for latency. Add a debug view of the counts.

- **Unity:** Keep the grid in a plain array, write it to a one-channel Texture2D with bilinear filtering and sample it by world position in the ground shader. With Netcode for GameObjects, NetworkObject.CheckObjectVisibility, NetworkShow and NetworkHide decide which clients receive an object.
- **Unreal:** Compute the grid in your own code and upload it to a dynamic texture read by the terrain or a post-process material. For multiplayer, AActor::IsNetRelevantFor decides whether an actor is replicated to a connection; override it with your visibility table.
- **Godot:** Keep the grid in an array, write it to an Image and update an ImageTexture sampled by a canvas or terrain shader. MultiplayerSynchronizer.set_visibility_for and add_visibility_filter limit which peers receive a node.

## Traps

Testing only distance, so walls do nothing. Counting the cliff edge that stopped the view as seen, which shows the units standing on it. Letting one side see and shoot a unit that cannot see back, by accident. Recomputing the old view to subtract it after a wall changed, which leaves counts that never return to zero: keep the list you added. Showing live health or position in a cell that is only explored. Hiding a model while its sound, health bar, selection circle or click target gives it away. Sending an effect once, so a unit leaves the fog in the wrong pose. Blurring so wide that nobody can tell where sight ends.

## In VR

On a tabletop board the player can lean in until each fog texel shows as a blob, so draw the fog finer than the rules grid. Fade cells in and out over a few tenths of a second, and check in the headset that changes to the side do not distract.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Symmetric Shadowcasting](https://www.albertford.com/shadowcasting/) (Albert Ford). A short symmetric field of view algorithm you can step through line by line, with full code at the end.
- [Roguelike Vision Algorithms](https://www.adammil.net/blog/v125_roguelike_vision_algorithms.html) (Adam Milazzo). Names six things a field of view can get wrong and pictures how each common algorithm does on them.
- [A Story of Fog and War](https://www.riotgames.com/en/news/story-fog-and-war) (Riot Games, 2016). How League of Legends got smooth fog edges from a coarse grid without making the rules finer.
- [Demolishing Wallhacks with VALORANT's Fog of War](https://www.riotgames.com/en/news/demolishing-wallhacks-valorants-fog-war) (Paul Chamberlain, 2020). Hiding enemy positions on the server: the pop-in, latency, cost and state bugs that followed.
- [Whose bug is this anyway?!?](https://www.codeofhonor.com/blog/whose-bug-is-this-anyway) (Patrick Wyatt, 2012, Opening section, before the bug stories). The programmer of StarCraft's fog on what it was meant to do with high ground and corners.
- [RTS Fog of War](https://www.jdxdev.com/blog/2022/06/08/rts-fog-of-war/) (jdxdev, 2022). An RTS developer's version with counts per cell and a stored list per unit, so that only units that changed cell are updated.
- [2d Visibility](https://www.redblobgames.com/articles/visibility/) (Amit Patel (Red Blob Games)). The alternative for walls that are line segments, not cells, with interactive diagrams.
