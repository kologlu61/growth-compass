export default function BackupList({ items }) {
  return (
    <section>
      <h2>Snapshotlar</h2>
      <ul>{items.map((s) => <li key={s.id}>{s.label}</li>)}</ul>
      {items.length === 0 && <p>Henüz snapshot yok</p>}
    </section>
  );
}
