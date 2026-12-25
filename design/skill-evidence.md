# Why the plugin is built this way

The studies behind the choices in `data/gamedev/` and `hooks/`, read in December 2026. None of them is about games, and nobody has measured this plugin yet. When a run disagrees with a choice below, believe the run.

| Choice | What was found |
| --- | --- |
| Teach a way of working, and open techniques only when they are needed | Over 87 tasks, skills raised the pass rate from 33.9% to 50.5%, most where the agent lacked a procedure. They made 13 tasks worse, usually by pushing one solution without saying when it applies. [SkillsBench](https://arxiv.org/html/2602.12670) |
| Keep `SKILL.md` short | In the same study compact skills gained 19.0 points and exhaustive ones 0.7. The best models follow 68% of 500 instructions given at once. [IFScale](https://arxiv.org/html/2507.11538) |
| Read the project before the lessons | "Explore project first, then invoke skill" did better than "You MUST invoke the skill", which made the agent copy the documentation and miss the project. [Vercel](https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals) A weak plan did worse than no plan. [From Plan to Action](https://arxiv.org/abs/2604.12147) |
| Leave out what the agent can see for itself | Files that describe a repository did not raise success, and those written by a model raised the cost by 20% or more. [Evaluating AGENTS.md](https://arxiv.org/html/2602.11988) |
| Use the words people type in the description, and add a session hook | Vercel's agents never opened the skill in 56% of the runs. An earlier version of ours was opened for 3 of 12 vague game requests, because the requests looked easy |
| Only `name` and `description` in the frontmatter | The [open format](https://agentskills.io/specification) knows few other keys, and some loaders refuse a file that has more |
| Ask only when two readings lead to different work | Agents seldom notice that a request is unclear. One that asked recovered 89% of what a full description gives. [Ambig-SWE](https://arxiv.org/html/2502.13069) |
| Look for what exists before writing | By the fifth turn, half of the task chains held a copy of code that was already there, and the tests still passed. [RepoReuse](https://arxiv.org/abs/2609.35357)* |
| Take the bar from outside the model | Agents praised their own middling work. Written criteria improved even the first version. [Anthropic](https://www.anthropic.com/engineering/harness-design-long-running-apps) |
| Check with a run, a number or a picture | Models do not correct themselves without feedback from outside, [says a survey](https://arxiv.org/abs/2406.01297), and can [make a right answer wrong](https://arxiv.org/abs/2310.01798)*. Seeing the rendered picture helps. [MatPlotAgent](https://arxiv.org/html/2402.11453) |
| One check for each outcome, failing before and passing after | A single test as the target gave partial fixes. [SWE-Doctor](https://arxiv.org/abs/2607.00990)* Tests that fail first doubled the precision of patches. [SWT-Bench](https://arxiv.org/abs/2406.12952) |

\* Only the abstract was read.

## What speaks against it

- Vercel's best result had an index of everything in the context, the opposite of a short `SKILL.md`. `--variant map` builds that version.
- A hook runs code that nobody asked for. Codex wants the person to approve it, and its public directory refuses a plugin that has one, so `package_plugin.py --openai` leaves it out.
- Advice ages as models improve. The same rules [helped GPT-4o and hurt GPT-5](https://arxiv.org/abs/2510.22251)*.

## What is not known

- Does the hook make an agent use the skill more often, and is the game better for it? `--variant no-hook`
- Do the lessons add anything to the method? `--variant method-only`
- Does the bar change what a player sees?
- What does the plugin cost on a small edit?

The [sprints](../evals/sprint/README.md) are there to answer this.
