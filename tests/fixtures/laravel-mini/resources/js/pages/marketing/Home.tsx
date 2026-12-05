export default function Home({ flags }: { flags: { liveChat: boolean } }) {
  return (
    <main>
      <h1>7/24 destek, %100 uptime garantisi</h1>
      {flags.liveChat && (
        <p>Uzmanlarımızla panelden canlı sohbet edin.</p>
      )}
    </main>
  );
}
