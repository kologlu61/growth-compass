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
npx growth-compass hooks                      # non-blocking pre-push drift note
npx growth-compass rule                       # "living compass" rule for CLAUDE.md / AGENTS.md
npx growth-compass overrides                  # validate truth-overrides.yaml
```

Even without an agent, `scan` prints the **top 3 signals** (e.g. no conversion events, plan limits not enforced in code, effort going away from the storefront). They are places to look, not verdicts; each carries evidence.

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
bin/cli.js                      scan · check · install-skills · hooks · rule · overrides
scripts/scan-workspace.mjs      zero-dependency deterministic scanner
scripts/lib/                    safe writes · live site · overrides · stack → tool suggestions
skills/00-compass-orchestrator  main skill: flow, gates, strategy compass (+ references/)
skills/01-truth-and-limit-audit
skills/02-persona-and-onboarding
skills/03-layered-site-architect
skills/04-cro-and-growth-lab
skills/05-acquisition-and-drift
connectors/                     trusted-skills.json (signal → specialist skill) · mcp-telemetry.md
templates/                      TASKS · truth-overrides · plan formats (Superpowers/OpenSpec/plain) · team outputs · claim → acceptance test
action.yml                      GitHub Action (PR drift note)
.claude-plugin/                 Claude Code plugin + marketplace manifest
tests/                          scanner tests, fixture projects, 50-archetype benchmark protocol
docs/                           design notes
```

Design rationale (Turkish): [`docs/00-konusma-analizi.md`](docs/00-konusma-analizi.md).

---

## License

MIT
