export default function Invoices({ invoices }) {
  return <table><tbody>{invoices.map((i) => <tr key={i.id}><td>{i.total}</td></tr>)}</tbody></table>;
}
