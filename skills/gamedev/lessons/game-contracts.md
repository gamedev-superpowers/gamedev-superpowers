# Game contracts

Also called: assignment, license, work made for hire, vesting, recoupment, milestone, termination for cause, reversion, revenue share, contract, agreement, profit split, freelancer, co-founder, partner, sign, paperwork, revenue split, business partner.

Write it down while everyone is still friends. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/game-contracts/

## Symptoms

- a former teammate says part of the game is theirs
- a contributor leaves and keeps the same share
- nobody can show a signed agreement for the art or music
- a publisher takes its costs and no money reaches the developer
- the developer cannot get out of a publishing deal
- working with a friend without any agreement
- how to split the money with my team
- paying a freelance artist or programmer
- what to check before signing with a publisher
- who owns the game if someone quits

## Use it when

Use it before anyone outside you makes something for the game, before two people start calling it theirs, and before you sign with a publisher. A solo developer with a bought asset pack still has a contract: the license. For choosing whether to sign with a publisher at all, see the lesson on publisher or self-publish.

## Not when

Do not present generated contract text as legally sound, do not assume that US rules apply elsewhere, and do not treat payment as a transfer of rights.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- assignment or license, and of what exactly
- vesting schedule and leaving terms
- definition of revenue and allowed deductions
- recoupment before the split
- who accepts a milestone and by when
- termination rights and what is repaid
- which country's law applies

## Targets and checks

For every person who contributed, find a signed agreement that names the work and the rights. For a publishing draft, find the clause that answers each item on the checklist and list those with no clause.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

When a project brings in a contractor, a partner or a publisher, do not draft final legal text as if it were advice. Ask which country each party is in, then produce a plain checklist and a list of open questions: what is delivered, who owns it and from when, pay and what is deducted, vesting and leaving, termination by each side, and what happens to rights afterwards. Keep a register in the repository of who made each asset and under which signed agreement or license. Say that the user should have a lawyer review anything that transfers rights, lasts years or could leave them owing money.

- **Unity:** Keep the asset register beside the project: Asset Store and package licenses are agreements too, and each has its own terms.
- **Unreal:** Record Fab and Marketplace content with its license, and check the engine's own license terms before promising a royalty-free deal to anyone.
- **Godot:** Godot is MIT licensed and asks for its copyright notice to be shown; record each add-on's license separately.

## Traps

Relying on a chat message as the agreement. Splitting profits without saying what profit is. A share with no vesting. Signing a milestone that only the publisher can judge, with no time limit to accept it. Assuming a termination clause that looks mutual is mutual. Copying a template written for another country.

## Clauses to take to a lawyer

```text
Contractor   deliverables, dates, fee, kill fee, assignment, portfolio use,
             third-party material, credit
Co-founder   shares, vesting, roles, who decides, leaving, death,
             what the company owns already
Publisher    license scope, territory, term, deductions, recoupment,
             audit right, milestones and how they are accepted,
             termination by each side, rights coming back, sequels
```

## In VR

No difference for the contract itself. Platform agreements for headsets have their own terms to read.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Indie Game Rev-Share Agreements: What Developers and Studios Need to Know](https://legalmoveslawfirm.com/indie-game-rev-share/) (Zachary Strebeck, 2026). A US lawyer on what a shared-revenue team must write down: ownership, vesting, leaving and what counts as revenue.
- [Circular 30: Works Made for Hire](https://www.copyright.gov/circs/circ30.pdf) (U.S. Copyright Office). The office's own account of when commissioned work belongs to whoever ordered it.
- [Circular 1: Copyright Basics](https://www.copyright.gov/circs/circ01.pdf) (U.S. Copyright Office). Who owns a work when it is made, and that a transfer generally needs a signed writing.
- [Thinking through Publishing Contracts: Tips and Lessons Learned](https://gamedeveloper.com/business/thinking-through-publishing-contracts-tips-and-lessons-learned) (Howard Tsao, 2012). A developer marks up real clauses on deductions, milestones and termination, with the changes asked for.
- [Five key publishing contract pitfalls for indies to avoid](https://www.gamedeveloper.com/marketing/five-key-publishing-contract-pitfalls-for-indies-to-avoid) (Danielle Riendeau, reporting Kellen Voyer, 2023). A games lawyer's five problem areas: license scope, royalties, marketing, add-on content and ownership of the game.
- [Hooded Horse co-founder says publishers should ditch 'horrible' recoup clauses to help devs](https://gamedeveloper.com/business/hooded-horse-co-founder-says-publishers-should-ditch-horrible-recoup-clauses-to-help-devs) (Chris Kerr, 2024). The publisher of Manor Lords argues against recovering costs before the developer is paid.
- [When “We’ll be Together Forever” Goes Sour; How to Protect Yourself When Partners Part Ways (Part 2)](https://www.gamedeveloper.com/business/when-we-ll-be-together-forever-goes-sour-how-to-protect-yourself-when-partners-part-ways-part-2-) (Jonathan Sparks, 2013). Buy-out and voting clauses for a partner who leaves or dies.
