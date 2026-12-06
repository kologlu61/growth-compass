import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectGates } from '../scripts/lib/gates.mjs';

const lineOf = (t, i) => t.slice(0, i).split('\n').length;
const run = (map) => detectGates(Object.keys(map), (f) => map[f], lineOf).items.filter((g) => g.kind === 'placeholder');

test('"Yakında" iskelet sayfası ve boş controller metodu kapı olarak görünür', () => {
  const g = run({
    'resources/js/Pages/Dashboard/Reports.jsx': 'export default function R(){ return <div><h1>Komisyon raporu</h1><p>Yakında</p></div> }\n',
    'app/Http/Controllers/ReportController.php': '<?php\nclass ReportController extends Controller {\n  public function index() { return inertia("Dashboard/Reports"); }\n  public function export(Request $r)\n  {\n    // TODO\n  }\n}\n',
    'resources/js/Pages/Welcome.jsx': 'export default function W(){ return <p>Yakında yeni ilanlar eklenecek, takipte kalın ve portföyümüzü inceleyin; danışmanlarımız size en uygun evi bulmak için hazır, bugün arayın.</p> }\n'.repeat(30),
  });
  const files = g.map((x) => x.file.replace(/:\d+$/, ''));
  assert.ok(files.includes('resources/js/Pages/Dashboard/Reports.jsx'), JSON.stringify(g));
  assert.ok(g.some((x) => x.file.startsWith('app/Http/Controllers/ReportController.php') && x.key === 'ReportController@export'), JSON.stringify(g));
  assert.ok(!files.includes('resources/js/Pages/Welcome.jsx'));
});
