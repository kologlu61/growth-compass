const tabs = ['Genel', 'Güvenlik'];
export default function Settings() { return <nav>{tabs.map((t) => <span key={t}>{t}</span>)}</nav>; }
