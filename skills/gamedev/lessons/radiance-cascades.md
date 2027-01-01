# Radiance cascades

Also called: radiance cascades, penumbra condition, radiance interval, Radiant 2D, probe grid, interval merging.

Light every pixel from many small lamps, with rays that each look at one band of distance. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/radiance-cascades/

## Symptoms

- small or distant lights show spokes or streaks
- dynamic 2D lighting needs too many rays per pixel
- global illumination cost grows with the number of lights

## Use it when

Use it when many small or distant lights must light every pixel and you want a cost that does not change with the scene: dynamic 2D lighting, or screen-space global illumination. The paper reports its 2D implementation, Radiant 2D, running in about 30 ms on a GTX 3060 whatever the scene, and names Path of Exile 2 as the most successful practical use, which marches its intervals through screen-space data only. Skip it when a few lights with shadow maps already look right. Skip it too when bounce light must come from geometry that is not on screen: the paper says it is unclear how to compute world-space intervals as cheaply, and hardware ray tracing would cost about ten times more. Expect to tune the spacing, angle count and range of cascade 0, which the paper says takes some fiddling.

## Not when

Do not use it when a few lights with shadow maps or analytic shadows already look right. Do not rely on a screen-space version for light from geometry that is off screen. Do not give cascade 0 a range of many pixels, since four rays cannot cover it. Do not change spacing and direction counts separately and expect the cost to stay equal.

## Targets and checks

Compare with a brute-force reference: 720 rays per pixel on every fourth pixel, and report the mean absolute difference relative to the reference total for both the cascade image and a plain fan using the same ray count. In the demo on its 64 by 56 grid, 4 cascades with range 1 cell give about 12 percent against about 33 percent for the fan; treat that as a sanity level, not a target. Sweep the cascade 0 range from 0.5 to 8 cells and confirm the error has a minimum and then rises. Confirm every cascade casts the same number of rays. Inspect a wall edge and a lamp's shadow edge for banding or halos. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Add radiance cascades to a 2D lighting pass, or to a screen-space pass, as a replacement for casting many rays per pixel. Use N cascades (start with 4). Cascade c has probes 2^c pixels apart, 4^(c+1) directions and a ray interval [L0 (4^c - 1) / 3, L0 (4^(c+1) - 1) / 3]; the last cascade runs to the end of the scene. Start L0 near one pixel. Evaluate from the top cascade down. For each ray, march its interval: a lamp hit stores the lamp's radiance, an opaque hit stores zero, and a miss stores the blend over the four nearest probes of cascade c + 1 of the average of directions 4d to 4d + 3, or zero in the top cascade. Each pixel is the mean of the four directions of cascade 0. Keep bands contiguous with no gap or overlap. Every cascade should hold the same texel count, so one atlas or equal textures works. For a screen-space version, the paper places cascade i probes 2^i pixels apart on the depth buffer, each an octahedral map of about 2^i by 2^i texels. Add a debug view of each cascade's contribution, and log rays and milliseconds per cascade.

- **Unity:** Expect no built-in radiance cascades. Build one compute pass or full-screen pass per cascade into a render-texture atlas and check the per-cascade millisecond cost.
- **Unreal:** Expect no built-in radiance cascades. Lumen uses a different design, so build the cascades as a custom compute or post-process pass.
- **Godot:** Expect no built-in radiance cascades. Build the passes with a compute shader through RenderingDevice, or with one SubViewport per cascade.

## Traps

Making cascade 0 reach too far: a few rays cannot cover a long band, and the penumbra condition fails. Letting bands overlap or leave a gap: each band must start where the last one ended, or light is counted twice or lost. Forgetting that the top cascade runs to the end of the scene, so its rays are cut short. Reading the wrong directions when merging: direction d of cascade c covers directions 4d to 4d + 3 of cascade c + 1. Changing the probe spacing without changing the directions, which breaks the equal ray count per cascade. Judging by eye: compare against a brute-force reference, as the demo does.

## In VR

The source does not discuss stereo. Run a screen-space version for each eye and measure the cost against the frame budget before relying on it.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Radiance Cascades: A Novel Approach to Calculating Global Illumination (work in progress)](https://github.com/Raikiri/RadianceCascadesPaper) (Raikiri (GitHub handle of the paper's author), 2024). The source for this lesson: the penumbra condition, cascade spacing and intervals, merging, the per-cascade cost and the Radiant 2D and Path of Exile 2 notes. The author says the paper was never submitted to a journal. The PDF is in the out_latexmk2 folder.
