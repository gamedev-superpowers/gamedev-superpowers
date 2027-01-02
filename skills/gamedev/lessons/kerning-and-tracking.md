# Kerning and tracking

Also called: kerning, tracking, letter-spacing, optical spacing.

Letters are spaced by eye, not by ruler. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/kerning-and-tracking/

## Symptoms

- logo spacing looks off
- gaps between letters

## Use it when

For logos, title screens and large words in capitals. Body text in a good font needs nothing.

## Not when

Monospaced settings do not kern.

## Targets and checks

Area between adjacent letters at cap height is within about 15% across the word. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Enable font kerning. Track caps and text under 12 px at +4-10%, display sizes over 40 px at -1 to -3%, lowercase body at 0. Optically adjust logo pairs with diagonals and open shapes.

- **Unity:** Keep Kerning on in TextMesh Pro, adjust pairs in the font asset’s glyph adjustment table, and set Character Spacing for tracking.
- **Unreal:** Set Letter Spacing on the font of a text block for tracking. Draw the logo as a texture or vector shape with its pairs set by hand.
- **Godot:** Use a FontVariation with spacing_glyph for tracking. Draw the logo as a texture with its pairs set by hand.

## Traps

Equal measured distances. Wide-tracked lowercase. A logo typed in a font and exported with no second look.

## In VR

Give small text a little extra spacing, since blur from the lenses closes the gaps between letters.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Kern Type: the kerning game](https://type.method.ac/) (Mark MacKay). A quick game that gives you a score.
- [Letterspacing](https://practicaltypography.com/letterspacing.html) (Matthew Butterick). Why capitals get 5 to 12% and lowercase gets none.
- [Control video game](https://fontsinuse.com/uses/48689/control-video-game) (Fonts In Use). The single joined pair in the logo of Control.
- [The Elements of Typographic Style](https://openlibrary.org/works/OL854086W) (Robert Bringhurst, 1992). The rules for spacing capitals and figures.
- [Thinking with Type](https://openlibrary.org/works/OL2969855W) (Ellen Lupton, 2004). Kerning and tracking illustrated.
