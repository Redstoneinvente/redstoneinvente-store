import { type Fact, visible } from "@/lib/fact";

export function Draft() {
  return <span className="draft" title="Unconfirmed. Hidden in production until confirmed.">draft</span>;
}

/** Render a string fact, or a fallback when it may not be shown. */
export function FactText({ fact, fallback = null }: { fact: Fact | null | undefined; fallback?: React.ReactNode }) {
  const v = visible(fact);
  if (!v) return <>{fallback}</>;
  return (
    <>
      {v.value}
      {v.isDraft && <Draft />}
    </>
  );
}

export function FactList({ fact, fallback }: { fact: Fact<string[]> | null | undefined; fallback: React.ReactNode }) {
  const v = visible(fact);
  if (!v) return <p className="pending">{fallback}</p>;
  return (
    <>
      <ul>{v.value.map((x) => <li key={x}>{x}</li>)}</ul>
      {v.isDraft && <p className="small muted" style={{ marginTop: 8 }}>Draft copy <Draft /></p>}
    </>
  );
}
