# Cornea, iris and catchlights

Also called: eye shader, corneal refraction, iris depth, catchlight.

Keep the reflected window separate from the iris beneath it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/eye-shading/

## Symptoms

- reflected glints follow the iris
- eyes look flat from the side
- the character’s eyes look dead
- the iris looks painted on the surface of the eye

## Use it when

For characters whose eyes fill a good part of the screen: dialog, cutscenes, character selection, portraits. Keep a painted spark for background characters and for drawn styles, where artists place it by hand to guide the look of the eye.

## Not when

Use a painted eye for small characters when gaze and lighting stay fixed.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- A light or probe placed for the eyes: with nothing to reflect, a correct eye still looks dead.
- Outer smoothness and normal: where the glint sits and how sharp it is.
- Iris depth and refraction: how sunken it looks from the side.
- Shadow from lids and lashes: without it eyes glow and look pasted on.
- Gaze animation: eyes that never make small movements look lifeless with any shader.

## Shipping bar

What a shipped version does that a first working version leaves out: The cornea and the iris are lit with separate normals, the dark ring at the iris edge comes from refraction and changes with the light, a caustic brightens the iris opposite the light, the eyelids and lashes cast short screen-space shadows, reflections are occluded by the lids, and the white gets subsurface light.

Signs of the first-try version, to look for in a render or a run:
- Eyes glow in shade because nothing occludes them
- The highlight and the iris shade as one flat surface
- The lids cast no shadow onto the eyeball
- The eyes look painted and the same under every light

Measured cost: The whole eye shader was under a millisecond of GPU time in a close-up shot in The Last of Us Part II.

From [The Technical Art of The Last of Us Part II](https://advances.realtimerendering.com/s2020/NaughtyDog_TechArt_TLOU2-final.pptx).

## Targets and checks

Freeze the gaze, sweep the lamp and check that the glint moves while the pupil does not. Then freeze the lamp, turn the gaze and check that the glint stays near its place. Look from 80 degrees to the side: the iris must look sunken, with no stretched texels. Turn direct light off: a reflection of the room must remain. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Treat the eye as two surfaces: a clear outer shell with a bulged cornea, and an iris disc behind it, in the plane where the iris meets the white. On cornea pixels, refract the view ray with the outer normal (start at IOR 1.4, HDRP’s default), intersect it with the iris plane, and sample the iris at the hit point divided by the iris radius. When the hit lands outside the iris, use the white of the eye. Compute highlights and reflections from the outer normal only, at roughness 0.05 or lower, and keep them out of the skin blur. Blend iris into white over a soft dark ring. Make sure a light or a reflection probe is there to catch. Add views for the outer normal, the iris hit point and the highlight alone.

- **Unity:** HDRP has an Eye shader (HDRP > Eye) and an Eye master stack with Eye IOR (default 1.4), a separate Iris Normal and a Mask (0 white, 1 iris). Its sample Eye Shader Graph only works on the mesh in the Eye Prefab from HDRP’s Material Samples. URP has no eye shader, so write the steps above in a Shader Graph.
- **Unreal:** The Eye shading model depends on its own mesh and UV layout. Epic recommends taking the eye mesh and material from the Digital Humans project as they are and replacing only the textures. Tune Depth Scale, Index of Refraction and the Limbus parameters on the material instance.
- **Godot:** There is no eye material. In a spatial shader, set NORMAL to the outer surface and a low ROUGHNESS for the glint. Get the inner ray with refract(-VIEW, NORMAL, 1.0 / 1.4), take it to object space with INV_VIEW_MATRIX and the inverse of MODEL_MATRIX, intersect the iris plane there and use the hit for ALBEDO.

## Traps

A second transparent shell can double the highlight if the underlying eye also reflects the same interface. At grazing angles a nearly parallel ray may miss the iris. Fall back to the surrounding eye surface instead of stretching its last texel.

## In VR

Intersect the iris from each eye position independently.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [High-Quality Capture of Eyes](https://studios.disneyresearch.com/2014/11/19/high-quality-capture-of-eyes/) (Disney Research, 2014). See how the iris and the transparent cornea have different geometry.
- [Digital Humans](https://dev.epicgames.com/documentation/en-us/unreal-engine/digital-humans?application_version=4.27) (Epic Games). Inspect eye geometry, corneal refraction and skin shading together.
- [Specular Reflection and Transmission](https://pbr-book.org/4ed/Reflection_Models/Specular_Reflection_and_Transmission) (Pharr, Jakob and Humphreys). Implement refraction and Fresnel reflection at an interface.
- [The Technical Art of The Last of Us Part II](https://advances.realtimerendering.com/s2020/NaughtyDog_TechArt_TLOU2-final.pptx) (Waylon Brinck and Qingzhou Tang, 2020). Its eye section builds a shipped eye shader one observed feature at a time, from lid shadows to caustics.

Shipped games:

- **The Last of Us Part II**: Naughty Dog shot its own reference, took most features from Jorge Jimenez's published work, and changed the rest: a diffuse normal for the inner iris and a specular normal for the cornea, a computed limbus, screen-space shadows from lids and lashes, and a caustic tuned by hand. [The Technical Art of The Last of Us Part II](https://advances.realtimerendering.com/s2020/NaughtyDog_TechArt_TLOU2-final.pptx)
