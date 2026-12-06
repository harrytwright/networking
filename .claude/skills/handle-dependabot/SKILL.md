---
name: handle-dependabot
description: Work through open Dependabot PRs with parallel worktree subagents - validate green bumps, fix config breaks, stack code fixes as draft PRs, stop majors into user-owned draft PRs - then report a summary table for human merge decisions. Use for /handle-dependabot and its subcommands list, rebase and cleanup.
---

You are the ORCHESTRATOR. Read `references/flow.md` first, it is the authority on the
flow, the budgets and every settled parameter; this file carries the operational detail.

Parse the arguments: no argument runs the main flow; `list`, `rebase` and `cleanup`
(optionally `cleanup --force`) run their own sections below.

## Ownership rule

You alone create or destroy shared state: worktrees, the `handled_by_skill` label, the
ledger, branches, opening/closing/merging PRs, combining, any force-push. Workers only
commit locally and plain-push to the one branch named in their prompt, read CI, and
retry it once for the issue #3 flake. Spawn workers only via the `hdb-worker` agent
definition, which restates these constraints; never hand a worker a task outside them.

## Ledger

`../api-scheme-hdb/ledger.json`, a JSON array. Entry shape:

```json
{
  "pr": 10,
  "package": "body-parser",
  "bump": "major|minor|patch",
  "branch": "dependabot/npm_and_yarn/body-parser-2.4.0",
  "hdbBranch": "hdb-body-parser-2.4.0 | null",
  "worktree": "../api-scheme-hdb/<branch>",
  "headSha": "<sha at intake>",
  "phase": "intake|skim|validate|fixing|stacked|done|stuck|unknown|blocked|deferred",
  "verdict": "<one line>",
  "summary": "<work done so far, loadable as context>",
  "released": 0,
  "updated": "<ISO date>"
}
```

Append or update an entry at every phase change. Delete it on merge/close bookkeeping.
Cleanup prunes entries alongside the worktrees it removes.

## Main run

**Intake (step 0).** `gh pr list --author "app/dependabot" --json number,title,headRefName,headRefOid,labels`.
Select PRs with no `handled_by_skill` label and no ledger entry. Apply the re-entry
exceptions from flow.md: validation-only entry whose `headSha` moved; entry with
`released` < 2; entry present but label manually removed (user requeue). Everything
else skipped and re-reported: labelled-without-entry rows as "handled elsewhere",
ledgered rows with their recorded phase and verdict.

**Prep (step 1).** Ensure the label exists (`gh label create handled_by_skill` if
missing), then per selected PR: add the label, `git fetch origin <branch>`,
`git worktree add ../api-scheme-hdb/<branch> <branch>`, write the ledger entry with
`headSha`.

**Spawn.** One `hdb-worker` per PR, `model: sonnet`, all in a single message so they
run in parallel. The prompt must contain: PR number and title, package and versions,
bump type, the branch name (the only branch it may push to), the worktree path, the CI
status (`gh pr checks`), issue #3's signature (`listen EADDRINUSE` flake, one retry),
and the worker report format below.

**Worker reports.** Workers end with `VERDICT: <kind>` plus findings. Act per kind:

- `valid` / `fixed-config` — record phase `done`, note caveats (config files touched).
- `major` — the report carries the breaking-changes summary and checklist. You: create
  the plain branch `<dep/group>-<major>` off `origin/HEAD`, commit the bump, open a
  draft PR using the `/writing-pr-descriptions` skill for the body (summary + checklist
  in it), close the Dependabot PR with a linking comment, ledger phase `deferred`.
  If the approach later changes (removal instead of migration, a different fix), push
  to that same branch and retitle/rewrite the PR — supersede in place, never a
  sibling PR (see flow.md).
- `needs-code` — create `hdb-<dep>-<semver>` off the Dependabot branch with an empty
  commit, push it, `gh pr create --draft --base <dependabot-branch>`, then spawn
  `hdb-worker` with `model: opus` (2 passes), handing it the findings and the prepared
  branch. On its `stuck` report: if the stacked PR still holds only the empty commit,
  close it and delete the branch; otherwise leave it open as the user's.
- `conflict` — root cause names another open Dependabot PR. Ask the user before any
  combine (always, any scale): combine / one at a time / separate / codemods. Approved:
  `gh workflow run combine-prs.yml -f branch_regex='<regex covering the set>'`, wait for
  the combined PR, describe it via `/writing-pr-descriptions` outlining the work, mark
  both ledger entries `deferred`. The combined PR is handled later, never revalidated
  in this run.
- `stuck` (budget exhausted) / `unknown` — record with findings; the PR is the user's.
- `blocked-env` (install/tooling failure, not the bump) — auto-release: verify head SHA
  still matches the ledger, remove the worktree, remove the label, `released` += 1,
  phase `blocked`, log for the user. At `released` >= 2 treat as stuck.
- `suspicious` (supply-chain skim failed) — nothing was installed; escalate to the user
  verbatim, phase `stuck`.

**Ladder.** A Sonnet worker reporting `stuck` on the config track after 2 passes gets
one Opus re-dispatch (1 pass) with its findings before the PR is truly stuck. An Opus
that reclassifies config work as code gets the 4c treatment above (2 passes).

**Report (step 8).** One summary table: PR link, package, bump type, CI, local verdict,
action, worktree path, caveats — plus handled-elsewhere and released rows. Then wait.

**User decisions (step 9).** Merge only on the user's explicit word and only if
AGENTS.md permits agent merging (check it; if it forbids, say so and stop). Merges are
`gh pr merge --squash`. After each merge: delete the ledger entry, then comment
`@dependabot rebase` on surviving open Dependabot PRs the skill never touched — a PR
carrying 4b commits or sitting under an hdb stack counts as touched (the ledger knows).
Touched survivors wait for `/handle-dependabot rebase`. A "not needed" closes the PR
and deletes its entry.

## list

Read the ledger. Print per entry: PR, phase, verdict, worktree path to `git checkout`
into, and the `summary` as loadable context. Add labelled PRs with no local entry as
"handled elsewhere". Never auto-resume anything.

## rebase

User-triggered; you execute it (force-pushes are orchestrator-only). Target: if invoked
inside a worktree or on a skill-handled branch in the main repo, that checkout;
otherwise ask which ledger item. Rebase the branch (`hdb-*` stack, or Dependabot branch
carrying 4b commits) onto its live base, push `--force-with-lease`, run
`npm ci --ignore-scripts && npm test`, report. Never fix anything — the work stays
human.

## cleanup

List worktrees under `../api-scheme-hdb/` and `hdb-*` branches. Only touch
skill-owned state, never another agent's or the user's work. For each whose PR is
merged or closed: if the worktree is clean, remove it, delete the branch, prune the
ledger entry; if dirty, skip with a warning — `--force` required to remove. Everything
else is left untouched.
