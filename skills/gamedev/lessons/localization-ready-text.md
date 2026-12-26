# Text that survives translation

Also called: localization, internationalization, i18n, string table, placeholder, plural rules, CLDR, ICU MessageFormat, text expansion.

Hand translators whole sentences, plural forms and room to grow. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/localization-ready-text/

## Symptoms

- translated text overflows the buttons
- German words don't fit
- sentences read wrong in other languages
- it says 1 items
- how do I prepare my game for translation

## Use it when

From the first string, even with no translation planned, because it costs little then. A game jam entry that will never be translated can skip it.

## Not when

Do not concatenate, not even a name and a colon that a language may order or punctuate another way. Do not abbreviate to make a translation fit before trying a layout that grows.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- string storage: whether text can be changed without touching code
- sentence structure: whether a translator can reorder it
- plural and gender forms: whether the grammar can be right
- context notes: whether the translator knows what a word means
- container sizing: room for longer text
- font coverage and line height: whether the script can be drawn
- text in images and audio: what a table cannot reach
- text direction: layout for right-to-left languages

## Targets and checks

Search the code for string concatenation and literals passed to the UI: there should be none. Run with a pseudo-locale: no plain English is left and no label clips. In a language with several plural forms, such as Ukrainian, format each counted string with 1, 2, 5, 21 and 1.5 and have someone who reads it check the results. Include 0, 11 and 22 among the counts, and check each form against the Unicode plural rules.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Move every player-facing string into the engine's localization tables under a stable key, with a note on where it appears. Replace concatenation with whole sentences and named placeholders. Format counts with the engine's plural support, never with a branch in code. Give identical English words separate keys or a context when their meaning differs. Let labels wrap or containers grow, plan for labels of up to ten characters to reach two to three times their English length, and check that the fonts cover every target language. Format numbers, dates and money by locale.

- **Unity:** Use the Localization package: string tables, and Smart Strings with the plural formatter, such as {0:plural:an apple|{} apples}, which follows the plural rules of the locale.
- **Unreal:** Mark text with LOCTEXT or NSLOCTEXT or keep it in String Tables, fill it with FText::Format and named arguments, and write counts as {NumCats}|plural(one=cat,other=cats) instead of branching in code.
- **Godot:** Wrap strings in tr(), use tr_n for counts, give words with two meanings a context as the second argument, and fill named placeholders with format() so they can be reordered. The default font covers only part of Latin-1, so add fonts for other scripts.

## Traps

Joining sentences from fragments. One Close key for a button and for a distance. Buttons sized around the English word. Text painted into a texture with no string behind it. A font without the accents or scripts you plan to ship. Writing count == 1 to choose singular or plural, which is wrong in languages with other categories. Placeholders that translators cannot reorder.

## In VR

World-space panels sized around English clip or grow into walls. Let them resize with their text and read the longest language at the distance the player stands.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Text size in translation](https://www.w3.org/International/articles/article-text-size) (W3C Internationalization). How much text grows by length, with examples, and why short labels are the hard case.
- [Formatting Messages](https://unicode-org.github.io/icu/userguide/format_parse/messages/) (ICU Documentation). Placeholders, plural and select inside one whole message, the model most tools follow.
- [Plural Rules](https://cldr.unicode.org/index/cldr-spec/plural-rules) (Unicode CLDR). The plural categories and why one and other are not enough.
- [Working with Composite Messages](https://www.w3.org/International/articles/composite-messages/) (W3C Internationalization). Worked examples of how joining pieces breaks on gender, articles and word order.
- [Internationalizing games](https://docs.godotengine.org/en/stable/tutorials/i18n/internationalizing_games.html) (Godot Engine). tr, contexts, plurals, placeholders and containers in one page.
- [Text Localization in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/text-localization-in-unreal-engine) (Epic Games). FText, named arguments, plural forms and advice on what not to build from parts.
- [Plural Localization Formatter](https://docs.unity3d.com/Packages/com.unity.localization@1.5/manual/Smart/Plural-Formatter.html) (Unity Technologies). The plural syntax of Smart Strings and the rules behind it.
- [Crowdsourcing the Localization of Gone Home](https://www.gdcvault.com/play/1020482/Crowdsourcing-the-Localization-of-Gone) (Johnnemann Nordhagen, 2014). A tiny team that opened its game to fan translators. The public page has only the summary.
- [Language Plural Rules](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html) (Unicode CLDR). The plural forms of each language, with the numbers that use each one.

Shipped games:

- **Papers, Please**: Make the dull action pleasant to do, tie pay to it, then add rules and people whose papers force a judgment. [Road to the IGF: Lucas Pope's Papers, Please](https://gamedeveloper.com/design/road-to-the-igf-lucas-pope-s-i-papers-please-i-)
