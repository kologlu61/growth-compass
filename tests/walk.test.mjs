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
