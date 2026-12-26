# Portal rendering

Also called: portals, portal culling, cell and portal, see-through portals, Portal game, Rooms and Portals, SceneCapture2D, render-to-texture portal, oblique near plane, doorway rendering, stencil portal, Luebke and Georges.

Look through a doorway or a mirror by rendering only what fits through it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/portal-rendering/

## Symptoms

- objects behind a mirror or portal show up inside it
- frame time doubles whenever a portal is on screen
- a flash or black frame when walking through a portal
- distant geometry seen through a portal flickers
- facing portals freeze the game or show garbage at the deepest level

## Use it when

Indoor levels with clear rooms and doorways (culling), and gameplay or visual effects that need a true view into another space: mirrors, security cameras, portals, magic windows. For shiny floors or water, screen-space or planar reflections are usually cheaper.

## Not when

Don't render a second camera for every window or mirror. Each see-through portal re-renders the scene, so keep to one or two on screen, and use cheaper fakes for decoration: a cubemap, a planar or screen-space reflection, or a painted interior. For culling, skip runtime portal culling if baked occlusion culling or the engine's own occlusion works. Cap recursion at depth 2. On mobile VR, two eyes multiplied by recursion rarely fits the budget.

## Targets and checks

Count scene renders per frame (Unity Frame Debugger, RenderDoc, Unreal `stat scenerendering`, Godot's render monitors) and compare against one main view plus one render per actual virtual view in the recursion tree, and falls when portals are off screen or tiny. Walk through a portal slowly and capture every frame: no one-frame flash, no object visible from behind the destination plane, and velocity rotated to match. Put two portals facing each other and confirm recursion stops at the cap and draws the fallback colour. Look for z-fighting in far geometry while the oblique projection is active. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Implement see-through portals: for each visible portal (frustum test plus screen size above a threshold), use rigid portal frames with local +Z outward and +Y up. Compute virtualCam = otherPortal.world * rotateY(180 degrees) * inverse(thisPortal.world) * currentCam.world, build an oblique projection whose near plane is the destination portal plane, and render into either a stencil-masked region of the main target or a render texture sampled in screen space on the portal mesh. Recurse to depth 2 at most, drawing a flat fallback color at the limit. Also cull the scene through cells and portals: clip the view rectangle by each portal's screen bounds and only recurse into neighbors whose rectangle is non-empty and which are absent from the current path. Start a new path in the exit cell for each virtual view.

- **Unity:** No built-in portal culling; use GPU occlusion culling or your own cell graph for that. For see-through portals render a second Camera into a RenderTexture (or stencil via a URP Render Objects feature) and use Camera.CalculateObliqueMatrix for the near plane.
- **Unreal:** Turn on Project Settings > Rendering > Support global clip plane for Planar Reflections. For windows and portals use a SceneCapture2D with a render target, and set bEnableClipPlane, ClipPlaneBase and ClipPlaneNormal on its component so nothing between the virtual camera and the exit portal is drawn; for mirrors use a Planar Reflection actor. Both render the scene again, so limit capture size and update rate.
- **Godot:** Godot 4: a SubViewport with its own Camera3D, shown on the portal mesh via a ViewportTexture; Camera3D has no tilted near plane or custom projection, so discard everything between the virtual camera and the exit portal in the fragment shader of the materials around it. Godot 3.x has the Rooms and Portals culling system.

## Traps

Clipping with a user clip plane only on some shaders, so objects behind the destination portal leak into the view. Forgetting the oblique near plane hurts depth precision, giving z-fighting far away. Unlimited recursion when two portals face each other. Rendering portals that are tiny on screen at full cost. Teleporting the player through a portal without also transforming velocity, and showing a one-frame flash when the camera crosses the portal plane because the near plane clips the portal mesh.

## In VR

In VR a portal needs two virtual cameras, one per eye, each with its own oblique projection; a single mono render looks flat and wrong in depth. That doubles the cost, so cap recursion at 1 on standalone headsets like Quest and lower the portal render resolution. Walking through a portal also teleports the player's view, which can be uncomfortable; keep orientation changes small or fade. The same applies on PC VR and PSVR2.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Portals and mirrors: simple, fast evaluation of potentially visible sets](https://doi.org/10.1145/199404.199422) (David Luebke, Chris Georges, 1995). Runtime cell-and-portal culling: shrink the view through each portal's screen-space box, and handle mirrors as portals into a reflected cell.
- [Visibility preprocessing for interactive walkthroughs](https://doi.org/10.1145/127719.122725) (Seth J. Teller, Carlo H. Séquin, 1991). Splits a building model into cells joined by portals and works out offline which cells can ever see which; the basis of PVS in Quake-era engines.
- [Oblique View Frustum Depth Projection and Clipping](https://terathon.com/lengyel/Lengyel-Oblique.pdf) (Eric Lengyel, 2005). Turns the near plane into the portal or mirror plane by editing the projection matrix, so nothing behind the portal leaks into the view; also covers the depth-precision cost.
- [Coding Adventure: Portals](https://www.youtube.com/watch?v=cWpFZbjtSQg) (Sebastian Lague, 2020). A visual, step-by-step walkthrough of building see-through, walk-through portals in a game engine.
- [Rooms and Portals](https://docs.godotengine.org/en/3.5/tutorials/3d/portals/index.html) (Godot Engine contributors, 2022). A full engine implementation of rooms-and-portals culling, with tips on authoring rooms and the caveats for level designers.

Shipped games:

- **Portal (2007)**: Portal's team drew the scene again from a virtual camera and used a clip plane to cut away everything behind the exit portal. Lengyel's paper, a general method that does not describe Portal's code, gets the same cut by moving the camera's near plane onto the portal. Portal rendered two levels of recursion and faked the next from the last frame. [Oblique View Frustum Depth Projection and Clipping](https://terathon.com/lengyel/Lengyel-Oblique.pdf)
- **COCOON**: Show a small stand-in scene inside the carried object, draw the real second world with another camera only during the jump, and cut that camera down to the pixels the opening can show. [Pondering Orbs: The Rendering and Art Tools of 'COCOON'](https://www.youtube.com/watch?v=_xbGK_5wlfs)
