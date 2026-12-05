import { Link } from '@inertiajs/react';
export default function Projects({ projects }) {
  return (
    <main>
      <ul>{projects.map((p) => <li key={p.id}>{p.name}</li>)}</ul>
      {projects.length === 0 && (
        <div>
          <p>{t('projects.empty')}</p>
          <Link href={route('projects.create')}>Yeni proje</Link>
        </div>
      )}
    </main>
  );
}
