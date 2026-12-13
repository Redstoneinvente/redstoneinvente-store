import { BrowserCart } from "@/components/parcel-preview";
import { allVariantViews, shippingEstimates } from "@/lib/storefront";
import { variants, devices } from "@/config/catalog";
import { LINKS_MODE } from "@/lib/base";
import type { Metadata } from "next";
import { CartView } from "./cart-view";

export const metadata: Metadata = { title: "Cart", robots: { index: false } };

export default function CartPage() {
  return (
    <div className="wrap">
      <header className="page-head"><h1 style={{ fontSize: "clamp(32px,4vw,48px)" }}>Cart</h1></header>
      {LINKS_MODE ? <BrowserCart shipping={shippingEstimates()} products={allVariantViews().flatMap(v =>
        v.sellable && v.available > 0 && v.price != null ? [{
          sku: v.sku, href: v.href, price: v.price,
          grams: variants.find(p => p.sku === v.sku)?.packedWeightGrams ?? null,
          name: [devices.find(d => d.id === v.device)?.short, v.design, v.colorwayName].join(" · ")
        }] : []
      )} /> : <CartView />}
    </div>
  );
}
