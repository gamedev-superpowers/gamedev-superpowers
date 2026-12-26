# Single-pass stereo

Also called: single pass instanced, multiview, instanced stereo, OVR_multiview, mobile multiview, stereo instancing, multi-pass stereo, stereo rendering mode, double draw calls VR, SPI, UNITY_VERTEX_OUTPUT_STEREO, render both eyes.

Both eyes in one draw. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/single-pass-stereo/

## Symptoms

- CPU render thread doubles in VR
- a custom shader only shows in one eye
- post effect is offset or missing in the right eye
- draw calls twice as high as the flat build

## Use it when

In every VR title. Multi-pass is a fallback for old hardware or for debugging a shader that is broken in one eye.

## Not when

Do not leave multi-pass on as the answer to one-eye shader bugs: switch to it only to confirm the bug is a missing stereo macro, then fix the shader. Do not enable single-pass on hardware or APIs that do not support it. It only cuts CPU and draw cost, so check the CPU render time before switching modes to chase a GPU problem. Do not judge draw calls in the flat editor view; measure in the headset.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- How the second eye is drawn: twice, instanced or multiview
- Hidden-area mesh, which removes pixels before shading
- What is shared between eyes: culling, shadows, simulation
- Passes and effects that still run once per eye
- Eye buffer resolution and MSAA, which often outweigh the draw call saving
- Whether the frame is CPU or GPU bound: instancing mostly helps the CPU

## Shipping bar

What a shipped version does that a first working version leaves out: Valve's The Lab draws both eyes by instancing the geometry, which takes half the API calls of submitting the scene twice and keeps vertex and texture reads coherent. It also stencils out the pixels the lenses can never show, about 17% of the fill, and trims the distortion mesh by another 15% of its pixels.

Signs of the first-try version, to look for in a render or a run:
- The frame capture shows every draw call twice, one per eye
- The corners of each eye buffer are fully shaded though the lens never shows them
- A geometry shader is used to duplicate triangles for the second eye

Measured cost: At 1512x1680 per eye and 90 Hz the stencil mesh takes the pixel load from 457 to 378 million per second.

From [Advanced VR Rendering](https://media.steampowered.com/apps/valve/2015/Alex_Vlachos_Advanced_VR_Rendering_GDC2015.pdf).

## Targets and checks

Print the active stereo rendering mode at startup (assert Single Pass Instanced or Multiview) and log draw calls and CPU render-thread ms per frame in the headset, then compare with multi-pass on the same scene; expect roughly half the draw calls. Capture both eyes for every custom shader and post effect and assert each eye shows the effect. Put a marker that only the right eye should show in a screen-space effect and check it appears in the right eye and not the left. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Use single-pass instanced (multiview) stereo, make every custom shader stereo-aware (use the engine's stereo macros for eye index and matrices), render post-processing into texture arrays per eye, and check every custom effect in both eyes in the headset or with the stereo preview.

- **Unity:** XR Plug-in Management → Stereo Rendering Mode = Single Pass Instanced (Multiview on Android). Custom shaders need UNITY_VERTEX_INPUT_INSTANCE_ID / UNITY_VERTEX_OUTPUT_STEREO and the setup macros; use TEXTURE2D_X for screen textures.
- **Unreal:** Project Settings → Rendering → VR: Instanced Stereo (PC/console) and Mobile Multi-View (Quest). Custom HLSL uses ResolvedView / the stereo view index.
- **Godot:** Multiview is used automatically with OpenXR (Vulkan); custom shaders use VIEW_INDEX and the per-view matrices.

## Traps

A custom shader without the stereo macros: it renders in one eye only or at the wrong depth in the other. Screen-space effects that sample the whole texture instead of their eye's slice. Comparing draw calls in the editor's flat view and assuming the headset matches.

## In VR

Quest: use Multiview. PSVR2: use the single-pass mode the engine's PS5 XR plugin offers; its documentation is only open to licensed developers. PC VR: single pass instanced in Unity, Instanced Stereo in Unreal.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Single Pass Instanced rendering](https://docs.unity3d.com/Manual/SinglePassInstancing.html) (Unity, 2024). How Unity draws both eyes with one instanced call, and the shader macros custom shaders need.
- [OVR_multiview extension](https://registry.khronos.org/OpenGL/extensions/OVR/OVR_multiview.txt) (Khronos Group, 2016). The multiview extension used by mobile VR: one draw renders to several array layers with a per-view matrix.
- [Advanced VR Rendering](https://media.steampowered.com/apps/valve/2015/Alex_Vlachos_Advanced_VR_Rendering_GDC2015.pdf) (Alex Vlachos (Valve), 2015). Page 12 ranks four ways to draw two eyes. Valve shipped the third, sending the commands twice, and names instancing as better: half the API calls.
- [Turing Multi-View Rendering in VRWorks](https://developer.nvidia.com/blog/turing-multi-view-rendering-vrworks/) (Swaroop Bhonde (NVIDIA), 2018). How one draw renders several views (up to four) with per-view positions; covers canted and wide-FOV headsets.

Shipped games:

- **The Lab / SteamVR**: A stencil mesh over the hidden corners cut the pixels to fill by 17%. Submitting draw calls 2 ms before vsync won back 1.5 to 2.0 ms of idle GPU time. Valve submitted its command buffers once per eye at the time, and rated instancing better because it halves the API calls. [Advanced VR Rendering](https://www.gdcvault.com/play/1021771/Advanced-VR)
