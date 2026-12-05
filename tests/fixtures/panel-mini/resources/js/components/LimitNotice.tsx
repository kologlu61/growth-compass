import { Link } from '@inertiajs/react';
export default function LimitNotice() {
  return (
    <div>
      <p>{t('projects.limits.sites_exceeded')}</p>
      <Link href={route('billing.plans')}>Planı yükselt</Link>
    </div>
  );
}
