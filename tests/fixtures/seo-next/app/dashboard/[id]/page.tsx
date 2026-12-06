export default function DashboardItem({ params }: { params: { id: string } }) {
  return <section>Panel kaydı {params.id}</section>;
}
