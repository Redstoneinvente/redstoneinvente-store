import { launchChecks } from "@/lib/launch";
import { deployEnv, paymentsMode, paypalMode } from "@/lib/env";

export default function Launch() {
  const checks = launchChecks();
  return (
    <div className="stack-l" style={{ maxWidth: 900 }}>
      <h1 style={{ fontSize: 32 }}>Launch checklist</h1>
      <p className="muted">Environment: <strong>{deployEnv()}</strong> · card: <strong>{paymentsMode()}</strong> · PayPal: <strong>{paypalMode()}</strong>. In production, checkout only opens when every required check passes.</p>
      <div className="table-wrap">
        <table className="t">
          <thead><tr><th></th><th>Check</th><th>Detail</th></tr></thead>
          <tbody>
            {checks.map((c) => (
              <tr key={c.label}>
                <td>{c.ok ? <span className="tag tag-ok">OK</span> : <span className={`tag ${c.required ? "tag-red" : "tag-wait"}`}>{c.required ? "Required" : "Recommended"}</span>}</td>
                <td>{c.label}</td>
                <td className="small muted" style={{ whiteSpace: "pre-line" }}>{c.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
