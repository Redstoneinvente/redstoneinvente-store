import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { isProduction, paymentsMode } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import { simulatorResult, SIM_CODES } from "@/lib/payments/simulator";

export const metadata: Metadata = { title: "Payment simulator", robots: { index: false } };

/** DEVELOPMENT FIXTURE: stands in for Peach's hosted payment page. */
export default async function SimulatorPage({ params }: PageProps<"/dev/pay/[tx]">) {
  if (isProduction() || paymentsMode() !== "simulator") notFound();
  const { tx } = await params;
  const row = db()
    .prepare(
      `SELECT a.merchant_tx_id, a.checkout_id, o.total_minor, o.currency, o.ref FROM payment_attempts a JOIN orders o ON o.id = a.order_id WHERE a.merchant_tx_id = ?`,
    )
    .get(tx) as { merchant_tx_id: string; checkout_id: string; total_minor: number; currency: string; ref: string } | undefined;
  if (!row) notFound();
  const forms = (Object.keys(SIM_CODES) as (keyof typeof SIM_CODES)[]).map((action) => ({
    action,
    fields: simulatorResult(row.merchant_tx_id, row.checkout_id, row.total_minor, row.currency, action),
  }));
  const label = { approve: "Pay successfully", decline: "Decline the card", cancel: "Cancel and go back" };

  return (
    <div className="wrap" style={{ maxWidth: 560, paddingBlock: "48px 96px" }}>
      <div className="panel stack-l" style={{ borderStyle: "dashed" }}>
        <div className="stack-s">
          <p className="small muted">Development payment simulator · not a real payment page</p>
          <h1 style={{ fontSize: 30 }}>Pay {formatMoney(row.total_minor, row.currency)}</h1>
          <p className="small muted">Order {row.ref} · transaction {row.merchant_tx_id}</p>
        </div>
        {forms.map((f) => (
          <form key={f.action} method="post" action="/api/payments/simulator/return">
            {Object.entries(f.fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
            <button className={f.action === "approve" ? "btn btn-block" : "btn btn-ghost btn-block"} data-sim={f.action}>
              {label[f.action]}
            </button>
          </form>
        ))}
        <p className="small muted">Each button posts a signed result in Peach’s format to the store, exactly as the real provider would.</p>
      </div>
    </div>
  );
}
