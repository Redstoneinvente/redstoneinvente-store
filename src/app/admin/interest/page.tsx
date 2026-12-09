import { db } from "@/lib/db";

export default function Interest() {
  const byDevice = db().prepare("SELECT device, coalesce(nullif(design,''),'any') AS design, COUNT(*) AS n FROM interest GROUP BY device, design ORDER BY n DESC").all() as { device: string; design: string; n: number }[];
  const others = db().prepare("SELECT other, COUNT(*) n FROM interest WHERE device = 'other' GROUP BY lower(other) ORDER BY n DESC").all() as { other: string; n: number }[];
  return (
    <div className="stack-l">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 16, flexWrap: "wrap" }}>
        <h1 style={{ fontSize: 32 }}>Interest</h1>
        <a className="btn btn-ghost btn-small" href="/admin/interest/csv">Download CSV</a>
      </div>
      <p className="muted small">People asked to be emailed once when a vinyl skin becomes available. They were promised one email, no newsletter.</p>
      <div className="table-wrap">
        <table className="t">
          <thead><tr><th>Model</th><th>Design</th><th className="num">Requests</th></tr></thead>
          <tbody>{byDevice.map((r) => <tr key={r.device + r.design}><td>{r.device}</td><td>{r.design}</td><td className="num">{r.n}</td></tr>)}</tbody>
        </table>
      </div>
      {others.length > 0 && (
        <div className="table-wrap">
          <table className="t"><thead><tr><th>Other models requested</th><th className="num">Requests</th></tr></thead>
            <tbody>{others.map((r) => <tr key={r.other}><td>{r.other}</td><td className="num">{r.n}</td></tr>)}</tbody></table>
        </div>
      )}
    </div>
  );
}
