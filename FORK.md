# T3 Code (Majestic)

A personal fork of [pingdotgg/t3code](https://github.com/pingdotgg/t3code). The `fork` branch is `upstream/main` with a few commits rebased on top. Mostly they pull in fixes and features before upstream merges them, plus a few changes that only make sense for this fork.

The owner does not read this codebase's code, and upstream's maintainers mostly don't either: frontier models write and check the changes, under the repository's lint, type and test rules. Never hand work back with a request to look over the code, such as new layout code. Verify it yourself, in the running app where the change shows, and report what you checked and what you could not.

## Ahead of upstream

Each of these is meant to be dropped once upstream has it, through its own PR or an equivalent fix.

### From upstream PRs

None right now.

### Not in an upstream PR


## Fork only


## Syncing

Rebase `fork` onto `upstream/main`. Drop any commit from Ahead of upstream that upstream now covers.

Before rebasing, note the old base, `git merge-base fork upstream/main`. After it, report the notable upstream features that landed since then: a new setting, panel, view or workflow, or a visible change to one people use every day, such as customizable sidebar thread rows. Fixes, polish, tests and refactors don't count. Upstream lands a few hundred `feat` commits a month, so shortlist from `git log --format='%h %s' <old-base>..upstream/main --grep='^feat'` and the diff of `docs/user/` over the same range, then read the PR for each likely one. Give each a line or two on what it does and where to find or turn it on, with its PR link, and point out any that overlap a fork feature.

Keep the rest of the report to what needs a decision or changes how the app behaves. Leave out conflicts that kept both sides, and fork changes that went away because upstream removed the code they touched.

A closed PR may have been superseded rather than abandoned: its closing comment usually names the replacement, which can cover only part of the commit, so keep what it leaves out and link the replacement.

If the closing comment names no replacement, read the comments on the issue the PR was fixing. GitHub only lists a PR on the issue when the PR says "Closes #<issue>", and some contributors link their PR in an issue comment instead.

When an entry gets an upstream PR, move it to From upstream PRs.

After rebasing, run `vp i`: upstream often changes dependencies, and builds, including the one behind the update button, fail until they are installed.

Install never downloads the Chromium that web browser tests run in. When a sync bumps `playwright` in `apps/web/package.json`, run `node apps/web/node_modules/playwright/cli.js install --only-shell chromium`, as CI does.

Translation catalogs (`apps/{web,mobile,desktop}/src/i18n/translations`) and `apps/server/src/provider/agentContextBudget.json` are generated, so don't merge them by hand. Drop the previous sync's regeneration commit at the start of the rebase. On a conflict in either, keep upstream's side with `git checkout --ours <file>` (during a rebase "ours" is upstream) and continue. After the rebase, run `vp run i18n:generate` in `apps/web`, `apps/mobile` and `apps/desktop`, then `vp run i18n:check`. For the budget, run `vp test run src/provider/AgentContextBudget.test.ts` in `apps/server` and copy the measured values it prints into the JSON: the test wants an exact match, not a ceiling. Commit both as one `chore` commit at the tip.
