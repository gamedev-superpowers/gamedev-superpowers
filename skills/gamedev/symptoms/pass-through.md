# Things pass through walls or leak

Open this page when the symptom could come from several areas and the checks in translator.md did not settle it.

**Check first:** What gets through: an object, light, sound, the view or a neighboring texture? Each belongs to a different system, so fixing colliders only helps with the first.

Then match what the user sees to the lines below. More than one can apply. Skip areas the project does not have (no network code, no VR, no physics engine).

## What a game is made of

- cheaters see through walls or read the opponent's cards: [Information and randomness](../lessons/information-uncertainty-and-randomness.md)

## Moving a character

- the dash goes through walls: [Dash and dodge roll](../lessons/dash-and-dodge-roll.md)
- the rope goes through walls: [Grappling hooks and ropes](../lessons/grappling-hooks-and-ropes.md)

## Cameras

- the camera clips through walls: [Third-person camera mistakes](../lessons/camera-mistakes.md)

## Combat

- enemies get pushed through walls: [Knockback and launch](../lessons/knockback-and-launch.md)

## Aiming and shooting

- aim assist works through walls: [Aim assist](../lessons/aim-assist.md)
- my gun clips through walls: [First-person weapons](../lessons/weapon-viewmodels.md)
- bullets pass through walls; fast projectiles miss thin objects: [Projectiles and ballistics](../lessons/projectiles-and-ballistics.md)

## HUDs and menus

- I can open doors through walls: [Interaction prompts](../lessons/interaction-prompts.md)

## Sprites and pixel art

- frames bleed into each other: [Sprite sheet animation](../lessons/sprite-sheet-animation.md)

## 3D modeling

- lightmap artifacts or bleeding: [UV mapping](../lessons/uv-mapping.md)
- mip bleeding between strips: [Trim sheets](../lessons/trim-sheets.md)

## Effects

- the beam goes through walls: [Lightning and beams](../lessons/lightning-and-beams.md)

## Sound and music

- sounds behind walls sound like they are in the room: [Audio attenuation](../lessons/audio-attenuation.md)
- you hear enemies clearly through solid walls; a sound behind a pillar is as loud as one in plain view; sounds in another room seem to come through the wall instead of the doorway: [Sound occlusion and obstruction](../lessons/sound-occlusion.md)

## Math you can see

- guard spots me through walls: [Dot product](../lessons/dot-product.md)

## Gameplay systems

- the highlighted movement range goes through walls: [Square and hex grids](../lessons/grid-and-hex-movement.md)
- units can see through walls: [Fog of war](../lessons/fog-of-war-and-line-of-sight.md)

## Collisions

- raycasts miss thin or fast targets; bullets go through walls when the gun touches them: [Raycasting](../lessons/raycasting.md)
- bullets or fast objects pass through walls; thin colliders are ignored at high speed: [Tunneling](../lessons/tunneling.md)

## Physics

- smoke goes through walls: [Real-time water and smoke](../lessons/real-time-fluids.md)

## AI and navigation

- enemies see me through walls: [Sense, think, act](../lessons/sense-think-act.md)
- enemies see me through walls; guards hear me through walls: [Perception and stealth](../lessons/perception-and-stealth.md)

## Textures

- edges bleed neighboring sprites: [Texture atlas](../lessons/texture-atlas.md)
- neighboring glyphs leak into each other as faint lines: [Signed distance fields](../lessons/signed-distance-fields.md)

## Bounced light and ray tracing

- light leaks through walls into a dark room: [Global illumination](../lessons/global-illumination.md)
- dark lines or light leaks along mesh seams and corners: [Lightmaps (baked lighting)](../lessons/lightmaps.md)
- indirect light leaks through a wall: [Dynamic bounce light with DDGI and Lumen](../lessons/dynamic-gi.md)

## Big scenes

- the camera sees through walls at certain angles (leaks): [BSP trees](../lessons/bsp-trees.md)

## VR

- hands go through walls and tables; held weapons pass through shields and enemies: [Physics hands](../lessons/physics-hands.md)

## Accessibility and translation

- deaf players can't hear enemies coming: [Subtitles and captions](../lessons/subtitles-and-captions.md)

## Engines that changed games

- Sprites show through walls in a grid renderer: [Before Wolfenstein: Hovertank and Catacomb 3-D](../lessons/first-raycasters.md)
- Ceiling leaks through a doorway: [Inside the DOOM renderer](../lessons/doom-renderer.md)
- The bake reports a leak: [Building Quake's PVS](../lessons/quake-pvs-build.md)
- Seams or bleeding between lightmapped walls: [Quake II: from surface cache to GPU lightmaps](../lessons/quake2-hardware-lightmaps.md)
