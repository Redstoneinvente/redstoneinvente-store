import type { Metadata } from "next";
import { devices, IN_STOCK_MODELS } from "@/config/catalog";
import { ModelFilter } from "@/components/model-filter";
import { ProductCard } from "@/components/product-card";
import { UnsupportedModels } from "@/components/unsupported-models";
import { productGroups } from "@/lib/storefront";

export const metadata: Metadata = {
  title: "Shop Xperia skins",
  description: "Precision-cut vinyl skins for Sony Xperia: Prototype and the Prototype Glow special edition. Filter by your exact model.",
};

export default function Shop() {
  const groups = productGroups().filter((g) => IN_STOCK_MODELS.includes(g.device.id));
  return (
    <div className="wrap" data-filter-scope style={{ paddingBottom: 112 }}>
      <header className="page-head stack">
        <span className="eyebrow">Shop</span>
        <h1>Skins for your Xperia.</h1>
        <p className="lede">Each skin is cut for one exact model. Pick yours, or browse the lot. Phone not listed? Find it under Currently unsupported below and request it.</p>
      </header>
      <div className="stack" style={{ marginTop: 20 }}>
        <ModelFilter options={devices.filter((d) => IN_STOCK_MODELS.includes(d.id)).map((d) => ({ id: d.id, label: d.short, inStock: true }))} />
        <p className="small muted" data-filter-count aria-live="polite">{groups.length} skins</p>
      </div>
      <div className="cards" style={{ marginTop: 16 }}>
        {groups.map((g, i) => <ProductCard key={g.key} g={g} priority={i < 2} />)}
      </div>
      <UnsupportedModels />
    </div>
  );
}
