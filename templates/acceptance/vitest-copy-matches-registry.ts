// growth-compass kabul testi deseni: vitrin metni, iddia kaydındaki izinli cümleyle aynı olmalı.
// Uyarlayın: kayıt biçimi ve i18n dosya yolu projenize göre.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import marketing from '../locales/tr/marketing.json';

const registry = readFileSync('.agents/product-marketing.md', 'utf8');
const allowed = new Map(
  [...registry.matchAll(/^\| `([a-z0-9-]+)` \| "([^"]+)"/gm)].map((m) => [m[1], m[2]]),
);
// i18n anahtarı → kayıt kimliği eşlemesi (projede tutulur)
const map: Record<string, string> = { 'home.hero.lead': 'statik-yayin-suresi' };

describe('vitrin metni iddia kaydını aşmaz', () => {
  for (const [key, id] of Object.entries(map)) {
    it(`${key} ↔ ${id}`, () => {
      const text = key.split('.').reduce((o: any, k) => o?.[k], marketing) as string;
      expect(allowed.has(id), `${id} kayıtta yok`).toBe(true);
      expect(text).toContain(allowed.get(id)!.slice(0, 40));
    });
  }
});
