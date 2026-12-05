import { nav } from '@/lib/nav';
export default function AppLayout({ children }) {
  return <div><aside>{nav.map((n) => <a key={n.href} href={n.href}>{n.label}</a>)}</aside>{children}</div>;
}
