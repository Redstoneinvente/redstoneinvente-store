"use client";

import { useEffect, useState, useTransition } from "react";
import { retryOrderPayment } from "@/app/actions";
import { useCart } from "@/components/cart";

export function ClearCartOnPaid({ paid }: { paid: boolean }) {
  const { clear, ready } = useCart();
  useEffect(() => {
    if (paid && ready) clear();
  }, [paid, ready, clear]);
  return null;
}

export function RetryButton({ refId, k }: { refId: string; k: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="stack-s">
      <button
        className="btn"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await retryOrderPayment(refId, k);
            if (r?.ok) window.location.assign(r.redirectUrl);
            else setErr(r?.error ?? "Something went wrong.");
          })
        }
      >
        {pending ? "Starting payment…" : "Try payment again"}
      </button>
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  );
}
