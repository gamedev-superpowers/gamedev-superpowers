# Who owns generated work

Also called: human authorship, copyrightability, computer-generated works, terms of service, commercial license, digital replica, consent, originality, Midjourney, Suno, ElevenLabs, ChatGPT images, AI images, AI music, AI voice, generated pictures, legal rights.

A tool can let you use a picture that no law lets you stop others from copying. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/ai-and-ownership/

## Symptoms

- who owns AI generated game art
- can I copyright AI art in my game
- can I sell music made with Suno
- can I clone my voice actor's voice
- can someone copy my AI capsule art
- do I own a picture I made with Midjourney
- is it legal to use AI images in a game I sell
- who owns what ChatGPT or an image generator made
- can I sell a game with generated art

## Use it when

Before a generated picture, track or voice becomes something you care about: a logo, main character, capsule, theme or performer's voice. Also when a publisher, investor or buyer asks what you own, and before you hire anyone whose tools you do not know.

## Not when

Do not say an output is copyrighted or public domain, do not treat a tool's terms as law, do not assume a later paid plan covers earlier free-plan output, and do not clone or imitate a recognizable person without recorded consent.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- human contribution: drawing, edits and arrangement may be protectable
- tool plan: decides commercial use
- country: US, UK and EU test authorship differently
- asset role: identity assets need the firmest rights
- performer consent: specific and written
- contracts with artists: a written transfer of rights
- records: source files and dates support a claim
- trademark: may protect a name or logo where copyright does not

## Targets and checks

Every identity asset has a named human author or a written transfer. Every generated asset has a tool, plan and date whose terms allow sale. Every terms page cited was opened and dated. Every recognizable voice or face has a consent document that describes this use.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Do not give a legal opinion. Inventory generated and third-party assets and, for each, record the tool, plan and date, the terms URL with the date read, what a person authored or changed, and whether a real voice or likeness is in it. Mark every asset that carries the game's identity (logo, main character, capsule, theme music, main voice) and report which of them may have no copyright or no commercial license. Keep source files and edit history. Draft the questions for a lawyer for the countries the project sells in.

- **Unity:** Store provenance in AssetImporter.userData or a sidecar file under version control, and keep license files with third-party packages.
- **Unreal:** Store source, plan and license as asset metadata tags, and keep the purchase record for each Fab or third-party pack outside the content folder.
- **Godot:** Keep a license and provenance file beside each third-party or generated folder, and commit the hand-edited source files with it.

## Traps

Reading "you own the output" as "it is copyrighted". Upgrading to a paid plan and assuming older free-plan work is now covered. Keeping no record of what a person changed. Cloning a voice from an old recording session without asking. Using a generated logo you cannot defend. Signing a warranty to a publisher that every asset is yours when some are not.

## In VR

Scanned faces, hands and voices for avatars are likeness and biometric questions. Get written consent that names the use, and ask a lawyer.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Copyright and Artificial Intelligence, Part 2: Copyrightability](https://www.copyright.gov/ai/Copyright-and-Artificial-Intelligence-Part-2-Copyrightability-Report.pdf) (US Copyright Office, 2025, Conclusions, January 2025). What prompts, a person's own inputs, arrangement and later edits can and cannot protect.
- [The Final Word? Supreme Court Refuses to Hear Case on AI Authorship](https://www.hklaw.com/en/insights/publications/2026/03/the-final-word-supreme-court-refuses-to-hear-case-on-ai-authorship) (Holland & Knight, 2026). How Thaler v. Perlmutter ran and where it ended.
- [Report on Copyright and Artificial Intelligence](https://www.gov.uk/government/publications/report-and-impact-assessment-on-copyright-and-artificial-intelligence/report-on-copyright-and-artificial-intelligence) (UK Government, 2026, Computer-generated works). The current UK rule and the proposal to remove it.
- [Case C-5/08, Infopaq International v Danske Dagblades Forening](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:62008CJ0005) (Court of Justice of the European Union, 2009). The EU test of the author's own intellectual creation.
- [Midjourney Terms of Service](https://docs.midjourney.com/docs/terms-of-service) (Midjourney, 2026, effective May 27, 2026, read December 25, 2026). Ownership, the revenue threshold, the license you give and public by default.
- [Suno Terms of Service](https://suno.com/terms) (Suno, 2026, effective September 3, 2026, read December 25, 2026). What paid and free users get, and no promise of copyright.
- [Can I publish the content I generate on the platform?](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform) (ElevenLabs, read December 25, 2026). No commercial license on the free plan, and attribution.
- [SAG-AFTRA's New Video Game Agreement](https://www.dglaw.com/sag-aftras-new-video-game-agreement/) (Davis+Gilbert LLP, 2025). Consent, the recognizability test, replicas made without union recordings and generation in the running game.
- [Inside the New SAG-AFTRA Interactive Media Agreement](https://www.legal500.com/intelligence/united-states/technology/inside-the-new-sag-aftra-interactive-media-agreement-new-standards-for-ai-and-digital-replicas) (Legal 500, 2026). The written consent standard and what ordinary audio processing is left out.
