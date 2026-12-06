import { test } from 'node:test';
import assert from 'node:assert/strict';
import { railsRoutes, djangoRoutes } from '../scripts/lib/routes-extra.mjs';
import { scan } from './helpers.mjs';

const mem = (o) => [Object.keys(o), (f) => o[f] ?? null];

test('django adları, login_required, sayfa', () => {
  const r = scan('django-mini').routes.web; const at = (p) => r.find((x) => x.path === p);
  assert.equal(at('/projects/').name, 'projects:list'); assert.equal(at('/projects/').auth, true);
  assert.equal(at('/projects/').page, 'templates/projects/list.html');
  assert.equal(at('/accounts/signup/').name, 'signup'); assert.equal(at('/accounts/signup/').auth, null);
});
test('rails resources ve authenticate', () => {
  const [files, rd] = mem({ 'Gemfile': "gem 'rails'", 'config/routes.rb': "Rails.application.routes.draw do\n  authenticate :user do\n    resources :projects\n  end\n  get 'pricing', to: 'pages#pricing', as: 'pricing'\nend\n", 'app/views/projects/index.html.erb': '<p/>' });
  const r = railsRoutes(files, rd, { frameworks: ['Rails'] }); const at = (p) => r.find((x) => x.path === p);
  assert.equal(at('/projects').name, 'projects'); assert.equal(at('/projects').auth, true); assert.equal(at('/projects').page, 'app/views/projects/index.html.erb');
  assert.equal(at('/projects/new').name, 'new_project'); assert.equal(at('/projects/new').auth, true);
  assert.equal(at('/pricing').name, 'pricing'); assert.equal(at('/pricing').auth, null);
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

const dj = (view, extra = '') => {
  const [files, rd] = mem({ 'urls.py': "from . import views\nurlpatterns = [path('x/', views.x, name='x')]", 'views.py': `${extra}${view}` });
  return djangoRoutes(files, rd, { frameworks: ['Django'] })[0].auth;
};
test('django kanıtsız null, AllowAny false, login_required true', () => {
  assert.equal(dj('def x(request):\n    return None\n'), null);
  assert.equal(dj('@permission_classes([AllowAny])\ndef x(request):\n    return None\n'), false);
  assert.equal(dj('@login_not_required\ndef x(request):\n    return None\n'), false);
  assert.equal(dj('class x(APIView):\n    permission_classes = [AllowAny]\n'), false);
  assert.equal(dj('@login_required\ndef x(request):\n    return None\n'), true);
});
const rb = (routes, ctrl) => {
  const [files, rd] = mem({ 'config/routes.rb': routes, ...(ctrl ? { 'app/controllers/p_controller.rb': ctrl } : {}) });
  return railsRoutes(files, rd, { frameworks: ['Rails'] });
};
test('rails kanıtsız null, skip_before_action false', () => {
  assert.equal(rb("get 'a', to: 'p#a'\n")[0].auth, null);
  assert.equal(rb("get 'a', to: 'p#a'\n", 'class P\n  skip_before_action :authenticate_user!\nend')[0].auth, false);
});
test('rails if-end auth kapsamını bitirmez', () => {
  const r = rb("authenticate :user do\n  if x\n    get 'a', to: 'p#a'\n  end\n  get 'b', to: 'p#b'\nend\n");
  assert.equal(r.find((x) => x.path === '/b').auth, true);
  assert.equal(r.find((x) => x.path === '/a').auth, true);
});
test('rails son ek if blok açmaz', () => {
  const r = rb("authenticate :user do\n  get 'c', to: 'p#c' if x\n  get 'd', to: 'p#d'\nend\nget 'e', to: 'p#e'\n");
  assert.equal(r.find((x) => x.path === '/d').auth, true);
  assert.equal(r.find((x) => x.path === '/e').auth, null);
});

test('astro dosya rotaları, uç nokta, _ öneki, pSEO kanıtı', async () => {
  const { scanFull, copyFixture } = await import('./helpers.mjs');
  const { map } = scanFull(copyFixture('astro-mini'));
  const web = map.workspace.routes.web; const at = (p) => web.find((x) => x.path === p);
  assert.equal(at('/').method, 'page'); assert.equal(at('/about').method, 'page');
  assert.equal(at('/blog/:slug').method, 'page');
  assert.ok(!web.some((x) => /hidden/.test(x.path)));
  const all = [...web, ...(map.workspace.routes.api || [])];
  const rss = all.find((x) => x.path === '/rss.xml'); assert.equal(rss.method, 'handler');
  const blog = map.workspace.seo.pseo.items.find((x) => x.entity === 'blog');
  assert.equal(blog.public, 'kanıtlı');
  assert.equal(blog.collection, 'src/content/blog');
  assert.ok(blog.sources.includes('route') && blog.sources.includes('collection'));
});

test('python bağımlılıkları requirements/ alt klasöründe; wagtail Django getirir', async () => {
  const fs = await import('node:fs'); const path = await import('node:path');
  const { scanDir, copyFixture } = await import('./helpers.mjs');
  const dir = copyFixture('django-mini');
  fs.mkdirSync(path.join(dir, 'requirements'));
  fs.renameSync(path.join(dir, 'requirements.txt'), path.join(dir, 'requirements', 'base.txt'));
  fs.writeFileSync(path.join(dir, 'requirements.txt'), '-r requirements/base.txt\n');
  const w = scanDir(dir);
  assert.ok(w.stack.frameworks.includes('Django'));
  assert.ok(w.routes.web.length > 0);
  const d2 = copyFixture('api-only');
  fs.writeFileSync(path.join(d2, 'requirements.txt'), 'wagtail==6.0\n');
  const w2 = scanDir(d2);
  assert.ok(w2.stack.frameworks.includes('Wagtail') && w2.stack.frameworks.includes('Django'));
});
