# growth-compass 🧭

**English** · [Türkçe](README.tr.md)

**Your marketing site says one thing, your code does another, and you're not sure the feature you're building today is the one that matters.** growth-compass reads your codebase, finds what your product *really* does, collides it with your business model and your storefront's claims, and shows — with `file:line` evidence — where the weakest link in your growth chain is.

It's a set of **agent skills** (Claude Code, Cursor, Codex, any agent that reads `SKILL.md`) plus a **zero-dependency Node.js scanner**. Your existing AI subscription does the thinking; no extra API key.

> Status: **v0.5.5 — early.** On npm: `npx growth-compass`. Expect breaking changes.

## What it does

```mermaid
flowchart LR
  A[scan: code-map.json] --> B[skills 00 ... 08]
  B --> C[.growth-context outputs]
  C --> D{decision gates}
  D --> E[TASKS and plan]
  E -. maintain .-> F[brief / check / hooks / Action]
  F -. drift .-> A
```

| Step | Output | Question it answers |
|---|---|---|
| 0. Scan (0 tokens) | `code-map.json`, `code-map.summary.md` | Stack, phase (idea / panel-only / panel+storefront), routes, schema, flags, i18n, storefront claims, tracking events |
| 1. Diagnose | `state.json` | Which business model and storefront goal? (self-serve, sales-led, enterprise, agency, marketplace, devtool, mobile…) |
| 2. Truth audit | `01-truth-audit.md` | Does the site claim what the code can't do? **Does the code do things the site never mentions?** What's hardcoded that should come from the DB? Are plan limits enforced? |
| 3. Audience & pains | `02-audience-pains.md` | Who is it for, role by role; the 4-5 pains per audience *with evidence*; do the first 5 minutes keep the promise? |
| 4. **Strategy compass** | `strategy-map.md` | Funnel × layer map; where recent commits went; the 3 weakest links; opportunity cost of what you're building now |
| 5-7. Site map, growth lab, acquisition & drift | `03…05-*.md` | Pages first, home page last; do you need a comparison / calculator / A/B test (decision rules, not defaults); tracking, SEO, ad message match; non-blocking drift check |

Every finding carries evidence, every estimate is **ICE-scored, never an invented percentage**, and every irreversible choice is a **decision gate** you answer.

## Example output

`node scripts/scan-workspace.mjs --root tests/fixtures/laravel-mini --out <out> --quiet --lang en` writes the files; the console summary (shown here from the same fixture, abridged; the scanner's console text is currently Turkish whatever `--lang` says, which only affects the written summary) looks like this:

```text
growth-compass scan 0.5.5  ·  tests/fixtures/laravel-mini  ·  25 dosya
Evre (tahmin): panel+storefront  ·  yaşam döngüsü: pre-launch?
Stack: Laravel, Inertia  ·  DB: -  ·  Ödeme: -  ·  Analitik: -
Yüzeyler: vitrin 2, panel 2, auth 0, admin 0  ·  rotalar web 5 / api 0  ·  tablo 2
i18n: tr (eşlik sorunu: 0 ad alanı)  ·  iddia adayı: 2  ·  vitrinde gömülü metin: 3
Bayrak/kapı: 5  ·  analitik olay: 2  ·  test: 1  ·  iddia kaydı: .agents/product-marketing.md (10)
MCP (yalnız config adları): {}

İlk bakış — en önemli 3 sinyal:
  !!! Toplu huni ölçümü kodda var ama kapalı (analytics.consent_approved: hukuk); açılmadan aktivasyon/gelir ölçülemez. Eksik huni olayları: landing_viewed, first_value_reached, checkout_started, subscription_started, payment_failed, subscription_canceled.
  !!! 1 plan limiti sütunu migration dışında kodda hiç geçmiyor; vitrinde/katalogda vaat ediliyorsa zorlanmıyor olabilir.
  !!! Açılış 2 bekçi ve 1 stub sürücüye bağlı; bekledikleri kanıt türleri: ödeme-sağlayıcı, altyapı. Darboğaz kod dışında olabilir.
→ <out>/code-map.json
```

Signals are places to look, not verdicts.

## Who it's for, and when

**Best fit:** solo founders and small teams who have both product code (panel/app) and a marketing site, especially when AI agents write much of the code and the storefront, launch work and measurement fall behind. Pre-launch or early production.

**Partial fit:** idea stage with no code yet (you get questions, an assumption map and the smallest test, but the scanner's strength is reading code); content-only sites; API-only products.

**Not a fit:** companies with their own growth and data team (they have better data); non-software businesses; anyone looking for a replacement for user interviews or market research. growth-compass doesn't know your market; it knows your code.

**When to run it:**
1. **Before launch:** does the site match the code, what is blocking the launch, is measurement in place?
2. **When deciding what to build next:** is the effort going to the weakest link?
3. **Before rewriting the storefront or pricing page:** which claims are backed, which are missing or risky?
4. **After a big feature wave:** did the new capabilities reach the site and the content?
5. **Continuously:** with hooks installed, a short compass brief at the start of each agent session and a non-blocking drift check on changes.

**What's field-tested and what isn't (v0.5.5):** the code ↔ storefront audit, panel surfaces, plan limits, launch gates, effort map, pSEO candidates and content seeds were run on 12 real repos (Laravel, Next.js, Django, Astro and others; Laravel most). Live-data connectors, the impact ledger, the GitHub Action and long-term hook use are implemented and tested but have little real-world mileage yet. Candidates are candidates: expect to discard some by hand.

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

### Product family (0.4.2)

- **`--related <dir>[:role]`** (repeatable, at most 3; roles `feeder`, `companion`, `admin`, `sdk`): each related repo is scanned in full and compared with the main one. Without a role it is guessed from evidence (`role_source`: `kullanıcı | tahmin | bilinmiyor`); a guessed or unknown role lowers severity 2 to 1 and the text ends with "verify".
- **7 family checks:** `bridge`, `contract`, `identity`, `handoff_tracking`, `paywall_path`, `terminology`, `panel_hops`, each `var | yok | kontrol edilmedi`. Only a proven bridge lets the other checks say "missing"; without one they are `kontrol edilmedi`, and `bridge` itself is never `yok`. The summary gains a `## Ürün ailesi` section.
- **New signals:** `family-route-missing`, `family-contract-drift`, `family-second-signup`, `family-handoff-untracked`, `family-paywall-unhandled`, `family-term-drift`, attached to existing handoffs (still 15). The related repo's own signals are not mixed into the main list.
- **Not checked:** live calls, whether a handoff works in production, funnel numbers. The scanner gives evidence pointers; the agent and the owner judge.
- **Skills:** `skills/00-compass-orchestrator/references/product-family.md` defines roles, check reading, founder questions and the 02 / 06 / 07 steps.

### pSEO + JSON-LD (0.5)

- **`seo.pseo`:** programmatic-page candidates from the data model (entity, route, table or collection; `count` = files or items in a collection). `public` is `kanıtlı` (proven) or `belirsiz` (unclear: the agent asks the owner, never counts it as proven); `published`, `sitemap` and `jsonld_types` show whether it already reaches the storefront.
- **JSON-LD:** extracted from templates and compared with the code and the storefront; unknown values stay `«DOĞRULA: …»` in suggested snippets, and `aggregateRating` is suggested only with a real review source.
- **New signals:** `pseo-unpublished-entity`, `pseo-template-no-jsonld`, `pseo-not-in-sitemap`, `jsonld-claim-mismatch` (handed to the claim audit in skill 01). Search-intent guesses are `[HİPOTEZ]` without keyword data.
- **Skills:** `skills/05-acquisition-and-drift` section B.

### Scorecard (0.5)

Every scan also writes `scorecard.svg`, `badge.svg` and `scorecard.md` next to `code-map.json`. The card holds **counts only** (signal severities, checks, pSEO totals, claim candidates): no product name, path or route. Sharing it is your call; nothing is published automatically. `--lang <code>` picks the card language (`en`, `tr`; falls back to `en`).

![growth-compass scorecard example](docs/assets/scorecard-example.svg)

### Product-led content (0.5.1)

- **`workspace.content`:** content seeds taken from what the code really ships: `undersold` (approved claims the storefront barely uses), `shipped` (newly shipped features), `calculator` (lead-magnet candidates), `pseo_hub` (hub topics) and `stuck_screen` (panel screens where users get stuck). Whatever cannot be checked is listed in `coverage.skipped`, never counted as "no seed".
- **`skills/08-product-led-content`:** turns the chosen seeds into evidence-backed briefs. One numbered fact-check round (`«DOĞRULA: …»` items) comes before any writing, a pre-publish checklist follows, and the writing is handed to a specialist skill. It uses only claims the registry allows and does not write the final copy.
- **Scorecard:** shows only a seed **count**, never a title, route or product name.
- **Competitors:** `docs/rakip-repolar.md` holds the verified comparison of six repos (as of 2026-12-06).

### When hooks are enough, and when they are not

Hooks steer the coding agent: a compass reminder at session start, a registry check on storefront copy at the end of each turn. But the weakest link is often not in code (an accountant, a payment provider, a pending decision). The gate model and the compass's **external dependency** column show that; hooks only remind.

Drift notes on pull requests: [`examples/github/growth-compass.yml`](examples/github/growth-compass.yml). GitLab merge requests: [`examples/gitlab/.gitlab-ci.yml`](examples/gitlab/.gitlab-ci.yml). Contributing: [`CONTRIBUTING.md`](CONTRIBUTING.md).

Options: `--landing ../marketing-site` (separate repo), `--url https://yoursite.com` (reads the live storefront: same host, up to 25 pages from the sitemap), `--related ../other-repo[:feeder|companion|admin|sdk]` (another product repo, read by role; repeatable, up to 3), `--lang <code>` (scorecard language: `en` | `tr`; defaults to your locale), `--out <dir>`.


**Project config (0.5.2).** Put the options you would otherwise retype in `growth-compass.json` at the project root:

```json
{ "landing": "../marketing-site", "url": "https://yoursite.com", "related": ["../other-repo:feeder"], "lang": "en", "out": ".growth-context" }
```

Only these five keys are read; paths are relative to the project root. A flag on the command line always wins over the file. Unknown keys and wrong types are reported and ignored, and the file has no place for secrets. A config `out` must be a relative folder inside the project (use `--out` for anywhere else), and a config `url` is announced on stderr before the live site is fetched; review `growth-compass.json` in repos you did not write. The scanner reads only three environment variables: `LANG`/`LC_ALL` (card language when `--lang` is not given) and `CLAUDE_PROJECT_DIR` (root when `--root` is not given). Files the agent maintains (`truth-overrides.yaml`, `glossary.yaml`, `cell-rules.yaml`, `live-telemetry.json`, `impact-ledger.json`) live in the output folder.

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
skills/08-product-led-content   content seeds → evidence-backed briefs, fact-check round, pre-publish list
connectors/                     trusted-skills.json (signal → specialist skill) · mcp-telemetry.md · search-console · product-analytics · payments · ads · keyword-research · support · database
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

---

## Why growth-compass?

**Most growth tools look at your site. growth-compass looks at your code.** Then it puts the two side by side and shows the gap, with evidence.

### Highlights

- **Truth from code, with `file:line` evidence.** No "I think". Every finding points at a file, a line, a table. You see what your site promises that the code doesn't do, and what the code does that your site never mentions.
- **No silent zeros.** The scanner never passes over what it can't see as "fine". Anything it can't read is written down as `not checked`; things that can live outside the repo (docs, store links) are never reported as missing.
- **Knows what kind of product you have.** API, mobile app, marketplace, multilingual? It detects the mode from code and asks each mode's own questions: is there a quickstart, how do sellers join, is there a deep link into the app, is there hreflang.
- **Reads your product family together.** A tool and its platform, a mobile app and its web panel: `--related` puts separate repos side by side and finds the bridge, second-signup walls, untracked handoffs and terminology drift. It never says "missing" before the relation is proven.
- **Walks into your panel.** What happens after sign-in? Empty screens with no next step, limits that refuse without an upgrade path, a paywall right after signup, a panel that speaks a different language than the site.
- **Measurement first.** Proposes at most 8 funnel events, each with the file where it should fire. You can't grow what you don't measure.
- **Shows where your effort goes.** Maps the last two weeks of commits onto the funnel: are you working on the weakest link, or polishing what's already strong?
- **Works across stacks.** Laravel, Next.js, Express, Django, Rails, SvelteKit, Nuxt, React Native, Flutter. Where it has no adapter, it says so.
- **Zero dependencies, zero-token scan.** Local, seconds, no API key. Your existing AI subscription does the thinking.
- **Hands off to specialists.** Copy, design, SEO, pricing, ASO and analytics setup go to the expert skills already in your environment, together with the evidence.
- **You decide.** Every irreversible suggestion passes a decision gate. Estimates come as reasoned ICE scores, not made-up percentages.

### Three steps

```bash
npx growth-compass scan                             # 1. Scan: code map + top 3 signals (0 tokens)
npx growth-compass install-skills --target claude   # 2. Install skills (or cursor | agents)
# 3. Tell your agent:  "run growth-compass on this project"
```

Storefront in another repo? Add `--landing ../site`. Want the live site too? Add `--url https://yoursite.com`. For daily use, `install-hooks` reminds you of the compass at session start and checks every storefront sentence at the end of a turn.

### What you get

| You are | You get |
|---|---|
| **A solo founder** | Your weeks go to the right work. The compass tells you whether today's feature touches the weakest link in your growth. |
| **A team coding with agents** | Agents ship fast; growth-compass keeps the direction. Hooks recall the weakest link every session and check every storefront sentence against evidence. |
| **An agency / consultant** | Read a new client's code in minutes and walk into the first meeting with an evidence-backed growth map. |
| **Product & marketing** | "What does the site say, what does the product do?" stops being a guess; strong features nobody sells and promises nobody keeps get listed. |

