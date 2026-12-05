import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adapterFor, findEmpty, UNSUPPORTED_TEMPLATE } from '../scripts/lib/panel-patterns.mjs';

const DJ = { frameworks: ['Django'] }; const NONE = { frameworks: [] };
const CASES = [
  ['a.tsx', NONE, 'jsx', '{items.map(i => <li/>)}', '{items.length === 0 && <p/>}', '<Link href="/x">'],
  ['screens/Home.js', NONE, 'jsx', '<FlatList data={d}/>', 'ListEmptyComponent={E}', 'onPress={go}'],
  ['x.vue', NONE, 'vue', '<li v-for="p in items">', '<p v-if="!items.length">', '<RouterLink to="/x">'],
  ['src/routes/+page.svelte', NONE, 'svelte', '{#each items as i}', '{#each items as i}<li/>{:else}<p/>{/each}', '<a href="/x">'],
  ['resources/views/x.blade.php', NONE, 'blade', '@forelse($items as $i)', '@empty', '<a href="{{ route(\'x\') }}">'],
  ['templates/x.html', DJ, 'django', '{% for p in items %}', '{% empty %}', '<a href="{% url \'x\' %}">'],
  ['app/views/p/index.html.erb', NONE, 'erb', '<% @items.each do |i| %>', '<% if @items.empty? %>', '<%= link_to "Yeni", new_item_path %>'],
  ['lib/screens/x.dart', NONE, 'dart', 'ListView.builder(', 'if (items.isEmpty)', 'onPressed: () {}'],
];
test('her şablon dili liste/boş/eylem desenini tanır', () => {
  for (const [f, st, id, list, empty, action] of CASES) {
    const a = adapterFor(f, st); assert.equal(a?.id, id, f);
    assert.ok(a.list.test(list), `${id} list`); assert.ok(findEmpty(a, empty) >= 0, `${id} empty`); assert.ok(a.action.test(action), `${id} action`);
  }
  assert.equal(adapterFor('templates/x.html', NONE), null);
  assert.equal(adapterFor('x.twig', NONE), null); assert.ok(UNSUPPORTED_TEMPLATE.test('x.html.twig'));
});
test('yanlış boş dal sayılmaz', () => {
  assert.equal(findEmpty(adapterFor('x.vue', NONE), '<p v-if="a">x</p><p v-else>y</p>'), -1);
  assert.equal(findEmpty(adapterFor('a.svelte', NONE), '{#if a}x{:else}y{/if}'), -1);
  assert.equal(findEmpty(adapterFor('v.html.erb', NONE), '<% if @items.any? %>'), -1);
  assert.equal(findEmpty(adapterFor('a.tsx', NONE), '<div className="border-none empty:hidden">'), -1);
});
test('doğru boş dal kaçmaz', () => {
  assert.ok(findEmpty(adapterFor('a.tsx', NONE), '{items.length > 0 ? <L/> : <E/>}') >= 0);
  assert.ok(findEmpty(adapterFor('x.blade.php', NONE), '@unless($items->count())') >= 0);
  assert.ok(findEmpty(adapterFor('templates/x.html', DJ), '{% if items %}\n{% for p in items %}{% endfor %}\n{% else %}<p>yok</p>{% endif %}') >= 0);
  assert.ok(findEmpty(adapterFor('a.tsx', NONE), "<p>{t('projects.empty')}</p>") >= 0);
  assert.ok(findEmpty(adapterFor('a.tsx', NONE), '<p>Henüz proje yok</p>') >= 0);
});
