# A map of styles

Also called: chiaroscuro, impressionism, ukiyo-e, art nouveau, Bauhaus, Swiss style, Memphis.

Eight looks you should be able to name. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/style-map/

## Symptoms

- make it retro
- which art style is this

## Use it when

When somebody says “make it retro”, and when you look for words to brief or search with. Describe the principles of a period and do not copy a living artist.

## Not when

Pastiche of living artists should be avoided; name principles instead.

## Targets and checks

Output matches at least five documented traits and contains no traits from another period. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

When a user names a period, expand it to parameters: palette, edge, shape, layout, type, ornament. Confirm the decade for "retro".

- **Unity:** Turn a period into settings: a Volume profile, a shader and a font set. Compare the same small scene in each one.
- **Unreal:** Turn a period into settings: a Post Process Volume, a master material and a font set. Compare the same small scene in each one.
- **Godot:** Turn a period into settings: an Environment, a shader and a Theme. Compare the same small scene in each one.

## Traps

Copying ornaments and missing the structure. Mixing three periods by accident. Thinking that newer is better.

## In VR

Flat print styles lose their charm as geometry. Try them on real forms with flat color, and check that depth still reads.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Story of Art](https://openlibrary.org/works/OL686193W) (E. H. Gombrich, 1950). The best single book on the history of art.
- [Swiss Style](https://en.wikipedia.org/wiki/Swiss_Style_(design)) (Wikipedia). Grid, type and space.
- [Bauhaus](https://en.wikipedia.org/wiki/Bauhaus) (Wikipedia). The school and its ideas.
- [Impressionism](https://en.wikipedia.org/wiki/Impressionism) (Wikipedia). Light instead of outline.
- [Japonisme](https://en.wikipedia.org/wiki/Japonisme) (Wikipedia). How Japanese prints changed European art.
- [A Torch in the Dark: Using Creative Direction to Light The Darkest Dungeon](https://www.youtube.com/watch?v=k4ETK1C1KNs) (Chris Bourassa, 2016). A look taken from old prints because it fits the theme.
  - Verified fact: The heavy blacks and hard-edged lines come from medieval woodcuts, Dürer and comic artists such as Mike Mignola.
  - Verified fact: The team looked at pixel art, which was popular, and found that it said retro and charming.
