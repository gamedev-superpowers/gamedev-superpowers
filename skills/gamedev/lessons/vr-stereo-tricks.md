# Hidden-area mesh and adaptive quality

Also called: hidden-area mesh, visibility mask, occlusion mesh, stencil mesh, adaptive quality, render viewport scale, lens distortion, early depth test, radial density masking, stencil mask, dynamic resolution, GPU timer.

Skip the pixels no eye can see, and shrink the rest before a frame is late. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/vr-stereo-tricks/

## Symptoms

- headset frame drops when smoke or an explosion fills the view
- GPU time in VR spikes for a few frames and the picture judders
- VR game runs well on one graphics card and stutters on another
- dark rim or black halo at the edge of the headset view after adding bloom
- text in the headset gets blurry when the scene is busy
- resolution in the headset jumps up and down
- VR game drops frames when the player leans into something

## Use it when

Use the hidden-area mesh in every headset game that draws with a depth buffer. It costs one small mesh per eye. Add adaptive quality when GPU time varies with what the player looks at, which is nearly always on PC, where one build meets many GPUs. Neither helps when the CPU is late: fewer pixels do not shorten game code or draw submission. Where pixel shading is still the limit and the platform has no foveation, look at radial density masking: it skips a checker pattern of small pixel blocks near the edge and rebuilds them from their neighbors. It saved 5 to 15 percent in Valve’s Aperture Robot Repair, and with cheap shaders the rebuilding can cost more than it saves.

## Not when

Do not add either one to a CPU-bound frame. Quick test: halve the render scale; if GPU time barely moves, pixels are not the problem. Do not scale below about 0.8 when the game has text to read. Do not average GPU time over many frames before a drop, because the late frames have already been shown by then. Do not write a second mask on top of the engine's. Do not mask the spectator view or a recording with the same mesh. Do not switch shadows or highlights off on the fly to save time, because players see it at once. If the platform has a separate layer for the interface, draw text there at full size.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- hidden-area mesh: removes a fixed share of every pixel pass
- render scale: changes pixel cost with the square of the scale
- foveated rendering: lowers shading cost toward the edges and keeps the size
- radial density masking: skips part of the edge shading and adds a filter pass
- overdraw from smoke and particles: often the cause of the spike itself; draw fewer or half-size layers
- MSAA level: changes memory and bandwidth
- post effects: every full-screen pass pays for the whole buffer again
- reprojection: hides a late frame and does not make it cheaper
- CPU submission: if the GPU starts late, no pixel saving brings the frame back

## Shipping bar

What a shipped version does that a first working version leaves out: Valve's Aperture Robot Repair steps through eleven levels, from 8x MSAA at 1.4 times the resolution down to 4x MSAA at 0.65 with radial density masking. The text-friendly version stops at 0.81 and turns on interleaved reprojection there. It keeps the GPU between 70% and 90% busy, drops two levels on a single frame over 90% or a predicted one, rises one level after three frames under 70%, and waits two frames after each change.

Signs of the first-try version, to look for in a render or a run:
- The size only falls after several late frames, because the timer is averaged
- A hitch at each size change, because the eye buffer is allocated again
- The size climbs back to the level that was too expensive and drops again, over and over
- The GPU is planned to 100% of the frame, with nothing left for the compositor and the desktop
- Frame rate held by reprojection during ordinary play

Measured cost: With one build, a GeForce GTX 970 stays at or above 4x MSAA at 1.0, a GTX 980 Ti spends 95% of the experience at 8x MSAA at 1.4, and a GTX 680 stays at or above the lowest level. The 8x target at 1.4 takes 342 MB per eye.

From [Advanced VR Rendering Performance](https://media.steampowered.com/apps/valve/2016/Alex_Vlachos_Advanced_VR_Rendering_Performance_GDC2016.pdf).

## Targets and checks

Mesh: capture one eye buffer with the mesh on and one with it off from a fixed pose, and compare them after the lens warp; no visible pixel may differ. Compare pixel shader invocations; Valve measured 17% fewer on its 2015 headset, and other lenses differ. Adaptive quality: log GPU ms, level and late frames on a scripted path with the heaviest effect. Late frames should be zero while the level is above the lowest, GPU time should sit between 70% and 90% of the budget, and the level must not alternate between two values in a still scene. Confirm no render target is created during play. Read the smallest in-game text at the lowest level, in the headset. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Confirm the frame is GPU-bound before starting. Hidden-area mesh: check whether the engine already draws one (Unity does by default) and only write your own in a custom renderer. Query it per eye from the runtime (OpenXR xrGetVisibilityMaskKHR with HIDDEN_TRIANGLE_MESH, OpenVR GetHiddenAreaMesh), accept a count of zero, and query again on XrEventDataVisibilityMaskChangedKHR. OpenXR vertices lie on the z = -1 plane of the view, so transform them with that eye's projection matrix, then force depth to the near value (0, or 1 with reversed Z). Draw it first in every depth-tested pass that covers the eye buffer, with depth write on and culling off. Use the visible-area mesh instead of a full-screen triangle for post effects. Adaptive quality: allocate the eye target once at the largest scale and change only the viewport. Build levels 15% apart in pixel count from about 0.8 to 1.4. Read GPU time from timer queries. With B = 1000 / refresh rate: last frame over 0.90 B, drop two levels; last frame over 0.85 B and its linear extrapolation over 0.90 B, drop two levels; last three frames under 0.70 B, rise one level; wait two frames after every change. At the lowest level, fall back to the runtime's reprojection instead of a smaller picture. Pass the used viewport size to every shader that samples the eye buffer. If pixel shading still dominates and no foveation is available, mask 2 x 2 pixel blocks in a checker pattern outside a radius, rebuild them with a filter, and keep it only if the total GPU time falls.

- **Unity:** XRSettings.useOcclusionMesh is on by default. Leave it on, and raise XRSettings.occlusionMaskScale if a blur reads the black corners. Set XRSettings.eyeTextureResolutionScale once to the largest scale (this allocates) and change XRSettings.renderViewportScale from 0 to 1 while playing. renderViewportScale does not support deferred rendering.
- **Unreal:** The XR plugin supplies the mesh. vr.HiddenAreaMask 0 turns it off, which is the quick test for a dark rim caused by a post-process material. For the size, use r.DynamicRes.OperationMode with r.DynamicRes.MinScreenPercentage, MaxScreenPercentage and FrameTimeBudget, and check on the headset that the eye buffer really changes. Turn on Instanced Stereo, and where the hardware has variable rate shading use xr.VRS.FoveationLevel.
- **Godot:** From 4.4, add an OpenXRVisibilityMask node as a child of XRCamera3D; it is not automatic. It draws nothing when the runtime has no mask. Change the size through the viewport's scaling_3d_scale. OpenXRInterface.render_target_size_multiplier must be set before the interface starts, so it cannot be the adaptive control.

## Traps

Drawing the mask after the scene, which hides the corners but saves nothing. Drawing the sky or a full-screen effect with the depth test off, so it shades the corners anyway. Blur and bloom that read the black corners and pull a dark rim into view. Creating a new render target at every size change, which causes the hitch it was meant to prevent. Steering by frame rate: with vertical sync on, a 6 ms frame and an 11 ms frame both read 90. Relying on reprojection to hold the frame rate. Testing on one headset and assuming its mask and resolution.

## In VR

This lesson is VR-specific. Stack it with foveated rendering: the mesh removes the corners, foveation makes the rest of the edge cheaper, and adaptive quality absorbs what still varies.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Advanced VR Rendering Performance](https://media.steampowered.com/apps/valve/2016/Alex_Vlachos_Advanced_VR_Rendering_Performance_GDC2016.pdf) (Alex Vlachos (Valve), 2016). Pages 41 to 47: how late the timer is, the three rules with their thresholds, the level tables, the floor for text and the memory each size takes.
- [Advanced VR Rendering](https://media.steampowered.com/apps/valve/2015/Alex_Vlachos_Advanced_VR_Rendering_GDC2015.pdf) (Alex Vlachos (Valve), 2015). Page 59 shows the hidden-area mesh and its 17% saving at 1512x1680 per eye. Pages 60 to 64 cut the same corners from the lens warp pass.
- [The Lab Renderer: ValveCamera.cs](https://github.com/ValveSoftware/the_lab_renderer/blob/master/Assets/TheLabRenderer/Scripts/ValveCamera.cs) (Valve, 2016). The controller Valve published for Unity. UpdateAdaptiveQuality holds every threshold and wait, and InitializeAdaptiveQualityScale builds the levels.
- [XrVisibilityMaskKHR](https://registry.khronos.org/OpenXR/specs/1.1/man/html/XrVisibilityMaskKHR.html) (Khronos Group, 2026). The mask as OpenXR returns it: 2D points on the z = -1 plane that need the eye's own projection matrix.
- [IVRSystem::GetHiddenAreaMesh](https://github.com/ValveSoftware/openvr/wiki/IVRSystem::GetHiddenAreaMesh) (Valve, 2015). Draw it before the scene, into stencil or near depth, with culling off because the winding differs between headsets and eyes.
- [XRSettings.occlusionMaskScale](https://docs.unity3d.com/ScriptReference/XR.XRSettings-occlusionMaskScale.html) (Unity, 2026). Why a blur needs a mask that is a little larger than the lens, and what the extra pixels cost.
- [OpenXR visibility mask extension](https://github.com/godotengine/godot/blob/master/modules/openxr/extensions/openxr_visibility_mask_extension.cpp) (Godot Engine contributors, 2026). A short, complete version: fetch the mesh, place it with the eye's projection, force the depth and handle the changed event.
- [XRSettings.useOcclusionMesh](https://docs.unity3d.com/ScriptReference/XR.XRSettings-useOcclusionMesh.html) (Unity, Description). The switch in Unity and why some effects need it off.
- [OpenXRVisibilityMask](https://docs.godotengine.org/en/stable/classes/class_openxrvisibilitymask.html) (Godot Engine contributors, Description). The same mask as a node in Godot.
- [XR Performance Features in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/xr-performance-features-in-unreal-engine) (Epic Games, Variable rate shading and instanced stereo). Unreal's fixed foveation settings and their limits.

Shipped games:

- **The Lab / Aperture Robot Repair**: Adaptive quality changes resolution and MSAA from measured GPU time: drop two levels when a frame passes 90% of the budget, raise one after three frames under 70%. With it, Robot Repair held 90 fps on an NVIDIA 680. Reprojection is only the last resort. [Advanced VR Rendering Performance](https://www.gdcvault.com/play/1023522/Advanced-VR-)
- **The Lab / SteamVR**: A stencil mesh over the hidden corners cut the pixels to fill by 17%. Submitting draw calls 2 ms before vsync won back 1.5 to 2.0 ms of idle GPU time. Valve submitted its command buffers once per eye at the time, and rated instancing better because it halves the API calls. [Advanced VR Rendering](https://www.gdcvault.com/play/1021771/Advanced-VR)
