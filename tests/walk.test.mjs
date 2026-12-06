import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { scanFull, copyFixture } from './helpers.mjs';

test('iç içe git deposu (worktree, alt modül) taranmaz ve raporlanır', () => {
  const d = copyFixture('laravel-mini');
  const wt = path.join(d, '.claude/worktrees/agent-x');
  fs.mkdirSync(path.join(wt, 'routes'), { recursive: true });
  fs.writeFileSync(path.join(wt, '.git'), 'gitdir: /elsewhere\n');
  fs.writeFileSync(path.join(wt, 'routes/web.php'), "<?php\nRoute::get('/kopya-rota', fn () => 1);\n");
  const { map, summary } = scanFull(d);
  assert.ok(!map.workspace.routes.web.some((r) => r.path === '/kopya-rota'));
  assert.deepEqual(map.workspace.nested_repos_skipped, ['.claude/worktrees/agent-x']);
  assert.match(summary, /Atlanan iç içe git deposu \(1\)/);
});

test('paket deposu ve araç önbellekleri taranmaz', () => {
  const d = copyFixture('laravel-mini');
  for (const dir of ['.pnpm-store/v11/x', '.phpstan.cache/a', '.pytest_cache/b', '.svelte-kit/c', '.dart_tool/d', '.gradle/e', 'Pods/f', '.parcel-cache/g', '.yarn/cache']) {
    fs.mkdirSync(path.join(d, dir, 'routes'), { recursive: true });
    fs.writeFileSync(path.join(d, dir, 'routes/web.php'), "<?php\nRoute::get('/onbellek-rota', fn () => 1);\n");
  }
  const { map } = scanFull(d);
  assert.ok(!map.workspace.routes.web.some((r) => r.path === '/onbellek-rota'));
});

test('tmp/ ve temp/ kanıt yolu değil', async () => {
  const { isEvidencePath } = await import('../scripts/lib/modes.mjs');
  for (const f of ['tmp/header-review/product.html', 'a/temp/x.php']) assert.equal(isEvidencePath(f), false, f);
  assert.equal(isEvidencePath('app/templates/x.php'), true);
});
