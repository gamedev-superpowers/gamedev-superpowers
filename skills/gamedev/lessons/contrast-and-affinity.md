# Contrast and affinity

Also called: contrast, affinity, visual intensity.

One dial sits behind almost every rule in art: how different are the parts?. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/contrast-and-affinity/

## Symptoms

- make it pop
- too busy
- boring

## Use it when

When a scene is boring or chaotic and nobody can say which part to change, and when you plan the calm and the tense areas of a level. A festival, a casino or the last wave of a shooter may be loud everywhere, as long as the player does not have to find anything in it.

## Not when

Maximalist styles raise many contrasts on purpose; then hold hue or shape constant.

## Targets and checks

Focal region has the largest value contrast; other properties are low to medium elsewhere.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

List the contrast level (low/med/high) of value, hue, chroma, size, shape, texture and spacing. Reduce every property that is high outside the focal area; leave at most two high inside it.

- **Unity:** Expose value, saturation and scale variation as material or spawner parameters, so that one property can be turned down across an area.
- **Unreal:** Use Material Parameter Collections to change saturation or value contrast of a whole set of materials with one number.
- **Godot:** Use global shader parameters to change saturation or value contrast across all materials of a scene at once.

## Traps

Adding contrast everywhere to make it "pop". Removing all contrast to make it "elegant". Giving the most important enemy a color that half of the background has too. Using hue alone: some players cannot see that difference, so add lightness, size or shape.

## In VR

Large contrast in motion and brightness at the edge of view tires people. Spend contrast near the center and keep the periphery calm.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Visual Story](https://www.routledge.com/The-Visual-Story-Creating-the-Visual-Structure-of-Film-TV-and-Digital/Block/p/book/9781138014152) (Bruce Block, 2020). Chapter 2 is this idea, applied to space, line, shape, tone, color, movement and rhythm.
- [Connecting Visuals to Gameplay at Valve](https://cdn.fastly.steamstatic.com/apps/valve/2008/MIGS08_ConnectingVisualsToGameplay.pdf) (Jason Mitchell, 2008, Page 27, Environment Design). A world with less color than the players, so that they stand out.
- [Picture This: How Pictures Work](https://openlibrary.org/works/OL2732683W) (Molly Bang, 1991). The same idea told with cut paper, in an hour's read.
