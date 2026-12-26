# Why PlayStation textures wobble

Also called: PlayStation 1, PS1, PSX, GTE, affine texture mapping, vertex snapping, ordering table.

Why corners jump and textures bend, and how to tell the two apart. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/playstation-polygons/

## Symptoms

- Make my game look like a PS1 game
- Vertices jitter when the camera moves
- Textures warp and swim up close
- A checkerboard bends at the triangle seam
- Polygons pop through each other

## Use it when

Compare interpolation and vertex precision separately when texture details swim as the camera moves.

## Not when

Avoid forcing a global painter sort for a retro effect. Keep hardware depth testing unless reproducing the ordering artifact itself.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Vertex rounding: corners jump in whole pixels
- Texture interpolation: lines bend inside a triangle and break at its diagonal
- Polygon size: smaller triangles bend less and cost more vertices
- Draw order: whole panels swap when they are sorted by one depth
- Distance from the world origin: if vertices jitter in a normal renderer, large coordinates have run out of float precision. Move the world back to the origin instead
- Quad shape: a texture that breaks along the diagonal of a trapezoid has perspective correction already and needs a third texture coordinate

## Targets and checks

Pan over a tilted checker. Toggle rounding without changing UV interpolation, then subdivide with rounding disabled. Halfway along an edge with depths 1 and 3 and texture coordinates 0 and 1, read 0.5 with the bend and 0.25 with perspective correction. Cross two surfaces to isolate a separate draw-order error.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Give each fault its own switch. Jumping corners: in the vertex shader divide the clip position's xy by w, round it to a virtual 320 x 240 grid with round(xy * (160, 120)) / (160, 120), multiply back by w and leave z and w alone. Bent textures: interpolate the UV evenly across the screen. Either switch perspective correction off for that value, or pass uv * w and w to the pixel shader and divide the first by the second there. Split large polygons until the bend is bearable. On an edge whose far end is three times as deep, one piece drifts by up to 27% of the texture, two pieces by 9% and four by 3%. Render at 320 x 240 and scale up with nearest filtering so the jumps match the pixel size. Keep the hardware depth test. To show the third fault, draw whole panels from far to near by average depth and count the pixels that differ from a per-pixel depth test. Keep camera, texture and mesh the same in every comparison.

- **Unity:** In a custom shader, snap SV_POSITION.xy / w to the virtual grid and multiply back by w. Mark the UV with noperspective in the struct that goes to the pixel shader for the bent texture.
- **Unreal:** Compute UV times view depth and view depth in Customized UVs, which run per vertex, and divide the first by the second in the pixel shader. Snap vertices with World Position Offset: transform to view space, round, transform back and output the difference.
- **Godot:** In a spatial shader's vertex(), set POSITION, round POSITION.xy / POSITION.w to the virtual grid and multiply back by w. Varyings are perspective-correct, so pass UV * POSITION.w and POSITION.w and divide in fragment().

## In VR

Keep tracked geometry stable. Confine deliberate snapping to a flat display inside the scene.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Why PlayStation 1 Graphics Warped and Wobbled so much](https://www.youtube.com/watch?v=x8TO-nrUtSI) (Modern Vintage Gamer, 2020). The jumping corners and the bent textures in real games, with the cause of each and how it could have been avoided.
- [Graphics Processing Unit (GPU)](https://psx-spx.consoledev.net/graphicsprocessingunitgpu/) (PSX-SPX, GPU Depth Ordering and GPU (MISC)). Details the absent depth buffer, ordering table and linear interpolation.
- [Geometry Transformation Engine (GTE)](https://psx-spx.consoledev.net/geometrytransformationenginegte/) (PSX-SPX, Screen coordinate FIFOs and AVSZ3). Shows where integer screen coordinates and an average depth for the ordering table come from.
- [PlayStation Architecture | A Practical Analysis](https://www.copetti.org/writings/consoles/playstation/) (Rodrigo Copetti, Model, memory and graphics). Explains the 1994 launch hardware, system RAM, vertex rounding and texture distortion.
