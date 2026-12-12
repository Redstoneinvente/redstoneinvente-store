type Item = { grams: number | null; price: number; qty: number };
type Service = { from: number | null; bands?: {maxGrams: number; amount: number | null}[] };

export function parcel(items: Item[]) {
  // Planning only. Each carded skin is estimated at 10 g, plus one 10 g mailer.
  const estimated = items.some(i => !i.grams);
  const grams = items.reduce((g,i) => g + (i.grams || 10) * i.qty, estimated ? 10 : 0);
  const subtotal = items.reduce((n,i) => n + i.price * i.qty, 0);
  return { grams, estimated, subtotal };
}

export function postage(service: Service, grams: number) {
  if (!Number.isFinite(grams) || grams <= 0) return null;
  return service.bands ? service.bands.find(b => grams <= b.maxGrams)?.amount ?? null : service.from;
}
