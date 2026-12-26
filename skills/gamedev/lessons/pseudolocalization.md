# Pseudolocalization

Also called: pseudolocalization, pseudo-locale, text expansion, hard-coded strings, localization testing, i18n testing, truncation.

Fake a translation today and see what the real one would break. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/pseudolocalization/

## Symptoms

- how do I test localization without translations
- some text stays in English after translating
- text is cut off in other languages
- missing characters show as boxes
- find hardcoded strings

## Use it when

As soon as the first strings are in tables, then at every milestone. Real translations still need their own check in the game once they arrive.

## Not when

Do not write pseudo text into source tables or ship it. Do not fix a clipped label by shrinking the font below your minimum size. Do not treat a clean run as proof that a translation is good.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- padding amount: how hard the layout is tested
- accented and foreign characters: font and encoding coverage
- brackets: seeing cut ends and joined strings
- mirroring: readiness for right-to-left languages
- where it is applied: at run time or on export
- screen coverage: states that are rarely visited
- automated check: whether problems are found again after each change

## Shipping bar

What a shipped version does that a first working version leaves out: Pseudo text from the first English strings, padded by 30 to 50% depending on length with characters specific to the target language, made at export so that the string database is not polluted.

Signs of the first-try version, to look for in a render or a run:
- One pass near release
- Only the main menu was checked
- Players find the hard-coded words and missing capitals

From [Pseudo-Localization – A Must in Video Gaming](https://www.gamedeveloper.com/programming/pseudo-localization-a-must-in-video-gaming).

## Targets and checks

With the pseudo-locale on, every visible player-facing string starts with [ and ends with ]. Automate it: walk the text nodes of each screen and fail any without both brackets or larger than its box.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Add a pseudo-locale, using the engine's own where it has one: accented letters, brackets around each string, padding of 30 to 50% (the most for short strings), placeholders and markup left intact. Make it selectable by a launch flag or debug menu and keep it out of release builds. Then visit every screen, dialogue and HUD state, capture each and list plain text (hard-coded), cut-off brackets, missing glyphs and brackets in the middle of a sentence (joined strings). Fix the cause, not the one string.

- **Unity:** In the Localization package create a Pseudo-Locale (Assets > Create > Localization > Pseudo-Locale) and select it in the Game view locale menu. Its methods include Preserve Tags, Expander, Accenter and Encapsulator, and Character Substitutor helps find hard-coded text.
- **Unreal:** Run with -culture=keys to show localization keys in place of text: whatever still reads as words did not come from the localization system. It does not test length, so add an expanded test culture of your own.
- **Godot:** Turn on pseudolocalization in Project Settings: accented letters, doubled vowels, fake right-to-left, asterisks, expansion_ratio (0.3 covers most cases), prefix and suffix. TranslationServer.pseudolocalization_enabled switches it while the game runs.

## Traps

Padding so little that German would still break the box. Mangling placeholders and tags, which reports bugs that do not exist. Saving pseudo text into the translation database. Checking the main menu only. Forgetting that text in images and recorded voice is untouched. Running it once, a week before release, when the point was to run it early.

## In VR

World-space panels and wrist menus need the same pass, checked in the headset at the distance they are read from.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Pseudo-Localization – A Must in Video Gaming](https://www.gamedeveloper.com/programming/pseudo-localization-a-must-in-video-gaming) (Adolfo Gómez-Urda). When to start, how much to pad by string length and screenshots of bugs it caught in a shipped game.
- [Pseudo-Localization](https://docs.unity3d.com/Packages/com.unity.localization@1.4/manual/Pseudo-Localization.html) (Unity Technologies). What the built-in pseudo-locale finds, with a button that overflows and its fix.
- [Pseudo-Localization Methods](https://docs.unity3d.com/Packages/com.unity.localization@1.5/manual/Pseudo-Localization-Methods.html) (Unity Technologies). Each transformation and how much the expander adds by string length.
- [Pseudolocalization](https://learn.microsoft.com/en-us/globalization/methodology/pseudolocalization) (Microsoft). What accents, padding and delimiters each reveal, and why it does not replace testing real translations.
- [Test your app with pseudolocales](https://developer.android.com/guide/topics/resources/pseudolocales) (Android Developers). An accented and a right-to-left pseudo-locale on a platform that builds them in.
- [Pseudolocalization](https://docs.godotengine.org/en/stable/tutorials/i18n/pseudolocalization.html) (Godot Engine). Every setting of Godot's version and how to change it at run time.
- [Debugging Localization Keys](https://dev.epicgames.com/documentation/en-us/unreal-engine/debugging-localization-keys-in-unreal-engine) (Epic Games). How to show keys instead of text to find what is not localized.
- [Localization basics in Unreal Engine 5](https://crdg.jp/studio-tech-1/en/2025/07/10/3588/) (Game Foundry, 2025). A studio's notes on the workflow, including Unreal's leetspeak test switch.
- [Text size in translation](https://www.w3.org/International/articles/article-text-size) (W3C Internationalization). How much short and long English text grows in other languages.

Shipped games:

- **Firewatch**: Fire events from gameplay, keep what happened as facts on blackboards, give each response a list of required facts, and take the matching one with the most requirements, with a manual priority for the exceptions. [Do You Copy? Dialog System and Tools in Firewatch](https://www.youtube.com/watch?v=wj-2vbiyHnI)
