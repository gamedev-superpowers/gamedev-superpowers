# Pixel clusters and clean lines

Also called: jaggies, pillow shading, banding, cluster, orphan pixel.

In pixel art, the smallest unit is a group. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/pixel-clusters/

## Symptoms

- pixel art looks messy
- sprite looks puffy
- jagged lines

## Use it when

When pixel art looks messy, puffy or jagged. Sparkles and dither patterns use single pixels on purpose.

## Not when

Dither patterns and sparkles intentionally use single pixels.

## Targets and checks

Count isolated pixels (should be near 0) and check run-length sequences on contours. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Work at 1x. Keep clusters of 3+ pixels, eliminate orphans, ensure step lengths along curves change monotonically. Shade by light direction with 3-5 ramp steps. Scale by integers with nearest neighbor.

- **Unity:** Import with Point filter, no compression and one Pixels Per Unit value for all sprites, and use the Pixel Perfect Camera.
- **Unreal:** Apply Paper2D texture settings on import, which set nearest filtering and no mipmaps, and use one Pixels Per Unit value for all sprites.
- **Godot:** Set the default texture filter to Nearest, turn off mipmaps, and use integer scaling in the stretch settings.

## Traps

Automatic antialiasing brushes. Too many colors for a small sprite. Scaling by 1.5x. Lines two pixels thick at the corners.

## In VR

Pixel art on a flat panel swims as the head moves. Give each art pixel several screen pixels, and filter the edges smoothly.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Pixel Art Tutorial](https://pixeljoint.com/forum/forum_posts.asp?TID=11299) (Cure, Pixel Joint, 2010). The classic tutorial that named these mistakes.
- [Pixel art tutorials](https://saint11.org/blog/pixel-art-tutorials/) (Pedro Medeiros (saint11)). Hundreds of tiny animated lessons.
- [Pixel Art Tutorials](https://lospec.com/pixel-art-tutorials) (Lospec). A large collection, sorted by topic.
- [Pixel Logic](https://michafrar.gumroad.com/l/pixel-logic) (Michael Azzi, 2018). A full book on the craft.
- [Using graphics to express character and theme in Owlboy](https://www.gamedeveloper.com/art/using-graphics-to-express-character-and-theme-in-i-owlboy-i-) (Joel Couture, 2016). The art director of a pixel-art game on building characters from shapes and colors.
