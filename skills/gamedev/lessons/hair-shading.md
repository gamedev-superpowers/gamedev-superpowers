# Hair and fiber scattering

Also called: Marschner, R TT TRT, hair cards, fiber scattering.

Follow the two highlights that travel across a lock of hair. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/hair-shading/

## Symptoms

- hair looks like plastic
- strand highlights flip on mirrored cards
- hair has one white band like a helmet
- blond hair looks gray and dull

## Use it when

For realistic characters seen close up, on strands or on hair cards with a texture of strand directions. Use the two reflected bands first. Add the path through the hair when the game has strong light from behind. Skip the model for small figures and for drawn styles, where a painted band costs nothing and can sit where the artist wants it.

## Not when

Use a simpler anisotropic highlight on distant clumps.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Tangent direction: a highlight that flips, breaks or runs across the strands.
- Number and tint of the lobes: one untinted band looks like plastic.
- Light bouncing between strands: blond hair looks gray and flat without it.
- Shadow and occlusion inside the hair: a lit interior looks like a solid shell.
- Transparency sorting and coverage: thin, crawling or see-through edges are not a shading fault.

## Shipping bar

What a shipped version does that a first working version leaves out: Strands are shaded with a fiber scattering model, self-shadow under every light including lights without shadow maps, lose strand count with distance while the rest thicken to keep the shape, and are composited as sorted transparency that writes depth and motion.

Signs of the first-try version, to look for in a render or a run:
- Hair glows from behind or looks flat for lack of self-shadowing
- Distant hair thins out or sparkles
- Hair swims under temporal anti-aliasing
- Lights without shadows pass straight through the head of hair

Measured cost: Indiana Jones and the Great Circle, all hair passes with async compute off: 1.94 ms on Xbox Series X at 1800p, 2.39 ms on Series S at 1080p.

From [Strand-based hair and fur in Indiana Jones and the Great Circle](https://www.advances.realtimerendering.com/s2025/content/Strand%20Hair%20in%20IJGC%20-%20Final%20Slides%20(Post-Conference).pdf).

## Targets and checks

Rotate a white key light around the hair and view R, TRT and TT one at a time. R stays white, and TRT and TT take the hair color. R sits closer to the root than TRT on every card, mirrored ones included. TT appears only with the light behind. Draw the tangents as color: no card may point from tip to root. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Give every card or strand a tangent that runs from root to tip and shade with it instead of the surface normal. Add two highlight lobes around it. R: not tinted, shifted 5 to 10 degrees toward the root and 5 to 10 degrees wide. TRT: tinted by the hair’s absorption, shifted the other way by 1.5 times that angle and twice as wide. For light from behind add TT: tinted, shifted half as far as R toward the tip and half as wide. These are Marschner’s typical values, for a fiber with IOR 1.55. A cheap version uses two Kajiya-Kay lobes with the tangent nudged along the normal in opposite directions. Test each path alone under a moving light. Profile overlapping transparent cards separately, because they often cost more than the shading.

- **Unity:** HDRP Hair: feed Hair Strand Direction from root to tip (default 0, −1, 0). Material Type Approximate is Kajiya-Kay, with Specular Shift 0.1 and Secondary Specular Shift −0.1 by default. Physical is based on Marschner, with Cuticle Angle 3 degrees and Radial Smoothness 0.7. Unity recommends Physical for light hair. URP has no hair shader, so write the lobes yourself.
- **Unreal:** Set the Shading Model to Hair and connect Tangent, Scatter, Roughness, Specular and Backlit. The model has no Normal input: the strand direction goes into Tangent.
- **Godot:** There is no hair shading model. Pass the mesh TANGENT from the spatial shader’s fragment() to light() in a varying and add the two lobes there. StandardMaterial3D’s Anisotropy is the cheap stand-in for distant hair.

## Traps

A mirrored card can reverse the tangent and swap the highlight shifts. Draw tangent directions before compensating with a painted bright stripe. At distance, filter the strand response as many fibers collapse into a pixel.

## In VR

Test coverage stability and overdraw separately for each eye.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Light Scattering from Human Hair Fibers](https://www.cs.cornell.edu/~srm/publications/SG03-hair-abstract.html) (Marschner et al., 2003). Compare measured highlights with the paths through a fiber.
- [Scattering from Hair](https://pbr-book.org/4ed/Reflection_Models/Scattering_from_Hair) (Pharr, Jakob and Humphreys). Trace reflection, refraction and internal bounces in code.
- [Digital Humans](https://dev.epicgames.com/documentation/en-us/unreal-engine/digital-humans?application_version=4.27) (Epic Games). The hair section: what the two highlights are, what Scatter does, and how Epic groomed and lit real characters with Unreal’s Hair shading model.
- [Strand-based hair and fur in Indiana Jones and the Great Circle](https://www.advances.realtimerendering.com/s2025/content/Strand%20Hair%20in%20IJGC%20-%20Final%20Slides%20(Post-Conference).pdf) (Sergei Kulikov, 2025). A shipped strand hair system with its shading, self-shadowing, level of detail and measured cost per console.

Shipped games:

- **Indiana Jones and the Great Circle**: Most hair and fur is rendered as strands, shaded per vertex with the Marschner model's three paths (R, TT and TRT). Self-shadowing matters because the R and TT paths are very bright. [Strand-based hair and fur in “Indiana Jones and the Great Circle”](https://www.advances.realtimerendering.com/s2025/content/Strand%20Hair%20in%20IJGC%20-%20Final%20Slides%20(Post-Conference).pdf)
