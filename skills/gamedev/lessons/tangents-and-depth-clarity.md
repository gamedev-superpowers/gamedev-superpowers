# Tangents and depth clarity

Also called: tangent, overlap, figure-ground, border ownership, aerial perspective, depth cues, rim light, kissing edges.

When two edges only just touch, the picture goes flat. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/tangents-and-depth-clarity/

## Symptoms

- players misjudge distance or miss jumps
- the scene looks flat
- a pole seems to grow out of a character's head
- platforms blend into the background
- objects look stuck together
- something feels stuck
- flat depth

## Use it when

When playtesters misjudge a jump or a distance, when a prop seems glued to the background, in key art and store screenshots, and above all in side views, top-down views and fixed cameras, where you control the frame and little parallax comes to the rescue.

## Not when

Flat, graphic and isometric styles sometimes touch edges on purpose. A free camera creates passing tangents all the time: do not chase ones that vanish with one step. Heavy fog or depth of field can hide gameplay that the player needs to see far away.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Placement: move, rotate or resize one object until outlines clearly gap or overlap.
- Camera: height, angle and field of view change which edges coincide.
- Value step: a near shape against a clearly lighter or darker far one.
- Haze and contrast falloff with distance.
- Rim light or outline on the few things that must never merge.
- Cast and contact shadows: they show what stands where.
- Parallax and motion: they reveal depth over time, not in a still frame.

## Targets and checks

Capture the common views in grayscale. No two important outlines sit within a few pixels of touching without overlap, and near, middle and far read as separate values. Ask testers which of two marked objects is nearer; wrong or slow answers mark a problem. Log missed jumps per location before and after. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

For every fixed or common camera view, find outlines that touch or run together without clearly overlapping, including against the screen edge: prop tops on horizon or ledge lines, poles behind heads, platform edges that continue a background line. Move, rotate or resize one element until there is either a clear gap or a clear overlap. Then separate depth layers so each steps in value from the next, and lower contrast and saturation with distance. Keep rim light or outlines for characters and interactables.

- **Unity:** Use the Fog settings in the Lighting window for haze (the built-in fog is not available with the Deferred path), and give characters their own Rendering Layer so a rim or back light can reach them and skip the set.
- **Unreal:** Add Exponential Height Fog for aerial separation, and use Lighting Channels for a back light that hits characters and not the set. A Post Process Material that reads scene depth can draw or shade depth steps.
- **Godot:** Enable Environment fog and raise fog_aerial_perspective. Separate characters with the StandardMaterial3D rim property, or with a light whose light_cull_mask includes only their layer.

## Traps

Nudging by a pixel instead of committing to a gap or an overlap. Lining a horizon or a ledge up with a character's head. Letting the far edge of a jump merge with a background line of the same value. Putting rim light on everything, so nothing separates. Fixing the screenshot camera and never walking the level. Fixing it by adding an outline. Missing the ones along the frame edge.

## In VR

Head motion and stereo settle many overlaps up close and help much less far away. Check distant silhouettes in the headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Tangencies](https://gurneyjourney.blogspot.com/2009/05/tangencies.html) (James Gurney, 2009). A painter shows what a tangent is and why it cancels the illusion of depth.
- [Tangencies in Real Life](https://gurneyjourney.blogspot.com/2010/11/tangencies-in-real-life.html) (James Gurney, 2010). The same accident in photographs, fixed by moving the viewpoint or the objects.
- [Illustrative Rendering in Team Fortress 2](https://steamcdn-a.akamaihd.net/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf) (Jason Mitchell, Moby Francke, Dhabih Eng, 2007). Rim highlights and restrained backgrounds that keep character edges distinct.
- [Coding of Border Ownership in Monkey Visual Cortex](https://doi.org/10.1523/JNEUROSCI.20-17-06594.2000) (Hong Zhou, Howard S. Friedman, Rüdiger von der Heydt, 2000). How early the visual system decides which side of an edge is the object.
- [Image enhancement by unsharp masking the depth buffer](https://doi.org/10.1145/1141911.1142016) (Thomas Luft, Carsten Colditz, Oliver Deussen, 2006). A post process that uses the depth buffer to find depth steps and adds local contrast there.
- [Environment and post-processing](https://docs.godotengine.org/en/stable/tutorials/3d/environment_and_post_processing.html) (Godot Engine). Engine controls for depth fog, aerial perspective and depth of field.
- [How to Draw](https://designstudiopress.com/products/how-to-draw) (Scott Robertson and Thomas Bertling, 2013). Perspective and form drawing from the ground up, the base under any judgement about depth.
- [Framed Ink](https://designstudiopress.com/products/framed-ink) (Marcos Mateu-Mestre, 2010). Many good examples of clean overlaps.
- [Creative Illustration](https://openlibrary.org/works/OL11359038W) (Andrew Loomis, 1947). Placement and overlap in illustration.
