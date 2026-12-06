# Contributing

Thanks for helping. Rules that keep the project trustworthy:

- **Zero dependencies.** Node >= 20, ESM, no `package.json` dependencies. Do not add one.
- **Test first.** Every behavior change starts with a failing test (`npm test`), then the change that makes it pass. `npm test` must be fully green before you open a PR.
- **No real or private data in fixtures.** Fixtures under `tests/fixtures/` are small, invented projects. Never copy a real project's code, copy, names, emails, paths or numbers into a fixture, test or doc.
- **Evidence, no invented numbers.** Skills and connector recipes never state a figure without a source and a date; unknown values are `[HİPOTEZ]` (hypothesis).
- **Read-only connectors.** Recipes only describe read-only, time-limited (single attempt, about 30 s), aggregate-only calls. No personal data.
- **Commit messages:** plain, imperative, no author or attribution trailer lines.

The skills and connector recipes are written in Turkish; keep the existing tone and terms. Code comments and this file are fine in English or Turkish.

## Add a connector recipe

1. Copy the structure of `connectors/search-console.md`: compass cell, recognition (MCP tool-name patterns), liveness query (cheapest call, single attempt), read-only queries, cell to metric mapping, fields written, forbidden actions.
2. Link it from the service list and level table in `connectors/mcp-telemetry.md`.
3. If the recipe feeds a skill, say which step reads it (for example skill 05 B or 06).
4. Add a check to `tests/docs-coverage.test.mjs` (file exists, key rule terms present), watch it fail, then write the recipe.

## Add a route adapter

Route adapters live in `scripts/lib/routes-extra.mjs` (signature `(files, rd, stack) -> Route[]`; it only runs when the stack contains the framework) and are registered in `scripts/scan-workspace.mjs`.

1. Create a tiny invented fixture under `tests/fixtures/<name>-mini/`.
2. Write the failing test (see `tests/routes-extra.test.mjs`): expected `method`, `path`, `file`, `kind`, `auth`.
3. Implement the adapter and register it. Whatever it cannot read goes to `coverage.skipped`; never a silent zero.

## Add a handoff row (`connectors/trusted-skills.json`)

A row maps scanner signal ids to specialist skills (`need`, `when`, `skills`, `source`, `signals`). It is a suggestion list; nothing is installed automatically.

1. Add the row with a public `source` URL and only signal ids the scanner actually emits.
2. Update the row-count assertion in `tests/skills.test.mjs` and add a test for the new signal mapping first.
3. Run `npm test`.
