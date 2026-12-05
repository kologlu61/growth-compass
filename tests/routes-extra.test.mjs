import { test } from 'node:test';
import assert from 'node:assert/strict';
import { railsRoutes, djangoRoutes } from '../scripts/lib/routes-extra.mjs';
import { scan } from './helpers.mjs';

const mem = (o) => [Object.keys(o), (f) => o[f] ?? null];

test('django adları, login_required, sayfa', () => {
  const r = scan('django-mini').routes.web; const at = (p) => r.find((x) => x.path === p);
  assert.equal(at('/projects/').name, 'projects:list'); assert.equal(at('/projects/').auth, true);
  assert.equal(at('/projects/').page, 'templates/projects/list.html');
  assert.equal(at('/accounts/signup/').name, 'signup'); assert.equal(at('/accounts/signup/').auth, false);
});
test('rails resources ve authenticate', () => {
  const [files, rd] = mem({ 'Gemfile': "gem 'rails'", 'config/routes.rb': "Rails.application.routes.draw do\n  authenticate :user do\n    resources :projects\n  end\n  get 'pricing', to: 'pages#pricing', as: 'pricing'\nend\n", 'app/views/projects/index.html.erb': '<p/>' });
  const r = railsRoutes(files, rd, { frameworks: ['Rails'] }); const at = (p) => r.find((x) => x.path === p);
  assert.equal(at('/projects').name, 'projects'); assert.equal(at('/projects').auth, true); assert.equal(at('/projects').page, 'app/views/projects/index.html.erb');
  assert.equal(at('/projects/new').name, 'new_project'); assert.equal(at('/projects/new').auth, true);
  assert.equal(at('/pricing').name, 'pricing'); assert.equal(at('/pricing').auth, false);
});
test('rails before_action authenticate_user!', () => {
  const [files, rd] = mem({ 'config/routes.rb': "get 'reports', to: 'reports#index', as: 'reports'\n", 'app/controllers/reports_controller.rb': 'class ReportsController < ApplicationController\n  before_action :authenticate_user!\nend' });
  assert.equal(railsRoutes(files, rd, { frameworks: ['Rails'] })[0].auth, true);
});
test('yığın yoksa adaptör çalışmaz', () => {
  const [files, rd] = mem({ 'urls.py': "path('x/', views.x, name='x')", 'config/routes.rb': "get 'a', to: 'b#c'" });
  assert.equal(djangoRoutes(files, rd, { frameworks: [] }).length, 0);
  assert.equal(railsRoutes(files, rd, { frameworks: [] }).length, 0);
});

test('sveltekit grupları', async () => {
  const r = scan('sveltekit-mini').routes.web; const at = (p) => r.find((x) => x.path === p);
  assert.equal(at('/projects').auth, true); assert.equal(at('/projects').page, 'src/routes/(app)/projects/+page.svelte');
  assert.equal(at('/').auth, null);
});
test('nuxt definePageMeta', async () => {
  const { nuxtRoutes } = await import('../scripts/lib/routes-extra.mjs');
  const [files, rd] = mem({ 'pages/projects/index.vue': "<script setup>\ndefinePageMeta({ layout: 'app', middleware: ['auth'] })\n</script>", 'pages/index.vue': '<h1/>', 'pages/projects/[id].vue': '<p/>' });
  const r = nuxtRoutes(files, rd, { frameworks: ['Nuxt'] }); const at = (p) => r.find((x) => x.path === p);
  assert.equal(at('/projects').auth, true); assert.equal(at('/').auth, null); assert.ok(at('/projects/:id'));
});
