import type { MetadataRoute } from 'next';
import { listIntegrations } from '@/lib/catalog';

const base = 'https://example.test';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const items = await listIntegrations();
  return items.map((i) => ({ url: `${base}/integrations/${i.slug}` }));
}
