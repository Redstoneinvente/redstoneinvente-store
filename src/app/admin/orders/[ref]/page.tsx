import { countryNames } from "@/config/shipping";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { getItems, getOrder, STATUS_LABEL } from "@/lib/orders";
import { fulfilOrder, saveNote } from "../../actions";

export default async function AdminOrder({ params, searchParams }: PageProps<"/admin/orders/[ref]">) {
  const { ref } = await params;
  const o = getOrder(ref);
  if (!o) notFound();
  const sp = await searchParams;
  const items = getItems(o.id);
  const a = JSON.parse(o.address_json);
  const attempts = db().prepare("SELECT * FROM payment_attempts WHERE order_id = ? ORDER BY id").all(o.id) as Record<string, string>[];
  const canFulfil = ["paid", "paid_stock_conflict", "needs_review"].includes(o.status);
  return (
    <div className="stack-l" style={{ maxWidth: 900 }}>
      <p><Link href="/admin">← Orders</Link></p>
      <h1 style={{ fontSize: 32 }}>{o.ref} {o.test ? <span className="tag">test</span> : null}</h1>
      {sp.shipped && <p className="alert alert-ok">Marked as shipped. Shipping email queued.</p>}
      <p><span className="tag">{STATUS_LABEL[o.status]}</span> · placed {o.created_at} UTC{o.paid_at && ` · paid ${o.paid_at}`}{o.fulfilled_at && ` · shipped ${o.fulfilled_at}`}</p>

      <section className="panel stack">
        <h2 style={{ fontSize: 20 }}>Pick list</h2>
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>Qty</th><th>Phone model</th><th>Design</th><th>SKU</th><th className="num">Line</th></tr></thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.sku}><td><strong>{i.qty}</strong></td><td><strong>{i.device}</strong></td><td>{i.design} — {i.colorway}</td><td className="mono">{i.sku}</td><td className="num">{formatMoney(i.unit_minor * i.qty, i.currency)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small">Shipping: {o.shipping_label} · {formatMoney(o.shipping_minor, o.currency)} · Total {formatMoney(o.total_minor, o.currency)}</p>
      </section>

      <section className="panel" style={{ display: "grid", gap: 24, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
        <div className="small">
          <strong>Ship to</strong><br />
          {[o.name, a.line1, a.line2, a.city, a.region, a.postcode, countryNames[a.country] ?? a.country].filter(Boolean).map((x: string) => <span key={x}>{x}<br /></span>)}
        </div>
        <div className="small">
          <strong>Contact</strong><br />
          <a href={`mailto:${o.email}`}>{o.email}</a><br />{o.phone}
        </div>
      </section>

      {canFulfil && (
        <form action={fulfilOrder} className="panel form">
          <input type="hidden" name="ref" value={o.ref} />
          <h2 style={{ fontSize: 20 }}>Mark as shipped</h2>
          <div className="field"><label htmlFor="tracking">Tracking number (optional)</label><input id="tracking" name="tracking" className="input" /></div>
          <div><button className="btn">Mark shipped and queue email</button></div>
        </form>
      )}

      <form action={saveNote} className="panel form">
        <input type="hidden" name="ref" value={o.ref} />
        <div className="field"><label htmlFor="note">Internal note</label><textarea id="note" name="note" className="input" rows={3} defaultValue={o.note ?? ""} /></div>
        <div><button className="btn btn-ghost btn-small">Save note</button></div>
      </form>

      <section className="stack">
        <h2 style={{ fontSize: 20 }}>Payment attempts</h2>
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>Transaction</th><th>Provider</th><th>Checkout id</th><th>Status</th><th>Code</th></tr></thead>
            <tbody>{attempts.map((x) => <tr key={x.merchant_tx_id}><td className="mono">{x.merchant_tx_id}</td><td>{x.provider}</td><td className="mono">{x.checkout_id}</td><td>{x.status}</td><td className="mono">{x.result_code}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
