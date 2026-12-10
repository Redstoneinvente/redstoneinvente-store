import type { Metadata } from "next";
import { devices, IN_STOCK_MODELS } from "@/config/catalog";
import { ModelFilter } from "@/components/model-filter";
import { ProductCard } from "@/components/product-card";
import { productGroups } from "@/lib/storefront";

export const metadata: Metadata = {
  title: "Shop Xperia skins",
  description: "Precision-cut vinyl skins for Sony Xperia: Prototype and the Prototype Glow special edition. Filter by your exact model.",
};

export default function Shop() {
  const groups = productGroups();
  return (
    <div className="wrap" data-filter-scope style={{ paddingBottom: 112 }}>
      <header className="page-head stack">
        <span className="eyebrow">Shop</span>
        <h1>Every skin, every Xperia.</h1>
        <p className="lede">Each skin is cut for one exact model. Pick yours, or browse the lot.</p>
      </header>
      <div className="stack" style={{ marginTop: 20 }}>
        <ModelFilter options={devices.map((d) => ({ id: d.id, label: d.short, inStock: IN_STOCK_MODELS.includes(d.id) }))} />
        <p className="small muted" data-filter-count aria-live="polite">{groups.length} skins</p>
      </div>
      <div className="cards" style={{ marginTop: 16 }}>
        {groups.map((g, i) => <ProductCard key={`${g.device.id}/${g.design.id}`} g={g} priority={i < 2} />)}
      </div>
    </div>
  );
}
