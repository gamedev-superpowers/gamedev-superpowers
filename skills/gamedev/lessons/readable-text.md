# Text people can read

Also called: text size, font size, readability, contrast ratio, body height, UI scale, 10-foot UI, legibility, WCAG.

Size text for the distance it is read from. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/readable-text/

## Symptoms

- text is too small to read on the TV
- UI is unreadable on Steam Deck
- HUD text disappears against the sky
- players say the font is hard to read
- text overlaps when I make it bigger
- text is hard to read
- text on image

## Use it when

For every string a player has to read: menus, HUD numbers, prompts, item descriptions, subtitles. Settle the minimum before the HUD is laid out. A logo or a shop sign in the background that carries no information does not have to meet it.

## Not when

Do not raise every size by eye. Measure one glyph per font and derive the sizes. Do not force the HUD minimum on decorative lettering inside the world. Do not turn on automatic font shrinking to make long text fit: it hides the overflow and breaks the minimum size.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- body height: whether letters are large enough from where the player sits
- font face: how large and clear a given size reads
- panel or outline: contrast that holds over any scene
- text color: the ratio against its backing
- line length and spacing: how hard a paragraph is to follow
- amount of text: whether it has to be read at all
- UI scaling rule: how sizes change with resolution and screen
- player text scale: the range each person can reach

## Targets and checks

Screenshot each screen at the target resolution. Measure the body height of the smallest string in pixels, counting an outline only if it contrasts with what is behind it by more than 2:1, and compare with the minimum. Capture gameplay text over the brightest and busiest view and compute contrast from the pixels. Set text scale to 200% and check that nothing is clipped, overlaps or needs scrolling in two directions.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Give every on-screen string a style from one table (font, size, weight, color, backing) and remove sizes set by hand. Choose the size from the rendered body height, descender to ascender, in screen pixels at the target resolution: Xbox guidance asks at least 26 px on console and 18 px on PC at 1080p, and twice that at 4K. Add a text size option up to 200% and make containers grow and wrap with it. Put text that sits over gameplay on a panel or give it an outline. Check contrast against the lowest-contrast background behind each string: 4.5:1, or 3:1 for large text.

- **Unity:** In uGUI set the Canvas Scaler to Scale With Screen Size with a reference resolution, then apply the player's text scale. TextMeshPro Auto Size can shrink text below your minimum and costs time on text that changes often; set its minimum or grow the box.
- **Unreal:** Project Settings > Engine > User Interface holds Application Scale, the DPI Scale Rule and the DPI Curve. Check what the curve gives at 1280x800, 1080p and 4K before sizing single widgets.
- **Godot:** Choose the stretch mode and aspect under Project Settings > Display > Window, and set Theme.default_font_size so that one value scales the Controls that use the theme. Set autowrap_mode on Labels and give backing through the normal StyleBox.

## Traps

Judging size in the editor, half a meter from the screen. Assuming a layout that reads on a TV also reads on a handheld. Thin type over a moving scene with only a soft shadow. A text size slider that clips labels at its largest step, or that grows the menus and not the HUD. Checking contrast against the average color of the sky and not the white cloud the text passes over. Adding a text size option whose larger sizes overflow every box. Placeholder text as the only label.

## In VR

World text is read by the angle it covers, so set it by size at its distance and judge it in the headset. The desktop mirror looks sharper than what the wearer sees.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [XBOX Accessibility Guideline 101: Text display](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-101-text-display) (Microsoft). Minimum body heights for console, PC, VR and handheld screens, how to measure them, and spacing and line length for blocks of text.
- [XBOX Accessibility Guideline 102: Contrast](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-102-contrast) (Microsoft). Which ratio applies to which element, what counts as large text and how to measure over a background that is not flat.
- [Understanding Success Criterion 1.4.3: Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) (W3C). The definition of the contrast ratio that game guidelines borrow, with its exceptions.
- [Understanding Success Criterion 1.4.4: Resize Text](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html) (W3C). Why text should grow to 200% without losing content, the test a size slider has to pass.
- [Steam Deck and Steam Machine Compatibility Review](https://partner.steamgames.com/doc/steamdeck/compat) (Valve). The text size a handheld is reviewed against, in pixels at its own resolution.
- [Human Interface Guidelines: Typography](https://developer.apple.com/design/human-interface-guidelines/typography) (Apple). Default and minimum sizes in points for phone, desktop, TV and headset, which shows how far the right size moves with the screen.
- [Canvas Scaler](https://docs.unity3d.com/Packages/com.unity.ugui@2.0/manual/script-CanvasScaler.html) (Unity Technologies). How uGUI sizes follow the screen, the first thing to check when text is right on one resolution only.
- [Use an easily readable default font size](https://gameaccessibilityguidelines.com/use-an-easily-readable-default-font-size/) (Game Accessibility Guidelines). Players on small text, and the 28 px at 1080p that TV interface guidelines ask for as a minimum.
- [Understanding Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) (W3C). The same for icons, borders and controls.
- [Refactoring UI](https://www.refactoringui.com/) (Adam Wathan and Steve Schoger, 2018). "Don't use gray text on colored backgrounds".

Shipped games:

- **God of War Ragnarök**: Santa Monica rebuilt most of the UI code, set a minimum body font size, built dynamic layouts for text scaling and translation, moved icons into one custom font and reworked menus where playtests showed players lost. ['God of War Ragnarök': Building the UI for a AAA Sequel](https://www.youtube.com/watch?v=C5gfkeFXDq8)
