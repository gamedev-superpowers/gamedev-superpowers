# Choosing a typeface

Also called: typeface, serif, sans serif, x-height, display type.

A typeface is a voice; pick the speaker before the words. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/choosing-type/

## Symptoms

- which font should I use
- font looks wrong

## Use it when

At the start of the interface, for the logo, and when a font fights the mood of the game. Check that the license covers embedding in a game.

## Not when

Do not default to the same trendy face for every project.

## Targets and checks

Sample paragraph at final size is readable at arm's length; I, l, 1 are distinguishable. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Derive 2 adjectives from the brief, shortlist 3 faces, test each with real copy at final size. Body: x-height large, distinct I/l/1, real italic and bold. Max 2 families.

- **Unity:** Make a TextMesh Pro font asset with the characters of all languages you ship and a fallback font. Test real strings at the final size.
- **Unreal:** Import the font as a Composite Font with sub-fonts for other scripts. Test real strings at the final size.
- **Godot:** Set the font and its fallbacks in the project Theme. Turn on multichannel signed distance fields if the text scales a lot.

## Traps

Choosing a font because it looks cool in the menu. Display fonts for paragraphs. Using the default without having made a decision.

## In VR

Use a face with open shapes and a sturdy weight, drawn with distance fields. Hairline serifs shimmer.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Fonts Knowledge](https://fonts.google.com/knowledge) (Google Fonts). A free, well-written course on choosing type.
- [How Pentiment's hand-crafted fonts give pen and ink a voice](https://www.pcgamer.com/how-pentiments-hand-crafted-fonts-give-pen-and-ink-a-voice/) (Wes Fenlon (PC Gamer), 2022). Six typefaces that tell you who is speaking.
- [How game developers pick their fonts](https://www.pcgamer.com/how-game-developers-pick-their-fonts/) (Lauren Morton (PC Gamer), 2021). Designers on their choices, and on the font that players replaced with mods.
- [The Elements of Typographic Style](https://openlibrary.org/works/OL854086W) (Robert Bringhurst, 1992). The book typographers quote.
- [Typography in ten minutes](https://practicaltypography.com/typography-in-ten-minutes.html) (Matthew Butterick). Five decisions that fix most documents.
- [Thinking with Type](https://openlibrary.org/works/OL2969855W) (Ellen Lupton, 2004). A friendly introduction with great pictures.
