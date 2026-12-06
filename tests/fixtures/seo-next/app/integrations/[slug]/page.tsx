import { getIntegration, listIntegrations } from '@/lib/catalog';

export async function generateStaticParams() {
  return (await listIntegrations()).map((i) => ({ slug: i.slug }));
}

export default async function IntegrationPage({ params }: { params: { slug: string } }) {
  const item = await getIntegration(params.slug);
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: item.name,
    offers: { '@type': 'Offer', price: '29', priceCurrency: 'USD' },
    aggregateRating: { '@type': 'AggregateRating', ratingValue: 4.9, reviewCount: 120 },
  };
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <h1>{item.name}</h1>
    </main>
  );
}
