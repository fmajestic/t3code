# T3 Code (Majestic)

A personal fork of [pingdotgg/t3code](https://github.com/pingdotgg/t3code). The `fork` branch is `upstream/main` with a few commits rebased on top. Mostly they pull in fixes and features before upstream merges them, plus a few changes that only make sense for this fork.

The owner does not read this codebase's code, and upstream's maintainers mostly don't either: frontier models write and check the changes, under the repository's lint, type and test rules. Never hand work back with a request to look over the code, such as new layout code. Verify it yourself, in the running app where the change shows, and report what you checked and what you could not.

## Ahead of upstream

Each of these is meant to be dropped once upstream has it, through its own PR or an equivalent fix.

### From upstream PRs

None right now.

### Not in an upstream PR

- **Cmd+. in the terminal**: on macOS, Cmd+. sends Esc followed by a period, the shell's insert-last-argument, so it works while Option types characters. It mirrors Ghostty's `keybind = cmd+period=esc:.`.
- **"Continue with \<model\>" after a usage limit**: picking another model in the composer while a thread is stopped on a usage limit labels the resume button "Continue with \<model\>". Upstream merged resuming on the picked model in [#17867](https://github.com/pingdotgg/t3code/pull/17867) and closed [#16889](https://github.com/pingdotgg/t3code/pull/16889), which also had this label.
- **Same-model handoffs read as a summary**: when a fork can't continue the provider's own session, such as a side chat opened while the parent is mid-turn, the new thread gets a summary on the same model. Its row in the thread reads "Context summarized", with "Forked while a turn was running" when that was the cause, instead of a model switch such as "Opus → Opus". Web, desktop and mobile.
- **Quit shortcut off**: Settings > General > Quit shortcut has an Off mode, so Ctrl+Q (Cmd+Q on macOS) reaches the terminal instead of quitting. The menu's Quit item still works.
- **Quote user messages**: select text in a user message and choose Cite, as with assistant responses.
- **Cmd+F searches the open file**: with focus in a file in the right panel, or in the dialog a chat file link opens, Cmd+F (Ctrl+F) searches that file instead of the thread: the editor opens its own search, a file the panel cannot edit (outside the workspace, truncated, or without write access) opens the same find panel, and a PDF focuses its Find in PDF box.
- **Line numbers in code blocks**: chat code blocks can number their lines. Settings > Appearance > Code line numbers sets the default, and each block's header toggles it, like word wrap. Copied code has no numbers.
- **`@` completes paths outside the project**: an `@` path starting with `~/`, `/`, `./`, `../` or a drive letter lists one folder at a time on the server, instead of searching the project. Proposed in [discussion #17399](https://github.com/pingdotgg/t3code/discussions/17399).
- **`..` hides while filtering when adding a project**: in the add-project folder browser, `..` only shows before you type a filter, so it never sits above the matching folders. Tab completion itself came upstream in [#28243](https://github.com/pingdotgg/t3code/pull/28243).
- **Compaction shows tokens and time**: while compacting, the thread reads "Compacting 436K tokens for 12s", and the finished line adds how long it took, as in "Context compacted 436K → 19.3K tokens in 16s". Claude's auto-compaction shows no token count until it finishes. The running count and timer are web only.
- **Context growth per turn**: each finished turn shows how much it grew the context window, after "Worked for" or beside the response's copy button, as in "+43.7K context", or "context reset to 48K" when it shrank. A turn shows nothing when the turn before it reported no usage, or when the provider doesn't report usage at all, as with Cursor, Grok and Antigravity.
- **Project picker says what it searches**: the project picker from Cmd+Shift+O (Ctrl+Shift+O) reads "Search projects...", says "No matching projects." when nothing matches, and Cmd+K (Ctrl+K) there searches everything for what you typed.
- **Typing returns the terminal to the prompt**: typing or pasting in the integrated terminal while scrolled up in its history scrolls back down to the prompt, as Ghostty does. Upstream closed the same fix, [#8762](https://github.com/pingdotgg/t3code/pull/8762), in triage for lacking a recording of the behavior.
- **Retired text generation model falls back**: when the provider stops offering the text generation model, thread titles, commit messages and other generated text use the same fallback Settings shows, instead of failing every time, as when OpenCode rotates its free models. The picker under Settings > Threads > Text generation marks the saved model Unavailable and names the fallback, and each provider check that finds it shows a toast.
- **Test notification**: Settings > General > Thread notifications has a Test button. Five seconds after you press it, it sends a system notification whatever the window focus, and then reports the permission and whether the window counted as focused.
- **Compaction offered, not chosen**: Settings > Providers > Advanced > Compact idle threads has an "Offered when you return" mode. The Compact chip still shows when you return to an idle thread, but starts on Keep, so you click it only when you want to compact.
- **Settings opens in its search**: opening Settings puts the cursor in its search box, so you can start typing right away. Touch screens and narrow windows still open without focus, so no keyboard pops up.
- **Context row under the composer is a rounded pill**: the workspace and branch row sits slightly inset from the composer with rounded corners, so the glass upstream gave it in [#34846](https://github.com/pingdotgg/t3code/pull/34846) reads as its own surface instead of a sharp rectangle under the card when the chat scrolls behind it.
- **Reset times name the weekday**: usage limit resets within the coming week read "Thursday at 7:00" instead of a bare date, and later ones put the short weekday before the date.
- **New threads are filed into a thread group**: with Thread groups on (Settings > Labs), the title model files a new thread into the existing group that clearly fits its first message, in the same call that titles it. Only groups that the thread title instructions name are offered, so explain your groups there, as in `- tooling: scripts, hooks and CI`. The call also names the project's checkout path (home shortened to `~`), so the instructions can file by location such as `~/personal`. A thread that already has a group, such as one an agent launched, keeps it. The thread-titles eval checks it with `--provider claude --initial --groups`. Thread groups are an upstream experiment ([#51000](https://github.com/pingdotgg/t3code/pull/51000)), so this follows whatever upstream does with them.
- **Update prompt names running threads**: installing a desktop update lists the local threads the restart would interrupt, with their project and how long they have been working, lists threads waiting on your answer separately, and says whether Continue threads after restarts will resume them. With threads at work, its red Restart button needs a second click, like Merge now in the PR panel. With nothing running, the prompt drops the warning and Enter restarts.
- **PR hover names its repository**: hovering a pull request in the thread details panel shows the repository it belongs to, so a multi-repo project's PRs can be told apart. The card splits the diff stat into code, tests and other kinds only when more than one kind changed, instead of repeating the total under Code.
- **Expanded agent messages clip like yours**: a long message from another agent or an automation, once expanded, clips with a fade and a Show full message button at its end, like your own long messages, instead of scrolling inside a fixed-height box.

## Fork only

- **Name**: local desktop builds are called "T3 Code (Majestic)", so the bundle installs next to the official app instead of replacing it.
- **Windows builds from Actions**: every push to `fork` builds an unsigned Windows x64 installer on GitHub's own runners and replaces it on the fork's [fork-windows release](https://github.com/fmajestic/t3code/releases/tag/fork-windows). The installed app finds newer builds by itself, so Check for updates works like any other build; the installer is the fallback. `.github/workflows/fork-windows-build.yml` has the details.
- **Header artwork**: choose the Beta build's header artwork under Settings > Appearance. The Dock icon follows your choice. Windows has no such setting, so its desktop, Start menu, and taskbar icons bake in the same Ridge badge, and so do the favicon and home-screen icons of the web client a desktop build serves. The Ridge icons come from the Icon Composer project `assets/majestic/app-icon.icon`, which `vp run icons:export` exports with the upstream ones; export the macOS PNG to `assets/majestic/ridge-macos-1024.png` by hand, as `assets/README.md` describes. The live Dock icon is drawn in the app, so it imitates the glass edge instead.
- **Local updates**: a local macOS build updates from the checkout it was built from. Its Check for updates button stays in the sidebar when there is nothing to update, where upstream hides it since [#55313](https://github.com/pingdotgg/t3code/pull/55313), because a local build never checks by itself. Check for updates installs a newer app bundle from its release folder, or offers to build the checkout when it has moved to another commit; the build log is `release/fork-build.log`. `vp run fork:dist:desktop:app` builds from the terminal: only the `.app`, no DMG or zip, stamped with a version the update check can tell apart, replacing the bundles of earlier builds.
- **Signed local builds**: `vp run fork:dist:desktop:app` signs the app with a self-signed "T3 Fork Local" certificate, because macOS shows notifications only from apps signed by a trusted certificate. Run `scripts/fork-signing-identity.sh` once per Mac to create and trust it; it asks for your password. Without it, builds still work but cannot show notifications.
- **Regional date formats**: on macOS, dates and times use the order, separators and clock of the system region, while month and weekday names stay in the UI language.
- **`check:changed` compares against `fork`**: `vp run check:changed` also tries the local `fork` branch as a base, so a branch off `fork` checks only its own changes instead of every fork commit since `upstream/main`.
- **Triage reads the fork's source**: Triage an issue reads the checkout at `~/personal/t3code`, `~/projects/t3code` or `~/code/t3code` when it contains the commit the build came from, so nothing is downloaded. Without one, it clones that commit from the fork, or the tip of `fork` when the build does not record its commit, and skips vendored sources (`.repos/`, mobile `Vendor/`) and binary assets, about 25 MB instead of several hundred. The triage context tells `t3 triage` agents the same. `src/triage/forkSource.ts` holds the paths, remote and sparse patterns.
- **Dev runner names its state directory**: the `[dev-runner]` line adds `stateDir=`, where the server keeps its database. In the main checkout `baseDir=~/.t3` reads like the live install, but dev state goes to `~/.t3/dev`; AGENTS.md says the same.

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
