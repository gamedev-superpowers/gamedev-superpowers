# Publisher or self-publish

Also called: publishing agreement, recoup, advance, revenue share, net revenue, milestone payment, audit right, self-publishing, right of first refusal.

Work out when you get paid before you look at the percentage. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/publisher-or-self-publish/

## Symptoms

- a publisher offered us a deal, is it good
- what does recoup mean in a publishing contract
- should I find a publisher or release it myself
- the game sold well but we have not been paid
- what percentage does an indie publisher take
- how do I get the rights to my game back

## Use it when

Look for a publisher when you can name what is missing: money to finish, console ports, languages, or marketing you cannot do. Publish yourself when the game is nearly done, you can pay for the rest, and somebody on the team will really do the store page, the festivals and the emails. A company that brings neither money nor a written plan has to explain what its share is for.

## Not when

Do not call a clause standard, safe or illegal. Do not compare deals on the final percentage alone. Do not treat an advance as profit. Do not present averages from collected contracts as what the person will be offered.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- recoup share: whether you are paid while the publisher is being repaid
- amount owed: advance, markup and which costs count
- later split: what you keep of a hit
- definition of net revenue: what is taken out before the split
- scope of rights: platforms, languages, merchandise and sequels
- term and exit: how long, and what returns to you
- milestones: how easily payment can stop
- audit and statements: whether you can check the numbers
- budget: a smaller game needs a smaller advance, or none
- services: pay for one missing skill and keep the rights
- lift: how much more the game earns because of this publisher

## Shipping bar

What a shipped version does that a first working version leaves out: The deal is no worse than what other studios signed: in the 2026 sample of over 130 agreements the average one keeps ownership with the developer, grants an audit right, runs 6 to 7 years, lets the publisher negotiate for a sequel, and with an advance pays the developer 57.9%.

Signs of the first-try version, to look for in a render or a run:
- The publisher owns the intellectual property
- No right to inspect the books
- A term with no end
- Deductible costs without a cap

From [2026 Publishing Agreement Market Report](https://indiegamepublishing.com).

## Targets and checks

Recompute the table by hand at the recoup point: publisher receipts must equal the amount owed there, and the two sides must add up to total income at every row. Check that a markup and each deductible cost change the recoup point. For every extracted term, quote the clause number and confirm it against the document. List each term marked "not stated".

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Help compare offers. Do not give legal advice, sign, reply to a publisher or share the contract with an outside service without the person's consent. From the contract text extract, with clause numbers: advance and payment schedule, markup, every deductible cost and its cap, share during and after recoup, statement and audit rights, milestone approval, platforms and territory, term and renewal, termination by each side, rights after termination or breach, intellectual property, sequels and derivative works, competing-games clause, price and discount control, store account ownership. Write "not stated" for anything missing. Then build a small model with inputs for advance, markup, costs and shares, and print what each side has received at 5 or more levels of income, plus the income where recoup ends. State whether income is before or after store cut, tax and refunds. Add a self-publishing row that includes the money the person must find. Use low, middle and high income cases the person supplies, and never a predicted number. End with a list of questions for the publisher and a list for a lawyer.

- **Unity:** Before milestones, keep a one-step build from a tagged commit so a delivery can be repeated. List Asset Store and package licenses: many cannot be handed to another company with the source.
- **Unreal:** Record the build target and engine version per milestone. The engine royalty is owed on gross revenue, so check in the current Unreal license and in the contract who pays it, and put it in the model.
- **Godot:** The engine takes no royalty. Console versions need a third-party port, so write who pays for it and whether that cost is recovered before you are paid.

## Traps

Comparing the final split and ignoring what is repaid first. Signing without a lawyer who knows game contracts. Budgeting on royalties for the months right after launch: under a deal like A there may be none, so plan the cash. Taking a "50% share" of ownership as harmless: a lawyer who negotiates these deals warns that in North America each co-owner may be able to use the whole. Asking the publisher for references instead of finding the studios yourself, including those whose games sold badly.

## Clauses to take to a lawyer

Read each one as "what are they allowed to do", and ask what happens on the worst day. Definition of net revenue: list every cost that may be deducted, with a cap and written approval. Recoup: ask for a share from the first sale, and no markup. Statements and audit: monthly or quarterly, with the right to inspect the books. Milestones: who approves, how fast, and how many tries. Rights: name the platforms and languages, and get back any that are not used by a date. Ownership: the game, name and code stay yours, even after a breach. Term: a number of years, not forever, with a short clear exit. Sequels: a right to negotiate, not a right to publish on the same terms. Competing games: strike it or narrow it. Price cuts and bundles: your approval. Store page: who owns the Steam app, and how it is transferred. Bankruptcy or sale of the publisher: rights return to you.

## In VR

Ask which headset stores the publisher has shipped on. Treat platform exclusivity money as separate income, and write down whether it goes through recoup.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [2026 Publishing Agreement Market Report](https://indiegamepublishing.com) (Kellen Voyer and Haley Maclean, Voyer Law, 2026). Advances, shares, recoup, ownership and length in over 130 agreements dated 2017 to 2026, collected by a law firm.
- [Development and Publishing Agreement (Raw Fury template, with a developer's comments)](https://docs.google.com/document/d/1IeRLLBHUIly9UD5PxXf8sWmaB-lGyTwf/edit) (Raw Fury, comments by Jan Willem Nijman, 2020). A complete contract from a known publisher, with a developer's objections beside the clauses.
- [Developer Resources](https://rawfury.com/developer-resources/) (Raw Fury, 2026). Why the publisher made its agreement public, what it does for its share, and which costs it recovers, with templates for a pitch and a budget.
- [What makes for a good game publishing contract?](https://newsletter.gamediscover.co/p/what-makes-for-a-good-game-publishing) (Simon Carless, GameDiscoverCo, 2020). Works a $500,000 deal through to the sales it needs, and collects the arguments for and against its terms.
- [What a good (and bad) indie game publishing deal looks like](https://www.pcgamer.com/what-a-good-and-bad-indie-game-publishing-deal-looks-like) (Tyler Wilde, PC Gamer, 2020). Voyer's earlier sample of 30 contracts, and the list of terms he tells developers to refuse.
- [Five key publishing contract pitfalls for indies to avoid](https://www.gamedeveloper.com/marketing/five-key-publishing-contract-pitfalls-for-indies-to-avoid) (Danielle Riendeau, reporting Kellen Voyer, 2023). Report of a GDC talk by the same lawyer on license scope, recovered costs, marketing promises, extra content and shared ownership.
- [Game developer and publisher battle over step in rights](https://www.lewissilkin.com/insights/2026/08/18/game-developer-and-publisher-battle-over-step-in-rights-102nq8w) (Aaron Trebble, Lewis Silkin, 2026). What a court saw in one contract: up to $8 million of funding, a rejected milestone and a clause that hands over development.
- [GDC State of the Game Industry Report - Insights on Job Market, AI, Next-Gen and More](https://www.animenewsnetwork.com/press-release/2026-11-12/gdc-state-of-the-game-industry-report-insights-on-job-market-ai-next-gen-and-more/.243773) (GDC Festival of Gaming, press release on Anime News Network, 2026). Where studios say their money comes from, from over 2,600 respondents, with a warning about who tends to answer.
- [Shadow publishing gives studios more control as developers take charge of their own success](https://gamesbeat.com/shadow-publishing-gives-studios-more-control-as-developers-take-charge-of-their-own-success-gamesbeat-next-2026/) (Sam Smith, GamesBeat, 2026). A publisher on selling single services to self-funded studios, told at an event sponsored by the other speaker's company.
- [The Balatro Timeline](https://localthunk.com/blog/balatro-timeline-3aarh) (LocalThunk, 2025). A solo developer's own account of choosing a publisher: several offers, a lawyer, calls to other studios and a release plan.
- [Indie dev cancels contract with publisher over "predatory" behaviour](https://www.gamesradar.com/indie-dev-cancels-contract-with-publisher-over-predatory-behaviour/) (Hirun Cryer, GamesRadar+, 2022). Mojiken's accusation and PQube's answer, side by side, in a dispute about a grant and console rights.
