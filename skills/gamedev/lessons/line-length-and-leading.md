# Line length and line spacing

Also called: measure, leading, line height, rivers.

Two numbers that decide if people will read it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/line-length-and-leading/

## Symptoms

- text is hard to read
- page looks unprofessional

## Use it when

For dialogue, journals, item descriptions, tutorials and the store page. Tables, code and captions have their own measures.

## Not when

Tables, code and captions have their own measures.

## Targets and checks

Average characters per line falls between 45 and 90 at every breakpoint. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Body: max-width 60-75ch, line-height 1.4-1.6 on screens, left-aligned. Headings: line-height 1.0-1.2. Separate paragraphs by space or indent, not both.

- **Unity:** Cap the width of the text box, not only its anchors, and set Line Spacing in TextMesh Pro, which counts in hundredths of an em.
- **Unreal:** Set Wrap Text At or a Size Box with a maximum width, and Line Height Percentage on the text block.
- **Godot:** Cap the width of the RichTextLabel with a container, and set line_separation in the Theme.

## Traps

Text across the full width of the screen. The default line height of 1.2 for long reading. The same line height for headings and body.

## In VR

Keep a panel narrow enough to read with the eyes alone. If the head has to turn for each line, the line is too long.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Line length](https://practicaltypography.com/line-length.html) (Matthew Butterick). The reasoning behind 45 to 90.
- [Line spacing](https://practicaltypography.com/line-spacing.html) (Matthew Butterick). Where 120 to 145% comes from.
- [Disco Elysium considered Twitter its competition for players' attention](https://www.rockpapershotgun.com/disco-elysium-considered-twitter-its-competition-for-players-attention) (Rock Paper Shotgun). Why the dialogue stands in a tall column.
- [Summary of key rules](https://practicaltypography.com/summary-of-key-rules.html) (Matthew Butterick). All the key numbers in one list.
- [Typography in ten minutes](https://practicaltypography.com/typography-in-ten-minutes.html) (Matthew Butterick). The short version.
