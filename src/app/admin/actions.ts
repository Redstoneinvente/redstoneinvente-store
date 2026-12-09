"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { variants } from "@/config/catalog";
import { requireAdmin } from "@/lib/admin-auth";
import { setOnHand } from "@/lib/inventory";
import { markFulfilled } from "@/lib/orders";
import { db } from "@/lib/db";
import { flushOutbox } from "@/lib/email";

export async function updateStock(form: FormData) {
  await requireAdmin();
  for (const v of variants) {
    const raw = form.get(`stock:${v.sku}`);
    if (raw === null || raw === "") continue;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 0) throw new Error(`Invalid stock for ${v.sku}`);
    setOnHand(v.sku, n);
  }
  revalidatePath("/admin/stock");
  redirect("/admin/stock?saved=1");
}

export async function fulfilOrder(form: FormData) {
  await requireAdmin();
  const ref = String(form.get("ref"));
  const tracking = String(form.get("tracking") || "").trim().slice(0, 120);
  markFulfilled(ref, tracking || null);
  await flushOutbox();
  redirect(`/admin/orders/${ref}?shipped=1`);
}

export async function saveNote(form: FormData) {
  await requireAdmin();
  const ref = String(form.get("ref"));
  db().prepare("UPDATE orders SET note = ? WHERE ref = ?").run(String(form.get("note") || "").slice(0, 4000), ref);
  redirect(`/admin/orders/${ref}`);
}
