import { db } from "@/lib/db";
import { emailSendingEnabled } from "@/lib/email";

export default function Outbox() {
  const rows = db().prepare("SELECT * FROM outbox ORDER BY id DESC LIMIT 100").all() as Record<string, string>[];
  return (
    <div className="stack-l">
      <h1 style={{ fontSize: 32 }}>Emails</h1>
      <p className={emailSendingEnabled() ? "alert alert-ok" : "alert alert-info"}>
        {emailSendingEnabled() ? "Sending is on: queued emails go out via Resend." : "Sending is off. Emails are queued here and not sent to customers. See docs/HANDOVER.md to enable."}
      </p>
      {rows.length === 0 ? <p className="muted">No emails yet.</p> : rows.map((m) => (
        <details key={m.id} className="panel">
          <summary><strong>{m.subject}</strong> <span className="small muted">→ {m.to_email} · {m.status}{m.error ? ` · error: ${m.error}` : ""}</span></summary>
          <pre style={{ whiteSpace: "pre-wrap", fontSize: 13, marginTop: 12 }}>{m.text_body}</pre>
        </details>
      ))}
    </div>
  );
}
