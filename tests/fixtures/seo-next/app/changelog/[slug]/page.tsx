import { getEntry } from '@/lib/changelog';

export default async function ChangelogEntry({ params }: { params: { slug: string } }) {
  const entry = await getEntry(params.slug);
  return <article><h1>{entry.title}</h1></article>;
}
