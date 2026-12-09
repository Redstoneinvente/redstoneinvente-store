import { variants } from "@/config/catalog";
import { getDevice, getDesign } from "@/lib/catalog";
import { stockLevels } from "@/lib/inventory";
import { productionBlockers } from "@/lib/sellability";
import { updateStock } from "../actions";

export default async function Stock({ searchParams }: PageProps<"/admin/stock">) {
  const s = stockLevels();
  const saved = (await searchParams).saved;
  return (
    <form action={updateStock} className="stack-l">
      <h1 style={{ fontSize: 32 }}>Stock</h1>
      {saved && <p className="alert alert-ok">Stock saved.</p>}
      <p className="muted small">“On hand” is what you physically have. “Held” is reserved by shoppers at the payment page and is released automatically if they don’t pay. Prices and launch status are set in src/config/catalog.ts.</p>
      <div className="table-wrap">
        <table className="t">
          <thead><tr><th>SKU</th><th>Phone model</th><th>Design</th><th className="num">On hand</th><th className="num">Held</th><th className="num">Available</th><th>Production status</th></tr></thead>
          <tbody>
            {variants.map((v) => {
              const b = productionBlockers(v);
              return (
                <tr key={v.sku}>
                  <td className="mono">{v.sku}</td>
                  <td>{getDevice(v.device)!.name}</td>
                  <td>{getDesign(v.design)!.name} — {v.colorwayName}</td>
                  <td className="num"><input aria-label={`On hand for ${v.sku}`} name={`stock:${v.sku}`} type="number" min={0} step={1} defaultValue={s[v.sku]?.onHand ?? 0} className="input" style={{ width: 96, minHeight: 40, textAlign: "right" }} /></td>
                  <td className="num">{s[v.sku]?.reserved ?? 0}</td>
                  <td className="num">{s[v.sku]?.available ?? 0}</td>
                  <td className="small">{b.length ? <span className="muted">Not on sale: {b.join("; ")}</span> : <span className="tag tag-ok">Ready</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div><button className="btn">Save stock</button></div>
    </form>
  );
}
