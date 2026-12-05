# growth-compass 🧭

**English** · [Türkçe](README.tr.md)

**Your marketing site says one thing, your code does another, and you're not sure the feature you're building today is the one that matters.** growth-compass reads your codebase, finds what your product *really* does, collides it with your business model and your storefront's claims, and shows — with `file:line` evidence — where the weakest link in your growth chain is.

It's a set of **agent skills** (Claude Code, Cursor, Codex, any agent that reads `SKILL.md`) plus a **zero-dependency Node.js scanner**. Your existing AI subscription does the thinking; no extra API key.

> Status: **v0.1 — early.** First dogfooding run in progress. Expect breaking changes.

## What it does

| Step | Output | Question it answers |
|---|---|---|
| 0. Scan (0 tokens) | `code-map.json`, `code-map.summary.md` | Stack, phase (idea / panel-only / panel+storefront), routes, schema, flags, i18n, storefront claims, tracking events |
| 1. Diagnose | `state.json` | Which business model and storefront goal? (self-serve, sales-led, enterprise, agency, marketplace, devtool, mobile…) |
| 2. Truth audit | `01-truth-audit.md` | Does the site claim what the code can't do? **Does the code do things the site never mentions?** What's hardcoded that should come from the DB? Are plan limits enforced? |
| 3. Audience & pains | `02-audience-pains.md` | Who is it for, role by role; the 4-5 pains per audience *with evidence*; do the first 5 minutes keep the promise? |
| 4. **Strategy compass** | `strategy-map.md` | Funnel × layer map; where recent commits went; the 3 weakest links; opportunity cost of what you're building now |
| 5-7. Site map, growth lab, acquisition & drift | `03…05-*.md` | Pages first, home page last; do you need a comparison / calculator / A/B test (decision rules, not defaults); tracking, SEO, ad message match; non-blocking drift check |

Every finding carries evidence, every estimate is **ICE-scored, never an invented percentage**, and every irreversible choice is a **decision gate** you answer.

## Quick start

```bash
npx growth-compass scan                       # in your project root
npx growth-compass install-skills --target claude   # or cursor | agents
# then in your agent:  "run growth-compass on this project"
npx growth-compass check                      # later: what changed since last scan (non-blocking; --strict to fail)
npx growth-compass check --changed            # only changed sentences and gates, no rescan (<1 s)
npx growth-compass brief                      # session-start compass summary (≤300 tokens)
npx growth-compass install-hooks --yes        # Claude Code hooks: SessionStart → brief, Stop → check --changed
npx growth-compass hooks                      # non-blocking pre-push drift note
npx growth-compass rule                       # "living compass" rule for CLAUDE.md / AGENTS.md
npx growth-compass overrides                  # validate truth-overrides.yaml
npx growth-compass telemetry check            # validate live-telemetry.json (source, window, no personal data)
npx growth-compass ledger add --task T-3 --hypothesis "..." --metric signed_up --window 14d   # then: ledger observe | list
```

Even without an agent, `scan` prints the **top 3 signals** (e.g. no conversion events, plan limits not enforced in code, effort going away from the storefront). They are places to look, not verdicts; each carries evidence.

### What the scanner sees (0.2.1)

- **Gates:** everything that exists in code but is not switched on — `fake` drivers, literal flags, `soon/roadmap` statuses, "verified capability" lists, production launch guards. Each gate gets the **kind of evidence it waits for** (legal, accounting, payment provider, infrastructure, owner decision), so the compass can show when the bottleneck is a person, not code.
- **Registry mode:** if the project already has a claim registry, it does not re-extract claims; it finds approved claims that **never appear on the site** (selling the product smaller than it is), ledger-verified capabilities missing from the registry, and site copy resembling forbidden rows.
- **Effort map:** the last 14 days of commits mapped to layer × funnel cells, hygiene commits separated, daily velocity and an "agent swarm" signature. Correct the mapping with `.growth-context/cell-rules.yaml`.

### Measurement first (0.3)

- **Tracking plan candidates:** at most 8 funnel events (`signed_up`, `first_value_reached`, `subscription_started`, `payment_failed`…) with the exact file where each should fire, matched against events that already exist under other names. Revenue events are marked "not applicable" when there is no payment provider. Pixels on the storefront without a consent component are flagged.
- **`skills/06-measurement-plan`** turns that into a plan: trigger, properties (no personal data), the decision each event feeds, a stack-neutral snippet and an acceptance test.
- **Connectors** (`connectors/*.md`): read-only recipes for Search Console, product analytics, payments and ads, with a 30 s single-try rule. The agent writes aggregate numbers to `live-telemetry.json`; `telemetry check` rejects personal-data keys.
- **`ledger`:** ties a shipped change to an observation card; results are observations, never causal claims.

### Panel growth surfaces (0.4)

- **`panel_surfaces`:** does the signed-in panel keep the storefront's promise? Empty screens with no next step, plan limits that reject without an upgrade path, a paywall right after signup with no free path (`yes / no / unknown`), storefront terms the panel never uses, missing help/support/status/2FA entries.
- **Any stack:** template adapters for JSX (React, Inertia, Next, React Native), Vue/Nuxt, Svelte/SvelteKit, Blade, Django, Rails ERB and Flutter; route and redirect adapters for Laravel, Next.js, Express, Django, Rails, SvelteKit and Nuxt.
- **No silent zeros:** whatever the scanner cannot check (unsupported template language, a framework without a route adapter, an untraceable signup redirect, unread i18n formats) is listed in `coverage.skipped` and raises `panel-coverage-gap`; the agent completes it by hand.
- **`skills/07-panel-growth-surfaces`** verifies the candidates, rules `SÜRDÜRÜYOR / ZAYIF / KOPUK / KAPILI`, ties every finding to a tracking event and hands visual work to a design skill with `templates/team/design-brief.md`.

### Product modes (0.4.1)

- **`product_modes`:** the scanner detects, from code and with evidence, whether the product is an API, a mobile app, a two-sided marketplace and/or multilingual (`modes[]` with `confidence`, `unchecked[]` when detection is partial). Modes are not exclusive.
- **`mode_checks`:** per mode, each check is `var | yok | kontrol edilmedi`; what can live outside the repo (docs, store links, framework-generated hreflang) is never reported as missing. The summary gains a `## Ürün türleri` section.
- **New signals:** `api-no-quickstart`, `api-key-path-missing`, `mobile-no-deep-link`, `mobile-no-store-link`, `marketplace-one-sided-onboarding`, `i18n-no-hreflang`; severity 2 only at high mode confidence.
- **Handoffs:** a new `aso` handoff (15 in total) for store and deep-link gaps. Per-mode events are added to the tracking plan (still at most 8).
- **Skills:** `skills/00-compass-orchestrator/references/product-modes.md` defines the first value, gate question and 02 / 06 / 07 steps per mode.

### When hooks are enough, and when they are not

Hooks steer the coding agent: a compass reminder at session start, a registry check on storefront copy at the end of each turn. But the weakest link is often not in code (an accountant, a payment provider, a pending decision). The gate model and the compass's **external dependency** column show that; hooks only remind.

Drift notes on pull requests: [`examples/github/growth-compass.yml`](examples/github/growth-compass.yml).

Options: `--landing ../marketing-site` (separate repo), `--url https://yoursite.com` (reads the live storefront: same host, up to 25 pages from the sitemap), `--out <dir>`.

## Principles

1. **No evidence, no verdict.** Scanner collects evidence candidates; the agent judges; a verdict without `file:line` is invalid.
2. **No invented numbers.** ICE (1-10) + rationale; external benchmarks only with source and date; otherwise `[HYPOTHESIS]`.
3. **Human decides.** Remove / build / reprioritise go through decision gates; conscious exceptions live in `truth-overrides.yaml`.
4. **Your rules win.** CLAUDE.md, AGENTS.md, claim registries and architecture tests outrank this skill; conflicts become findings.
5. **Hand off, don't reinvent.** Copywriting, design, SEO, planning go to specialist skills you already have (`connectors/trusted-skills.json`). No auto-install.
6. **Tool-agnostic.** Plain Markdown + JSON outputs; works with any discipline (TDD, specs, Superpowers, OpenSpec…).
7. **Optional live data.** Read-only MCPs (Search Console, analytics, payments, ads) fill the map's unknown cells; without them it still works.

## Security

The scanned repository is treated as untrusted. The scanner never reads secret values (only key names from `.env.example`) and never writes through symlinks: if the output folder or file is a link, it refuses.

## Layout

```
bin/cli.js                      scan · check [--changed] · brief · install-skills · install-hooks · hooks · rule · overrides
scripts/scan-workspace.mjs      zero-dependency deterministic scanner
scripts/lib/                    safe writes · live site · overrides · gates · registry mode · effort map · quick check · brief
skills/00-compass-orchestrator  main skill: flow, gates, strategy compass (+ references/)
skills/01-truth-and-limit-audit
skills/02-persona-and-onboarding
skills/03-layered-site-architect
skills/04-cro-and-growth-lab
skills/05-acquisition-and-drift
skills/06-measurement-plan
skills/07-panel-growth-surfaces panel growth surfaces: empty states, limit moments, first screen, terms, trust entries
connectors/                     trusted-skills.json (signal → specialist skill) · mcp-telemetry.md · search-console · product-analytics · payments · ads
templates/                      TASKS · truth-overrides · plan formats (Superpowers/OpenSpec/plain) · team outputs · claim → acceptance test
action.yml                      GitHub Action (PR drift note)
.claude-plugin/ · hooks/         Claude Code plugin + marketplace manifest, plugin hooks
tests/                          scanner tests, fixture projects, 50-archetype benchmark protocol
docs/                           design notes
```

Design rationale (Turkish): [`docs/00-konusma-analizi.md`](docs/00-konusma-analizi.md).

---

## License

MIT
