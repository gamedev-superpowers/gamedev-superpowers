# Pre-rendered views and impostors

Also called: impostors, octahedral impostors, imposters, prerendered backgrounds, pre-rendered backgrounds, fixed camera, Resident Evil backgrounds, Donkey Kong Country, sprite rotation sets, Amplify Impostors, Impostor Baker, BX3D.

Render the expensive 3D offline, then play back the picture that matches the current angle. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/prerendered-views/

## Symptoms

- a large sprite needs to look 3D as it rotates on tile hardware
- distant trees or buildings cost too many triangles
- objects pop when switching from mesh to billboard
- want film-quality 3D on hardware that cannot render it live
- character must walk behind scenery in a pre-rendered background
- fixed-camera game looks flat or too expensive to render

## Use it when

Use it when the allowed viewing directions are limited (a fixed camera, a turntable, a far-off card), when the object is expensive and distant (trees, buildings, crowds), or when you want an offline look the hardware cannot render live. Do NOT use it when the camera moves freely close to the object: the number of views grows with the square of the angular detail you want, and flat cards show their thickness up close. Also avoid it for objects that animate or are relit a lot, since every animation frame or light state multiplies the view count. Use LOD meshes and keep impostors as the last LOD.

## Not when

Do not pre-render if the camera is free and can come close, or if the scene changes: moving lights, destruction and animated characters each multiply the number of views. Count the free variables first: angles x light states x animation frames x scales. If that product passes a few hundred frames, or the camera will get within about two object-sizes of the thing, use real meshes with a LOD chain and keep impostors only for far copies. A single pre-rendered background with live 3D characters on top is the smaller step.

## Targets and checks

On a tile target, step through every angle including the wrap. Assert peak resident tiles including other art and peak writes per frame both fit the hardware. Compare each displayed tile map to its baked image. On a modern renderer, compare at the switch distance. Render the real object and the view-based version from 100 random camera directions at the same size, log mean and worst PSNR, and aim for a mean above 30 dB at the switch distance. Print the largest angle between a random direction and its nearest stored frame, and the atlas size in bytes. Orbit slowly and plot the frame-to-frame pixel difference: popping shows as a spike at view boundaries. For a background with depth, walk a test character through the scene and assert it is hidden exactly where the depth map is closer than the character. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build a view-based impostor. Offline: render an object from N x N directions on an octahedral grid (start with 8 x 8 = 64 frames), saving color, alpha, normal and depth for each frame into one atlas. Runtime: map the camera direction in object space onto the grid (in the folding step use a sign that is never 0, or straight down shows the top view), pick the three nearest frames, blend them by barycentric weights, and shift each by its depth to reduce ghosting. Add a slider for N from 2 to 16 and an overlay that colors the frames being blended. Add a lighting mode that uses the stored normals with a runtime light. Print atlas bytes, frames per object, and the largest angle between any direction and its nearest frame.

- **Unity:** There is no built-in impostor baker. Amplify Impostors (Asset Store) bakes spherical, octahedral and hemi-octahedral impostors, and you assign the impostor as the last LOD in a LODGroup. For a fixed-camera game, render the background with a camera matching your game camera's field of view and write the stored depth from a fragment shader (SV_Depth) so live objects sort against it. Test the transition in the Scene view's LOD debugging.
- **Unreal:** The Impostor Baker plugin (Mesh category, built in) bakes Full Sphere or Upper Hemisphere impostors, and Epic uses 12 XY frames (144 total) for distant foliage in Fortnite. Unreal 5.5 and later add GBuffer baking without a material switch, channel packing, presets and a batch renderer. Nanite covers most geometry cases, but impostors still help far foliage and non-Nanite platforms. For fixed cameras use a Scene Capture or Movie Render Queue pass and a depth post process to place live characters.
- **Godot:** No built-in baker; the community Godot-Octahedral-Impostors add-on bakes and renders octahedral impostors. Swap meshes for impostors with GeometryInstance3D visibility ranges (visibility_range_begin and visibility_range_end, with the fade mode set), or write your own LOD node. For fixed-camera backgrounds, draw a texture behind a SubViewport and compare against a depth texture in a spatial shader so characters hide behind scenery.

## Traps

Mismatching the baked camera and the runtime camera (field of view, tilt, pixel aspect), so characters stand off the floor; render the background and the live camera from the same numbers and test with a marker. Baking backgrounds without a depth or mask pass, so the character is always drawn on top of tables and railings. Too few views and no blending, so the object pops whenever the angle crosses a frame boundary. Baking lighting into views you want relit, instead of storing normals and a mask beside the color. Leaving dark or bright halos around impostor edges because transparent pixels hold the wrong color; dilate color into the transparent area before packing. Using an impostor too close or at a grazing angle, where a flat card shows its thickness; switch to the mesh before the object is larger than about a tenth of the screen height.

## Rotating art on a tile machine

Start with the target renderer, its palette, the existing model and the tiles already reserved for the rest of the game. Bake a ring of yaw views. Quantize lighting to the available shades with a repeating ordered dither, cut each view to the native tile size and share identical tiles across angles. Use flips only where supported. Select the nearest view by angle. A background layer can cover more of a scanline than sprites.

Count resident tiles and uploads separately. If the library fits beside existing tiles, load it once and switch map indices. Otherwise reserve two pages. A W by H tile picture needs at most W × H slots per page even without sharing. Shrink it if existing tiles plus both pages exceed capacity. Fill only the hidden page, using the remaining upload allowance each frame. Flip the map when complete. The slowest change takes ceil(changed tiles / spare uploads per frame) frames.

## Variants

View-based techniques, from one picture to many.

- **Pre-rendered sprites** (1994): Render a model offline and ship it as sprite frames. Cost: Memory per frame and per angle. Good: Film-quality look on weak hardware. Watch out: Fixed animation and fixed angles.
- **Rotation sets (Doom-style)** (1993): Store 8 angles of a sprite and pick one from the viewer's angle; mirrored views are shared. Cost: 8 images per animation frame. Good: Cheap and readable. Watch out: Pops between 8 angles, no vertical angle.
- **Fixed-camera backgrounds** (1993-1996): One pre-rendered picture per camera angle, with depth or masks for occlusion. Cost: One image and mask per camera. Good: Cinematic quality with a tiny real-time budget. Watch out: No free camera.
- **Octahedral impostors** (2018): N x N views on an octahedral map, three nearest blended, with depth and normals. Cost: N x N frames per object. Good: One quad stands in for a whole tree at any angle. Watch out: Blurry up close; memory grows with N squared.
- **Shared-tile view codec (BX3D)** (2026): 32 views of a scene that share one tile library; the runtime only picks tiles and scales a sprite. Cost: Offline bake and tile library. Good: Interactive 3D on hardware with no 3D. Watch out: A fixed set of angles and positions.

## In VR

A flat impostor card has no depth cue, and stereo makes it obvious up close, so keep the switch distance larger than in a flat game and use impostors only far away. Pre-rendered backgrounds work for fixed panoramas the head cannot walk through, as stereo panoramas, but any head translation breaks them.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [An Adventure in Pre-Rendered Backgrounds](https://www.jmeiners.com/pre-rendered-backgrounds/) (Justin Meiners and Hunter Rasmussen, 2017). A builder's account of the Resident Evil method with modern tools: matching the camera, rendering depth so live characters can hide behind scenery, shadows and reflections.
- [Impostor Baker Plugin in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/impostor-baker-plugin-in-unreal-engine) (Epic Games, 2026). A shipping pipeline in plain words: full-sphere and hemisphere impostors, a 12 x 12 frame grid for distant foliage, three-frame blending and the cost compared with billboard cards.
- [BX3D Engine for NES](https://www.bxfoundry.com/bx3d/) (Benj Edwards, 2026, How BX3D draws River Fork). River Fork on the NES uses 32 camera angles that share a library of dithered 8 by 8 tiles. Reuse that idea on tile hardware, checking which palette and flip features the target supports.
- [Octahedral Impostors](https://shaderbits.com/blog/octahedral-impostors) (Ryan Brucks, 2018). The article that popularized the octahedral layout in games: mapping a direction to a frame grid, blending nearby frames, and baking depth and normals so impostors can be lit and parallaxed.
- [QuickTime VR: an image-based approach to virtual environment navigation](https://www.cs.princeton.edu/courses/archive/spr01/cs598b/papers/chen95.pdf) (Shenchang Eric Chen, 1995). The classic case for replacing real-time 3D with stored images: panoramas for places and multi-view object movies for things, with the view picked from the user's angle.
- [Donkey Kong Country](https://en.wikipedia.org/wiki/Donkey_Kong_Country) (Wikipedia contributors, Development). How Rare used Silicon Graphics workstations to render 3D models and converted them into SNES sprites on stock hardware.
- [Godot Octahedral Impostors](https://github.com/wojtekpil/Godot-Octahedral-Impostors) (Wojciech Pilarski (wojtekpil)). A readable open-source bake and render implementation for Godot, useful to port to any engine.
- [Amplify Impostors](https://wiki.amplify.pt/index.php?title=Unity_Products:Amplify_Impostors) (Amplify Creations). A Unity bake tool's own settings: spherical, octahedron and hemi-octahedron layouts, and the frame count and texture size choices.
- [Real-Time Rendering, 4th ed.](https://www.realtimerendering.com/) (Akenine-Möller, Haines, Hoffman, Pesce, Iwanicki, Hillaire, 2018, Ch. 13 Beyond Polygons: Fixed-View Rendering, Sprites and Layers). Where the standard reference puts pre-rendered backgrounds, sprites and layered impostors among the ways to replace geometry with images.

Shipped games:

- **Diablo**: Render the models into sprite sheets and map them onto a fixed palette: 128 colors for backgrounds and 128 for everything else, arranged in 16-color ramps from dark to light. Lighting becomes a byte lookup, with up to 16 light levels and the upper half of a color's index giving its hue. ['Diablo': A Classic Game Postmortem](https://www.youtube.com/watch?v=VscdPA6sUkc)
- **RollerCoaster Tycoon**: Draw what you can in advance, write the busy code tightly, and let a cheap guest behavior pass for a human flaw. [Interview with RollerCoaster Tycoon's Creator, Chris Sawyer](https://medium.com/atari-club/interview-with-rollercoaster-tycoons-creator-chris-sawyer-684a0efb0f13)
