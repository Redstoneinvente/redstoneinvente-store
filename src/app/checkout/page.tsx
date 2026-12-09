import type { Metadata } from "next";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  const sp = await searchParams;
  const country = typeof sp.country === "string" ? sp.country.toUpperCase().slice(0, 2) : "MU";
  const cancelled = sp.status === "cancelled";
  return (
    <div className="wrap">
      <header className="page-head"><h1 style={{ fontSize: "clamp(32px,4vw,48px)" }}>Checkout</h1></header>
      {cancelled && <p className="alert alert-info">Payment cancelled. Nothing was charged.</p>}
      <CheckoutForm initialCountry={country} />
    </div>
  );
}
