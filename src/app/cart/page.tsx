import type { Metadata } from "next";
import { CartView } from "./cart-view";

export const metadata: Metadata = { title: "Cart", robots: { index: false } };

export default function CartPage() {
  return (
    <div className="wrap">
      <header className="page-head"><h1 style={{ fontSize: "clamp(32px,4vw,48px)" }}>Cart</h1></header>
      <CartView />
    </div>
  );
}
