import { countryNames } from "@/config/shipping";
import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { getItems, listOrders, STATUS_LABEL } from "@/lib/orders";
import { launchChecks } from "@/lib/launch";

export default async function AdminOrders({ searchParams }: PageProps<"/admin">) {
  const all = (await searchParams).all === "1";
  const orders = listOrders(all ? "all" : "open");
  const failing = launchChecks().filter((c) => c.required && !c.ok).length;
  return (
    <div className="stack-l">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 16, flexWrap: "wrap" }}>
        <h1 style={{ fontSize: 32 }}>{all ? "All orders" : "Orders to handle"}</h1>
        <Link href={all ? "/admin" : "/admin?all=1"}>{all ? "Show open only" : "Show all orders"}</Link>
      </div>
      {failing > 0 && <p className="alert alert-info">{failing} launch check{failing > 1 ? "s" : ""} failing. Live checkout stays closed. <Link href="/admin/launch">See checklist</Link></p>}
      {orders.length === 0 ? (
        <p className="muted">No orders here.</p>
      ) : (
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>Order</th><th>Status</th><th>Items (exact model)</th><th>Ship to</th><th className="num">Total</th><th>Placed</th></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td><Link href={`/admin/orders/${o.ref}`}><strong>{o.ref}</strong></Link>{o.test ? <div className="small muted">test</div> : null}</td>
                  <td>{STATUS_LABEL[o.status]}</td>
                  <td>{getItems(o.id).map((i) => <div key={i.sku}>{i.qty} × {i.device} · {i.design} {i.colorway}</div>)}</td>
                  <td>{o.name}<div className="small muted">{countryNames[o.country] ?? o.country}</div></td>
                  <td className="num">{formatMoney(o.total_minor, o.currency)}</td>
                  <td className="small nowrap">{o.created_at} UTC</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
