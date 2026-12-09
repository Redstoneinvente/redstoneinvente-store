"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const L = [
  ["/admin", "Orders"],
  ["/admin/stock", "Stock"],
  ["/admin/interest", "Interest"],
  ["/admin/outbox", "Emails"],
  ["/admin/launch", "Launch checklist"],
] as const;

export function AdminNav() {
  const p = usePathname();
  return (
    <nav aria-label="Admin">
      {L.map(([h, l]) => (
        <Link key={h} href={h} aria-current={(h === "/admin" ? p === h || p.startsWith("/admin/orders") : p.startsWith(h)) ? "page" : undefined}>{l}</Link>
      ))}
    </nav>
  );
}
