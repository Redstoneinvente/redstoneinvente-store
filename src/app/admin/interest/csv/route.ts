import { basicAuthOk } from "@/lib/admin-auth";
import { db } from "@/lib/db";

const cell = (v: unknown) => {
  const s = String(v ?? "");
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s; // avoid spreadsheet formula injection
  return `"${safe.replace(/"/g, '""')}"`;
};

export async function GET(req: Request) {
  if (!basicAuthOk(req.headers.get("authorization"))) return new Response("Unauthorized", { status: 401 });
  const rows = db().prepare("SELECT email, device, design, other, created_at FROM interest ORDER BY id").all() as Record<string, unknown>[];
  const csv = ["email,device,design,other,created_at", ...rows.map((r) => [r.email, r.device, r.design, r.other, r.created_at].map(cell).join(","))].join("\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="redstoneinvente-interest.csv"' } });
}
