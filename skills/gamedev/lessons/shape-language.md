# Shape language

Also called: shape language, character silhouette, circle square triangle, design readability, bouba kiki.

Round, square or pointed: a character tells you who it is before it moves. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/shape-language/

## Symptoms

- players attack the friendly NPC
- enemies look interchangeable
- faction reads only by color
- character personality is not clear
- enemies look friendly

## Use it when

At the start of character, enemy and prop design, before detail or color, and whenever playtesters misread who is a threat. It matters most in fast games (action, MOBA, shooters) where the decision happens in under a second, and in games with many factions that must be told apart.

## Not when

Do not force shape families onto a style that is about realism or uniformity (a military sim where every soldier must look alike), and do not use it to replace readable animation. When the game's tension relies on misreading (a mimic chest), break the rule on purpose and once.

## Targets and checks

Render every character as a black silhouette at gameplay size and show the sheet to five people who do not know the game; ask them to sort the shapes into friend, neutral and threat. At least 4 of 5 should match the intended role for every character. Measure the share of the dominant shape family per outline and flag any below 60%. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Assign each character, faction and hazard a dominant shape family (round, square, pointed) that matches its role. Keep at least 60% of the silhouette in that family; use the other families only for accents. Check every design as a solid black fill at gameplay size; the role must read without color or detail. Keep enemies and hazards on pointed shapes and safe interactables on round ones unless the design deliberately subverts it.

- **Unity:** Preview silhouettes with an unlit black override material or a Shader Graph that outputs solid black, rendered at the camera distance used in play.
- **Unreal:** Use a post-process material that outputs a flat color for the stencil of the character under review, viewed from the gameplay camera.
- **Godot:** Assign a ShaderMaterial with `ALBEDO = vec3(0.0)` and `unshaded` render mode to check the outline at gameplay zoom.

## Traps

Mixing all three families evenly, which reads as nothing in particular. Putting the personality in surface detail (a scowl, a badge) that disappears at gameplay size. Giving a harmless pickup sharp points so players avoid it. Making every faction the same body with different colors, which fails for color-blind players and in dark scenes.

## In VR

Silhouettes read at full 3D scale, so check them from the distances a player actually stands at, including close range where only part of the shape is visible.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Art Direction Bootcamp: Building Worlds Through Shape Language](https://www.gdcvault.com/play/1025897) (Patrick Faulwetter, GDC 2019). How a consistent set of shapes builds a believable culture across costumes, architecture and props.
- [Shape Language (educator resource)](https://waltdisney.org/sites/default/files/2020-04/T&T_ShapeLang_v9.pdf) (The Walt Disney Family Museum, 2020). Circle, square and triangle personalities as taught from the animation tradition.
- [Clarity in League](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/) (Riot Games). Silhouette and ability clarity as the first test of a champion design.
- [The Illusion of Life: Disney Animation](https://en.wikipedia.org/wiki/The_Illusion_of_Life) (Frank Thomas, Ollie Johnston, 1981, Character design and appeal). The animation studio practice that shape language comes from.
- [Humans prefer curved visual objects](https://pubmed.ncbi.nlm.nih.gov/16913943/) (Bar and Neta, 2006). The study behind "people prefer curves".
- [Do observers like curvature or do they dislike angularity?](https://pmc.ncbi.nlm.nih.gov/articles/PMC4975689) (Bertamini et al., 2016). A follow-up asking whether we like curves or dislike corners.
- [Bouba/kiki effect](https://en.wikipedia.org/wiki/Bouba/kiki_effect) (Wikipedia). Shapes and sounds that go together.

Shipped games:

- **Team Fortress 2**: Valve gave each of the nine classes its own silhouette, through body proportions, weapons, shoes and hats, and checked them as flat black shapes. Rim highlights, and shadows that turn cool instead of black, keep the shapes readable. Maps use mostly muted colors and painted textures with little noise. [Illustrative rendering in Team Fortress 2](https://doi.org/10.1145/1281500.1281666)
