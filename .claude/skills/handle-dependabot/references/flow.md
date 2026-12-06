# /handle-dependabot — reference flow

Fixed parameters settled in design:

- Orchestrator: session model. Workers: Sonnet, one per open Dependabot PR, parallel.
- Ownership rule: the orchestrator owns everything that creates or destroys shared state —
  worktrees, labels, the ledger, branch creation, opening/closing/merging PRs, combining, any
  force-push. Subagents may only commit locally and plain-push to the one branch they were
  handed, plus read CI and retry it for issue #3. Enforced through tool permissions where
  possible: allow plain `git push`; deny force flags, `git branch`, `git worktree` and the
  `gh pr` write commands.
- All model handoffs go through the orchestrator, subagents cannot spawn subagents.
- Budgets: Sonnet 2 passes. Opus 1 pass when escalated on the config track, 2 passes whenever it
  is on the 4c track, including when an escalated Opus reclassifies a "config" failure as 4c
  (the likelier truth after two failed config attempts is that it was never a config problem).
- Worktrees: `../api-scheme-hdb/<branch>`. Skill-owned branches: `hdb-<dep>-<semver>` (stacked
  PRs), created by the orchestrator on an empty commit with the draft PR already open, before
  the worker that will push to them is spawned.
- Every worktree install runs `npm ci --ignore-scripts`, on top of the pre-install registry skim.
  Packages that genuinely need install scripts (esbuild, bcrypt) must be user-allowlisted; the
  skill flags script-shaped failures rather than silently enabling scripts.
- Majors: no triage, every major stops. The subagent writes the breaking-changes summary and
  migration checklist; the orchestrator creates the plain `<dep/group>-<semver>` branch (e.g.
  `body-parser-2`), makes the bump commit, opens the draft PR via `/writing-pr-descriptions` and
  closes the Dependabot PR with a linking comment. A future standalone skill may take over major
  triage; until then majors are always human work. One carve-out: a `@types/<pkg>` major whose
  target major matches the runtime `<pkg>` already installed (the types catching up to a
  migration already done) takes the normal track with a caveat in the summary; types ahead of
  the runtime still stop.
- Supersede in place: when later work replaces a skill-created draft PR (a better approach to
  the same bump, a removal instead of a migration), push the new commits to that PR's existing
  branch, retitle it and rewrite its body — never close it and open a sibling PR linked only by
  comments. One PR, one thread, full history. Close-and-replace is reserved for Dependabot's
  own PRs, whose branches Dependabot owns.
- Combined PRs are created and described, then deferred: handled later by the user or a separate
  agent, never revalidated inside the run.
- Runs are stateless with respect to each other: an nth run only takes open Dependabot PRs with
  no `handled_by_skill` label and no ledger entry. PRs the skill pushed to, reported stuck or
  unknown, or deferred into a combined PR are the user's, skipped and re-reported in the table
  from the ledger, never re-attempted. Exceptions: a validation-only PR (no skill commits) whose
  head moved since its verdict re-enters as fresh ("re-validating after rebase"); a ledger entry
  marked released fewer than 2 times re-enters as fresh; a ledger entry whose label was manually
  removed is a user requeue and re-enters as fresh.
- `handled_by_skill` label is applied by the orchestrator to every selected PR up front, at
  intake, doubling as the cross-device guard: a second machine skips labelled PRs and lists them
  as "handled elsewhere". Races in the window before labelling are accepted.
- Blocked environment: an install or tooling failure that is not the bump's fault exits the
  worker immediately, skipping classification and the pass counter. The orchestrator auto-
  releases: verify the PR head SHA still matches the ledger, reset or remove the worktree,
  remove the label, mark the ledger entry released (with a count), log it in the table for the
  user. At 2 releases the PR becomes the user's like any other stuck one.
- Ledger (`../api-scheme-hdb/ledger.json`): dated entries appended at each phase change, deleted
  on success (the merge/close bookkeeping drops them) and pruned by cleanup alongside worktrees.
  A crashed run's mid-done PRs are recovered by the human via `/handle-dependabot list`, never
  auto-resumed. The skill only ever operates on `dependabot/*` and its own `hdb-*` branches.
- A 4c track that stops at 5b leaves its draft stacked PR open, listed in the table as the
  user's with what was tried — unless it still holds only the empty commit, in which case the
  orchestrator closes the PR and deletes the branch (the findings live in the table; an empty
  PR is noise).
- Merges: only on the user's word, only if AGENTS.md permits agent merging, always squash.
  `@dependabot rebase` only on surviving PRs the skill never touched; a Dependabot PR sitting
  under an hdb-* stack counts as touched (the ledger knows which). Touched survivors are brought
  current via `/handle-dependabot rebase` (see below), the fix itself stays human.
- Combining: always ask the user first, any scale.

## Main run

```mermaid
flowchart TD
    F0["0. Orchestrator intake: list open Dependabot PRs,<br/>drop any with handled_by_skill label or ledger entry<br/>(re-reported in table; labelled w/o ledger entry =<br/>handled elsewhere). Re-enter as fresh: validation-only<br/>PRs whose head moved, released-under-2 entries,<br/>entries whose label was manually removed (requeue)"]
    F1["1. Orchestrator: label every selected PR,<br/>create worktrees under ../api-scheme-hdb/(branch),<br/>write ledger entries, then spawn workers"]
    F0 --> F1
    F1 --> SC

    subgraph SUB["Subagent, one per Dependabot PR<br/>(Sonnet; Opus arrives via orchestrator for 4c)"]
        SC{"1b. Supply chain skim<br/>npm view scripts / npm diff<br/>registry only, nothing installed yet"}
        SCX["1c. Report to orchestrator: suspicious bump,<br/>new install scripts or diff mismatch,<br/>never install, escalate to user"]
        MJ{"1d. Major bump?"}
        MJA["1e. Write breaking-changes summary<br/>and migration checklist,<br/>report to orchestrator, exit"]
        S2{"2. PR CI status?"}
        S3A["3a. Manually validate with tests<br/>(npm ci --ignore-scripts)"]
        BE["3c. Blocked: environment<br/>(install/tooling failure, not the bump).<br/>Exit at once, no classification,<br/>pass counter untouched"]
        T{"Tests pass?"}
        V["Report to orchestrator: valid as is"]
        R{"3b. Same error as issue 3 (EADDRINUSE)<br/>and first CI attempt?"}
        RETRY["Retry CI"]
        S3B["Investigate root cause"]
        S4{"4. What does the fix involve?"}
        S4A["4a. Report conflict to orchestrator<br/>with root cause findings, then exit"]
        S4B["4b. Manually adjust config in the<br/>Dependabot branch<br/>(jest.config.js, tsconfig.js),<br/>flag as caveat in summary"]
        S4CH["4c. Report to orchestrator: code change<br/>needed, findings attached<br/>(Sonnet exits; Opus waits for branch prep)"]
        S4C["4c'. Opus (2 passes on this track):<br/>implement on the prepared hdb branch,<br/>plain-push only"]
        S4D["4d. Report to orchestrator: work unknown,<br/>include root cause findings"]
        S5["5. Increase pass counter"]
        W{"Work passes tests?"}
        L{"Passes used up?<br/>(Sonnet 2; Opus 1 config track,<br/>2 on the 4c track)"}
        S5B["5b. Stop. Inform orchestrator<br/>work is not done"]
        S5C["5c. Push: stacked PR if 4c,<br/>original PR if 4b"]
        S6["6. CI runs again"]
        S7{"7. CI status?"}
        R7{"Already retried once?"}
        RETRY7["7b. Retry CI (issue 3 false negative)"]
        S7A["7a. Close out, inform orchestrator<br/>of work done"]

        SC -- Clean --> MJ
        SC -- Suspicious --> SCX
        MJ -- Yes --> MJA
        MJ -- No --> S2
        S2 -- Green --> S3A
        S2 -- Red --> R
        S3A -- "Env failure" --> BE
        S3A --> T
        T -- Yes --> V
        T -- No --> S4
        R -- Yes --> RETRY
        RETRY --> S2
        R -- "No / second attempt" --> S3B
        S3B --> S4
        S4 -- "Conflicts with a dependency<br/>that is also an open PR" --> S4A
        S4 -- "Small config change" --> S4B
        S4 -- "lib/ or tests,<br/>branch not yet prepared" --> S4CH
        S4 -- "lib/ or tests,<br/>branch already prepared" --> S4C
        S4 -- "None of the above,<br/>no files touched" --> S4D
        S4B --> S5
        S4C --> S5
        S5 --> W
        W -- Yes --> S5C
        W -- No --> L
        L -- "No, passes remain" --> S3B
        L -- "Budget exhausted" --> S5B
        S5C --> S6
        S6 --> S7
        S7 -- Green --> S7A
        S7 -- Red --> R7
        R7 -- No --> RETRY7
        RETRY7 --> S6
        R7 -- "Yes, still red" --> L2
        L2{"Passes used up?"}
        L2 -- "No" --> S3C["Investigate as NEW info:<br/>CI disagrees with local,<br/>likely OS or Node version specific"]
        S3C --> S4
        L2 -- "Yes" --> S5B
    end

    MJA --> MJO["Orchestrator: create plain branch<br/>(dep/group)-(semver) off origin/HEAD,<br/>bump commit, draft PR via<br/>/writing-pr-descriptions,<br/>close Dependabot PR with linking comment"]
    MJO --> O8

    BE --> REL["Orchestrator auto-release:<br/>verify head SHA matches ledger,<br/>reset/remove worktree, remove label,<br/>mark ledger entry released (count++),<br/>log in table for the user"]
    REL --> O8

    L -- "5a. Second Sonnet pass failed<br/>(ladder, config track)" --> ESC["Orchestrator spins up<br/>Opus subagent<br/>(1 pass, or 2 if it lands on 4c)"]
    ESC --> S4
    S4CH --> OPUSP["Orchestrator: create hdb-(dep)-(semver)<br/>off the Dependabot base on an empty commit,<br/>open the draft stacked PR, then spawn<br/>Opus primary (2 passes) with the findings"]
    OPUSP --> S4C

    S4A --> OCP{"Orchestrator: combine wanted?"}
    OCP -- "Any scale, always" --> ASK["Ask user first:<br/>combine / one at a time /<br/>separate / codemods"]
    ASK -- Approved --> OC["Run combine-prs workflow_dispatch<br/>with generated branch regex"]
    ASK -- Declined --> O8
    OC --> OCD["Describe combined PR via<br/>/writing-pr-descriptions, outlining the work,<br/>deferred to user or separate agent later"]
    OCD --> O8

    V --> O8
    S7A --> O8
    S5B --> S5BX["Orchestrator: if the stacked PR still<br/>holds only the empty commit,<br/>close it and delete the hdb branch;<br/>otherwise leave it open as the user's,<br/>with what was tried"]
    S5BX --> O8
    S4D --> O8
    SCX --> O8
    O8["8. All subagents done: orchestrator informs user,<br/>summary table: PR link, package, bump type,<br/>CI, local verdict, action, worktree path, caveats,<br/>plus handled-elsewhere and released rows.<br/>Ledger updated throughout"]
    O8 --> U8["User validates in GitHub<br/>(optional Greptile review for 4b / 4c work)"]
    U8 --> U9{"9. User decision per PR"}
    U9 -- "Merge (AGENTS.md permitting)" --> M["Squash merge"]
    M --> RB["Delete ledger entry.<br/>Comment @dependabot rebase on surviving PRs<br/>UNTOUCHED by the skill only<br/>(under-stack Dependabot PRs count as touched);<br/>touched survivors wait for<br/>/handle-dependabot rebase"]
    U9 -- "Not needed" --> X["PR closed, ledger entry deleted"]
```

## /handle-dependabot list

Reads the ledger and prints, per in-flight or interrupted PR: phase reached, worktree path to
`git checkout` into, and a summary of work done so far, loadable as context for whoever picks
it up. A crashed run is recovered by the human from this listing, never auto-resumed. Labelled
PRs with no local ledger entry are listed as "handled elsewhere".

## /handle-dependabot rebase

User-triggered, executed by the orchestrator (force-pushes are orchestrator-only). Brings a
stale skill-touched branch (an `hdb-*` stack, or a Dependabot branch carrying 4b commits)
current: rebase onto the live base, push with `--force-with-lease`, rerun the tests
(`npm ci --ignore-scripts`), report the result. It never fixes anything, the work stays human.
Context-aware: run inside a worktree, or in the main repo checked out on a skill-handled
branch, it acts on that checkout; run bare, it asks which ledger item to bring up to speed.

## /handle-dependabot cleanup

```mermaid
flowchart TD
    C1["List worktrees under ../api-scheme-hdb/<br/>and branches matching hdb-*"]
    C2{"Owned by the skill?<br/>(hdb marker, never another<br/>agent's or the user's work)"}
    C3{"Associated PR<br/>merged or closed?"}
    C4{"Worktree dirty?<br/>(uncommitted changes)"}
    C5["Remove worktree,<br/>delete hdb branch,<br/>prune ledger entry"]
    C6["Skip with warning,<br/>--force required to remove"]
    C7["Leave untouched"]

    C1 --> C2
    C2 -- No --> C7
    C2 -- Yes --> C3
    C3 -- No, still open --> C7
    C3 -- Yes --> C4
    C4 -- Clean --> C5
    C4 -- Dirty --> C6
```
