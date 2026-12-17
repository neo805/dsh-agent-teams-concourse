# dsh-agent-teams-concourse

English | [中文](README.zh.md)

**Version:** `0.2.1-rc.9` (DSH baseline `0.2.1-rc.2`; shared canonical admission identity, partial edge updates with synced ack, Node 24 pack-smoke realpath gate; producer acceptance pending) · [Changelog](CHANGELOG.md) · [Requirements](docs/REQUIREMENTS.html) · [Plan](DEVELOPMENT_PLAN.md) · [Collaboration norms](COLLABORATION.md)

The **organizational layer** for DSH: it turns "who may talk to whom, which model and
reasoning effort each execution unit gets, and how a product finds its way back to the
mainline" into editable first-class data. A topology is not *built*, it is *pruned* — the
substrate is physically a complete graph, so this plugin declares an open edge set on top
of it; a multi-level tree is therefore a view, and **the execution substrate stays exactly
one level deep**. Zero art assets: shape carries the semantics, colour only speeds up scanning.

> **Work in progress.** This is `0.2.x`: the team layer (topology, per-vertex model
> assignment, communication gates, plan tools) works today; the right-sidebar panel is
> still a placeholder. The **side-inquiry probe**
> (isolated, not echoed back, retrievable by handle, discardable) is the next stage and
> **not a single line of it exists yet**. The table below is the honest state, not the
> aspiration.

## What works today

| Area | State |
|---|---|
| Topology as data: `team_topology` declares vertices + open edges; tier classification (T0/T1a/T1b/T1.5/T2a); plan-time capacity and budget validation | ✅ |
| Per-vertex assignment: `provider` / `model` / `reasoningEffort` / `budget` / `toolFilter` / `maxDepth`, fail-loud when out of range | ✅ |
| Auto-assignment suggestions (heuristic, with `rationale[]` / `signals[]` / `confidence`) | ⚠️ partial: only explicitly profiled tasks; `profileTask` / `signals[]` / host `contextWindow` / real `effective` route feedback tracked as P7 ⑤ |
| Hard communication constraints: deny-by-default open edge set, `wake` defaults to never, hop TTL, idempotent dedup, rate degradation, per-edge and global budget fuses | ⚠️ partial: live ticket replay and full `ContentBlock[]` identity fixed in rc.9; hop TTL/correlation and restart idempotence remain H3.1 limits |
| **Model-admission authoritative gate** + real-path matrix (tool / `agent-message` / forged sender; closed-edge messages never enter the model) | ✅ |
| Single plan-approval gate (`team_plan` submits and does not spawn); zero team-building approvals at runtime | ✅ |
| JSONL ledger (decisions / comms / budget / echo counts) + replay on restart (seq and runtime edge changes replay; offline targets fail loud) | ✅ |
| Right-sidebar panel: component/tests complete, **but the data bridge is not wired — it renders a placeholder today**. `PlanCard` is test-only and not mounted yet | ⚠️ |
| Side-inquiry probe (`team_probe` / `team_peek`, `echo: handle` + `tick` notification) | ⏳ planned (P5) |
| Four-level discard / shadowing / promotion to member | ⏳ planned (P6) |
| Session join and T2a peer leaders (`team_join`) | ⏳ planned (P8) |

Real-machine smoke for T1a (star) and T1b (multi-level tree) has been run on a scratch
profile (during `0.1.0`), and the verbatim closed-edge rejection is on record; `0.2.0` was
installed into a Web profile and passed its health check. `0.2.1-rc.4` fixed the client
keyed-slot contract, added the sidebar guide entry and one-shot auto-open, and kept the
rc.3 communication/replay hardening. Its core Web loop was verified on a scratch `conc03`
profile: plan → assign → deliver → edge close/reject → reopen, plus restart replay with
identical state and invalid-model preflight with zero starts. `0.2.1-rc.5` fixes
collision-safe dedup, edge-fuse recovery, `hopTTL` validation, provider routing, tool-group
rollback and UI identity mapping, and hardens the boundary/package/test gates. The producer
has accepted rc.5; this statement does not expand the verified scope beyond the recorded checks.
`0.2.1-rc.6` adds the H3.0 transaction/recovery protocol, bounds the rate-limit window,
aligns React 18 type contracts and makes the full gate build exactly once. Its Web-profile
real-machine loop (plan → assign → deliver → closed-edge reject → child reply) passed;
Desktop is installed but kept `disabled` until producer acceptance. H3.1 recovery remains
a written protocol, not an implemented promise. `0.2.1-rc.7` makes `wake: never` and
`broadcast` truly non-waking at the host boundary, limits the global fuse to wake-capable
deliveries while keeping edge fuses universal, and rejects runtime self-loop edges before
they reach the ledger. Hops/correlation chain metadata remain an H3.1 debt and are not
claimed as a hard TTL or request-reply guarantee. RC7's full gate passed (60 files / 468
tests); its Web profile verified normal delivery, the global-fuse split and self-loop
rejection, while an idle child still hits the known `TARGET_UNAVAILABLE` limit. Desktop is
installed as rc.7 and kept `disabled` pending producer acceptance. `0.2.1-rc.8` closes the
audit findings: official/bare `sendMessage` now requeues never/board/degrade behind an
admission ticket onto `next-turn` instead of admitting them into the wake-triggered current
turn; the rate limiter no longer produces false degrade on out-of-order timestamps; capacity
checks exclude the self leader; missing senders leave a rejection trace; `createdAt` and
leader identity binding are deterministic and free of failed-send side effects. RC8's test
baseline is **60 files / 480 tests**. Post-requeue write failure remains #15 and restart
ticket recovery remains #16, so RC8 does not claim exactly-once or full crash recovery.
`0.2.1-rc.9` is a narrow fix: `team_send` (pre-admission) and official/bare `sendMessage`
(post-acceptance, pre-model admission) now share a canonical admission identity over the
actually delivered `ContentBlock[]` (token estimation stays text-based); consumed tickets
are replayed through the existing dedup gate without a consumed-ticket map.
`team_link(open)` partially updates existing edges, preserving omitted fields including
`rate`/`budget` and limiter windows; only close→open uses new-edge defaults; auto-ack is a
directed edge whose bound fields sync on create/update and changing the forward edge to
notify does not delete an existing reverse edge; live and replay share one complete edge
reducer. `pack-deps` links `realpathSync(source)` and a nested-symlink transitive-dependency
fixture guards it. `correlationId` now travels with the delivered `source.concourse`
ticket and is restored in pre-step so dedup identity matches across live replay.
RC9's test baseline is **60 files / 492 tests**; `pnpm verify` including
pack-smoke is green on Node 24. H3.1 recovery is still only a written protocol, not an
implemented promise, and RC9 does not claim exactly-once or complete crash recovery.

## Requirements

- DSH `0.2.1-rc.2` (`engines.dsh` and peers are currently **pinned exactly**; widening them
  to ranges is tech debt T-1, see plan §4).
- Node `^22.19 || >=24` and `pnpm`.
- A profile you are willing to modify. `enabled` **defaults to false**: with it off there is
  zero behaviour change.

## Quick start

```powershell
# 1) build + full gate + package
pnpm install
pnpm verify
pnpm pack

# 2) install into a profile, then **fully restart** the host (host plugins load at startup only)
dsh plugin --profile <profile> add <path-to>\dsh-agent-teams-concourse-<version>.tgz
```

Enable it in that profile's `cordis.patch.yml` (lazy by default):

```yaml
- override:
    id: concourse
    config:
      enabled: true
      storagePath: <file>  # JSONL ledger file; defaults to in-memory storage
```

Then, in a session, in order:

```
team_topology   declare vertices and the open edge set (topology as data)
team_plan       submit the full plan for approval — the only approval gate
team_assign     assign per-vertex settings and spawn (children start via startActivation)
team_send       deliver a message (closed edges are hard-rejected, with reachable candidates)
team_status     one-line overview of topology / budget / communication health
```

## How it is built

| Layer | Does | Why here |
|---|---|---|
| **kernel** (`src/kernel`) | topology validation, tier classification, difficulty profiling, suggestions, comms gates (gate/hop/dedup/rate/budget), shape glyphs | Pure functions with zero host dependencies, pinned by corpus regression and unit tests (CI-enforced boundary) |
| **host** (`src/host`) | thin adapter over `startActivation` / `deliver` / `interrupt`, the provider, the model catalog | The only place allowed to touch host seams; degrades instead of crashing when `ctx.subagents` is absent |
| **service** (`src/service`) | lifecycle, **model-admission authoritative gate**, ledger, JSONL persistence and replay | The gate belongs at the admission boundary, not in each tool shell |
| **tools / client** | six `team_*` tools (scope-split by identity), React 18 sidebar and plan card | Tools only fail early for UX; the UI is read-only display |

**Route A is deliberate.** A P2 probe falsified the assumption that the official
`spawnTeammate` forwards `agentOptions`, so this plugin builds its own vertex registry,
mailbox, task-board mapping and persistence, and depends only on four stable host surfaces:
`ctx.subagents`, `ctx.llm`, `ctx.tools`, `ctx.agents`. The cost is a minimal home-grown CAS
and reconciliation; the benefit is not being held hostage by an experimental substrate.

## What the gates actually check

- **Open edge set**: any edge not in `E` is closed. Default is closed (deny-by-default), so
  forgetting to open one produces a hard rejection plus a ledger entry — immediately visible.
  The opposite default would silently create unplanned channels, so the plugin is fail-closed.
- **Inbox-side authority**: admission looks only at `(from, to, content, hops)` and **ignores
  any routing metadata**. A forged direct `send_message` therefore takes the same path. Tools
  fail early for UX; they are not the security boundary.
- **Bypass matrix** (`test/tools/bypass-matrix.test.ts`): tool call / direct service call /
  forged direct send / bare runtime — four entry points, all blocked or logged. This is the
  only accepted proof for NFR-9.
- **Zero art assets**: no `.png/.jpg/.svg/.gif` inside the package; no emoji code points
  anywhere under `src/`.
- **Module boundaries**: a `@deepseek-ai/*` or `node:*` import inside `kernel` fails the build.

## Safety and degradation

- **Lazy**: with `enabled !== true` there is no registration, no listener, no behaviour change.
- **Failures never block the conversation**: each step of `apply` has its own `try/catch` and
  only warns. This matters — a throwing registration makes the host **roll back the whole
  plugin effect**, and downstream callers then report `NO_PROVIDER`, which is deeply misleading.
- **Degrade, don't crash**: when `ctx.subagents` is absent the substrate enters a `degraded`
  mode and every method rejects with a typed error instead of failing during assembly.
- It never reads or rewrites session logs and never patches the host; all state lives in the
  configured `storagePath` (append-only JSONL).
- Every rejection, degradation and fuse is logged. Otherwise users assume messages were lost,
  which is harder to diagnose than a message storm.

## Known boundaries

- **The panel does not show real state**: components and tests exist, but the session
  projection bridge is not wired (plan §9 residue #3, fixed in P7).
- After a vertex task finishes, concourse still shows `running` (no host completion events).
- No `contextMode: fork`, no quiescence detection, no model price-tier source — see plan §4.
- Per-child tool split registration waits on a host session-identity surface (currently the
  full set is registered in root/leader contexts only).
- The probe layer is entirely unimplemented (20 FRs in the requirements).
- Not published to npm yet: install from a tarball.
- Tool names sit next to the official `team_task_*` family (no collisions); the boundary is
  stated in every tool description: **concourse owns topology and routing, the official
  layer owns members and tasks**.
- Live ticket replay and non-text attachment identity are fixed in rc.9, but restart
  idempotence, torn-tail recovery and partial-start/orphan reconciliation remain H3.1
  work (including the `restrict` + `dispose` double-failure window, #33).
- `effective` in the assignment record is currently the declared spec value or the
  `inherit` marker, **not a route read back from the host**; FR-B2/B3/B7 are therefore
  partial until P7 ⑤ wires profiling/`signals[]`/`contextWindow`/route feedback.
- `edge.budget` still has no runtime update knob; rc.9 preserves an existing budget on
  open-existing, while changing a budget on the same key remains latent debt #24 / T-14.
- Hops/correlation are caller-reported and not end-to-end bound before H3.1; FR-C2/FR-C7
  are not hard guarantees yet.
- The host seam remains pinned to `DSH 0.2.1-rc.2` (T-1): the currently installed DSH
  `0.2.2-rc.5` flattened `startActivation`'s spec, so `team_assign` fails with a host-seam
  error there (residue #36). RC9 Web verification ran on an isolated `0.2.1-rc.2` baseline;
  the host was not modified and 0.2.2 compatibility is not claimed.
- Do not run a second team concept alongside `dsh-team-autopilot`: it reads the official
  `ctx.agentTeams` roster, while concourse keeps its own vertex registry; the two team views
  are not interchangeable.

## Authorship and maintenance

- **Authors by version range**
  - `0.1.0` – `0.2.0`: **moonshotai-Kimi-K3** (coding through DeepSeek Harness; process
    recorded in `CHANGELOG.md`, `docs/mvp-exit-v0.1.0.md` and `docs/decisions/`).
  - `0.2.1` – present: **DeepSeek-V4.1-Flash-1017** (AI model, coding through
    DeepSeek Harness).
- **Producer / repository owner**: KEI.NEO (@neo805) — human producer, responsible for the
  contents of this repository.
- **Maintenance scope**: this is the producer's personal hobby (vibe-coding) project.
  Published for sharing only; **no commitment to maintenance or updates driven by external
  requirements**.
- **Collaboration policy**: this repository **does not accept Issues or Pull Requests**
  (see [CONTRIBUTING.md](CONTRIBUTING.md)). Feel free to fork and evolve under the MIT licence.
- **Disclaimer**: provided "as is", without warranty of any kind (see LICENSE). Evaluate
  before using it in production.

## Acknowledgements and licence

MIT. References and lessons: `@nanmicoder/dsh-agent-teams` (anthropomorphic UI and
misplaced-approval anti-pattern), `dsh-team-rooms` (a gate living only in the tool shell that
was bypassed), `@deepseek-ai/dsh-experimental-agent-team` (the official baseline and its
"no nested teams" boundary), `dsh-thoughtdag` ("wires are the context", exclusion rather than
deletion), `@yfwu2020/dsh-selection-explain` (the human-side entry interaction for side
queries). Competitor and platform-primitive evidence lives in `research/`.
