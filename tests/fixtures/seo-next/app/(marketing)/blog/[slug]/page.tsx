import fs from 'node:fs';
import path from 'node:path';

const DIR = path.join(process.cwd(), 'content/posts');

export default function PostPage({ params }: { params: { slug: string } }) {
  const body = fs.readFileSync(path.join(DIR, `${params.slug}.md`), 'utf8');
  return <article>{body}</article>;
}
