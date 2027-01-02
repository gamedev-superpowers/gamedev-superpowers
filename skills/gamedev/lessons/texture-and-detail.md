# Texture that helps

Also called: texture frequency, macro variation, noise, grain.

Texture is seasoning. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/texture-and-detail/

## Symptoms

- texture is too noisy
- wall looks repetitive
- too clean digital look

## Use it when

When walls look noisy, repetitive or too clean, and when characters vanish in front of a surface. Flat, clean styles use only the large variation.

## Not when

Flat, clean styles use only the macro level.

## Targets and checks

At 1/8 scale the surface still shows variation; characters keep 0.2 L separation. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Layer three frequencies: macro (1-3 patches per surface, 5-10% L), meso, micro. Keep background texture L spread under 0.15. Break tiling with a macro mask.

- **Unity:** Multiply a large, soft mask over the tiling texture in Shader Graph with world position, and use the Lit shader’s detail map for close views.
- **Unreal:** Multiply a macro variation texture over the tiling one with absolute world position, and fade a detail normal in by distance.
- **Godot:** Multiply a large noise over the tiling texture with world position in a shader, and use the detail maps of StandardMaterial3D for close views.

## Traps

A photo texture at full contrast behind a character. The same grain on every material. Visible repeats every two meters.

## In VR

Fine grain shimmers in a headset. Keep the large variation, use mipmaps, and add grain only within arm’s reach.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Dota 2 Workshop — Character Art Guide](https://help.steampowered.com/en/faqs/view/0688-7692-4D5A-1935) (Valve). Texture contrast rules for readable characters.
- [How to Reduce Visual Confusion in Your Game](https://gamedeveloper.com/design/how-to-reduce-visual-confusion-in-your-game) (Game Developer). Background textures that fight the player.
- [The Art of The Witness](https://gdcvault.com/play/1020552/The-Art-of-The-Witness) (Luis Antonio, 2014). Removing texture noise on purpose.
- [The Art of Firewatch](https://gdcvault.com/play/1023707/The-Art-of) (Jane Ng). Detail as a signal: plain trees, rich objects.
  - Verified fact: Rocks and trees have almost no texture. Objects that a player can examine are rich in texture.
