# What stores ask about AI

Also called: ai disclosure, content survey, pre-generated, live-generated, generative ai policy, eu ai act article 50, deepfake labeling, awards eligibility.

Each place asks a different question, so keep one honest record and answer from it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/ai-disclosure-rules/

## Symptoms

- do I have to disclose AI on Steam
- what do I put in the Steam content survey about AI
- does AI code need to be disclosed
- can I enter awards if I used AI
- do I need to label AI in my game under the EU AI Act

## Use it when

Before the first public build and again before each submission: a store page, a demo, a festival or award entry, a console or phone release. Also the day a contractor, an asset pack or a plugin brings in something you did not make.

## Not when

Do not state a rule from memory or from a blog summary, and do not call a disclosure complete while the source of any shipped asset is unknown. Do not reword live generation as pre-generation, and do not remove a notice to avoid criticism while the content remains.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- store: what its form counts as AI use
- content kind: shipped, marketing or tool only
- live or pre-generated: guardrails and reporting
- awards: eligibility can be stricter than the store
- region: law applies beside store rules
- suppliers: contracts that require them to say what they generated
- replacement: removing the asset changes the honest answer
- record kept early: costs minutes instead of days

## Targets and checks

Compare the record with the build's file list: every shipped art, audio and text file has a row. Search the code for model API hosts and keys. Each rule quoted in the report has a URL and the date it was opened. For live generation, send hostile prompts and confirm the filter and the player's report path work.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build the disclosure record before answering any form. List every asset and text that ships or markets the game (art, audio, voice, writing, translation, code, store art, trailer), and for each the tool or person, the date and whether it is still in the build. Search the project for generated placeholders, third-party packs and runtime calls to model APIs. Then, for each target store, award and region, open the current official page, note the date read, and map the rows onto that page's question. Report what is live-generated separately, with its filters and report button. Where a page cannot be opened or a term is unclear, say so and leave the answer to the person. Do not file or submit anything.

- **Unity:** Tag generated and bought assets with asset labels (AssetDatabase.SetLabels or the Inspector) and list what a build includes from the build report, so placeholders in Resources or StreamingAssets are not missed.
- **Unreal:** Record source and tool as asset metadata tags, and use the Reference Viewer to see whether a generated asset is still referenced by a cooked map.
- **Godot:** Keep the record beside the resources or as resource metadata, and check the export preset's resource filters, since files can ship even when no scene uses them.

## Traps

Answering "no AI" while a placeholder from an old test is still in a folder that ships. Assuming that what one store does not ask, an award will not ask either. Forgetting the capsule, trailer and translation. Trusting an asset seller's silence. Writing a vague notice ("some AI was used") when you could say what and where. Copying a list of store rules from a blog without the date.

## In VR

A headset or platform store has its own developer terms. Read them for the exact device; Steam's answer does not carry over.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Content Survey (Steamworks documentation)](https://partner.steamgames.com/doc/gettingstarted/contentsurvey) (Valve, AI section, read December 25, 2026). The form's own words on what counts, the split into pre-generated and live-generated, guardrails, and how Valve reviews it.
- [Valve tweak Steam AI disclosure form for developers to clarify it's for content consumed by players](https://www.gamingonlinux.com/2026/01/valve-tweak-steam-ai-disclosure-form-for-developers-to-clarify-its-for-content-consumed-by-players/) (GamingOnLinux, 2026). What changed in January 2026 against the form of early 2024, including store page material and the public statement.
- [Content creator quality guidelines](https://itch.io/docs/creators/quality-guidelines) (itch.io, AI disclosure, read December 25, 2026). The disclosure field, what is not generative AI, and when pages may be delisted.
- [Generative AI Disclosure tagging](https://itch.io/t/4309690/generative-ai-disclosure-tagging) (itch.io (leafo)). The content types the field asks about, including code, and that asset creators must fill it in.
- [Microsoft Store Policies](https://learn.microsoft.com/en-us/windows/apps/publish/store-policies) (Microsoft, 2026, 11.16, effective October 22, 2026, read December 25, 2026). The duties for live generated content, on PC and Xbox.
- [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) (Apple, 2026, 1.2 and 5.1.2, updated October 16, 2026, read December 25, 2026). Safeguards for apps that create content with AI, and consent before data goes to a third-party AI.
- [Understanding Google Play's AI-Generated Content policy](https://support.google.com/googleplay/android-developer/answer/14094294) (Google, read December 25, 2026). Which apps the policy covers and which it leaves out.
- [Epic Games Content Guidelines](https://store.epicgames.com/en-US/content-guidelines) (Epic Games, 2024, updated September 12, 2024, read December 25, 2026). No mention of AI on the page.
- [2027 BAFTA Games Awards now open for entries](https://www.bafta.org/media-centre/press-releases/2027-bafta-games-awards-entries-open/) (BAFTA, 2026). The updated rule on tools and human creative achievement.
- [The Indie Game Awards snatches back two trophies from Clair Obscur over its use of generative AI](https://www.engadget.com/gaming/the-indie-game-awards-snatches-back-two-trophies-from-clair-obscur-over-its-use-of-generative-ai-164730842.html) (Engadget, 2025). A rule with no exceptions, applied to placeholders that had been patched out.
- [Some IGF jurors won't vote for any AI use. Plan your disclosure](https://indietooling.com/posts/igf-jurors-ai-disclosure) (indietooling, 2026). The jurors' statement, the lack of a written IGF rule, and how one game can answer two forms differently.
- [Regulation (EU) 2024/1689, the Artificial Intelligence Act](https://eur-lex.europa.eu/eli/reg/2024/1689/oj) (European Union, 2024, Article 50). The transparency duties in the law's own words.
- [The Digital Omnibus on AI enters into force today](https://www.lewissilkin.com/insights/2026/07/27/the-digital-omnibus-on-ai-enters-into-force-today) (Lewis Silkin, 2026). A law firm on the change that gave AI systems already on the market until December 2, 2026 to mark their output.
