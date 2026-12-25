# Rasterization and barycentric coordinates

Also called: barycentrics, edge functions, top-left rule, perspective-correct interpolation.

Decide which pixels a triangle owns, and blend values across it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/rasterization/

## Symptoms

- bright or dark diagonal line across a transparent quad
- textures warp across a slanted triangle
- thin gaps between neighboring triangles

## Not when

Keep fixed-function coverage for ordinary meshes. Write your own only for a software renderer, for triangles of about a pixel in a visibility buffer, or for a baking tool.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Tie rule: who owns a sample exactly on a shared edge.
- Shared vertices: positions that differ by one bit leave a gap no tie rule can close.
- Perspective correction: weights divided by w keep a texture on its surface.
- Quad shape: a texture on a trapezoid bends at the diagonal even with correct weights. Split the quad further or use projective UVs.
- Interpolation mode: noperspective or affine UVs warp on purpose.
- Sample count: with MSAA one pixel can hold samples of both triangles.

## Targets and checks

Rasterize a rectangle with both diagonals. Count exactly one hit per interior sample, including ties. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Normalize winding. Evaluate oriented edges at pixel centers in fixed-point integers. Accept a tie only on a top edge or a left edge. Compute attribute weights as (lambda_i / w_i) / sum(lambda_j / w_j). Keep coverage biases out of interpolation.

- **Unity:** The GPU already follows the top-left rule. To read weights in a pixel shader, use SV_Barycentrics with `#pragma use_dxc` and Shader Model 6.1 hardware. Compare a compute rasterizer with a hardware draw of the same mesh.
- **Unreal:** Hardware draws already follow the top-left rule. For a custom compute rasterizer, put the origin at the top left of the viewport and compare its coverage with a hardware draw.
- **Godot:** Hardware draws already follow the API rule. In a RenderingDevice compute shader, match the Y direction of the viewport before you choose the sign of an edge, and compare coverage with a normal draw.

## Traps

Quantizing the shared vertices differently can open a crack even with correct tie handling. Reject zero-area triangles. Post-divide depth already varies linearly on screen, so correcting it like a UV bends the depth plane.

## In VR

Use the matching eye’s clip w for interpolation.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Rasterization Rules](https://learn.microsoft.com/en-us/windows/win32/direct3d11/d3d10-graphics-programming-guide-rasterizer-stage-rules) (Microsoft). Check sample coverage and the top-left tie rule.
- [Triangle rasterization in practice](https://fgiesen.wordpress.com/2013/02/08/triangle-rasterization-in-practice/) (Fabian Giesen, 2013). Build an edge test and budget fixed-point precision.
- [Barycentrics DirectX® Shader Extension Samples](https://gpuopen.com/learn/barycentrics12-dx12-gcnshader-ext-sample/) (AMD GPUOpen). See how a shader can access triangle weights.
- [The Visibility Buffer: A Cache-Friendly Approach to Deferred Shading](https://jcgt.org/published/0002/02/04/) (Christopher A. Burns, Warren A. Hunt, 2013). Compare attribute bandwidth with reconstructing the visible surface from IDs.
