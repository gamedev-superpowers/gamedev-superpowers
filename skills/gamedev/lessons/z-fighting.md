# Z-fighting

Also called: depth fighting, z fighting, flickering surfaces, coplanar, reversed-Z, depth precision, near plane, decal flicker, logarithmic depth, depth buffer precision, polygon offset, Z-buffer fighting.

Flicker where two surfaces share the same depth. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/z-fighting/

## Symptoms

- two surfaces flicker where they overlap
- decals or coplanar faces flicker in stripes
- road markings or signs shimmer against the surface behind them
- distant geometry shimmers when the camera moves
- flicker gets worse far from the camera

## Use it when

Check for it whenever two surfaces nearly touch: decals, posters, road paint, water meeting a floor, overlapping modular pieces. If the flicker only shows far from the camera, look at the near plane first. If it shows up close, the surfaces really are in the same place.

## Not when

Don't reach for reversed-Z, logarithmic depth or a custom depth buffer before you know the flicker only starts far from the camera and the near plane is already as far out as gameplay allows. Pushing the near plane out is the cheap fix, and it is usually enough. Unity URP/HDRP, Unreal 5 and Godot 4.3+ already use reversed-Z, so flicker that shows up at short range in those engines means two coplanar surfaces, not a precision problem: delete or merge the duplicate faces. Don't bias or offset a decal to hide flicker between two meshes you could simply remove one of.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Duplicate faces: identical surfaces tie at any precision. Delete one.
- Near plane: moving it out ten times makes every step ten times finer on fixed-point depth.
- Depth format: float with reversed-Z, not a wider integer.
- Gap between surfaces: it must be larger than the step at the farthest view distance.
- Depth bias: separates a decal and shows it through thin walls when too large.
- Level of detail: two parts can merge into one plane in a distant mesh.
- Render order: transparent layers that swap look like z-fighting and need sorting.

## Targets and checks

Put the camera at 1, 50, 200 and 500 m from the suspect surfaces, take a screenshot at each, and note the distance where the flicker starts. For a standard 24-bit buffer the smallest resolvable gap is about distance² / (near × 16,777,216), so log near, far and your farthest play distance and check the gap you need is larger than that. After the fix, hold the camera still, capture two consecutive frames at each distance and diff them: any changed pixels in the overlap area mean it still fights. Also check that the raised near plane does not clip the player's weapon, hands or a wall they stand against. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Remove duplicate faces. On conventional fixed depth, push the near plane out as far as gameplay permits and retest near objects. For reversed float depth use a zero-to-one projection, near at one, clear to zero and test GREATER. Audit depth reconstruction, pyramid reduction, bias signs and sky passes. Check the engine convention before changing it.

- **Unity:** URP/HDRP already use reversed-Z on D3D11/12, Vulkan, Metal and consoles. Raise Camera.nearClipPlane first. For decals use the Decal Projector, or `Offset -1, -1` in a custom shader.
- **Unreal:** Reversed-Z with an infinite far plane is the default. Near plane is Project Settings > Engine > General > Near Clip Plane (r.SetNearClipPlane). Use Deferred Decals or DBuffer decals, not coplanar meshes.
- **Godot:** Camera3D.near/far. Godot 4.3+ uses reversed-Z. For coplanar meshes, use Decal nodes or `render_priority` with depth tests off for overlays.

## Traps

Lowering the near plane to stop the camera clipping into a wall. That trades one bug near the camera for flicker everywhere else, so move the camera instead. Raising the decal bias until the flicker stops, then finding the decal drawn through a thin wall or floating at a low angle. Testing only up close, when the problem grows with the square of the distance.

## In VR

Each eye can flicker differently, so z-fighting reads as shimmer and eye strain, not as a stripe pattern. Keep near ≈ 0.05–0.1 m (hands still need to render close up), rely on reversed-Z, and never ship coplanar trim in a play space.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Depth Precision Visualized](https://developer.nvidia.com/content/depth-precision-visualized) (Nathan Reed (NVIDIA), 2015). Graphs showing where float/int depth precision goes, and why reversed-Z with a float depth buffer nearly removes the problem. Read this before touching near/far planes.
- [Depth Bias](https://learn.microsoft.com/en-us/windows/win32/direct3d11/d3d10-graphics-programming-guide-output-merger-stage-depth-bias) (Microsoft). The exact formula for constant and slope-scaled bias, and how it differs for float depth.
- [Tightening the Precision of Perspective Rendering](https://doi.org/10.1080/2151237X.2012.649987) (Paul Upchurch, Mathieu Desbrun, 2012). The formal analysis behind reversed-Z and infinite far planes; shows which matrix forms lose bits.
- [Optimal Depth Buffer for Low-Cost Graphics Hardware](https://doi.org/10.1145/311534.311579) (Eugene Lapidous, Guofang Jiao, 1999). Origin of the complementary (reversed) depth idea for floating-point buffers.
- [Maximizing Depth Buffer Range and Precision](https://outerra.blogspot.com/2012/11/maximizing-depth-buffer-range-and.html) (Brano Kemen (Outerra), 2012). Logarithmic depth versus reversed float depth for planet-scale scenes, with shader code.
- [Foundations of Game Engine Development, Volume 2: Rendering](https://foundationsofgameenginedev.com/) (Eric Lengyel, 2019, §6.3 Projection Matrices). Infinite and reversed projection matrices and their effect on depth precision.

Shipped games:

- **Portal (2007)**: Seeing through a portal means rendering the scene again from a virtual camera behind the other portal. Moving the near plane onto the portal surface with an oblique projection keeps objects behind the portal from showing up, without an extra clip plane. Recursion depth is capped for cost. [Oblique View Frustum Depth Projection and Clipping](https://terathon.com/lengyel/Lengyel-Oblique.pdf)
