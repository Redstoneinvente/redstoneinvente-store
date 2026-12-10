/**
 * Xperia models we don't make skins for yet. Shown under "Currently
 * unsupported" in the shop, each with a request button. Names only: no
 * outlines or specs are drawn for these, because we haven't measured them.
 * Move a model into src/config/catalog.ts once its artwork and fit are ready.
 */
export type UnsupportedModel = { name: string; series: string };

export const unsupportedModels: UnsupportedModel[] = [
  { series: "Xperia 1", name: "Xperia 1 VII" },
  { series: "Xperia 1", name: "Xperia 1 III" },
  { series: "Xperia 1", name: "Xperia 1 II" },
  { series: "Xperia 1", name: "Xperia 1" },
  { series: "Xperia 5", name: "Xperia 5 V" },
  { series: "Xperia 5", name: "Xperia 5 IV" },
  { series: "Xperia 5", name: "Xperia 5 III" },
  { series: "Xperia 5", name: "Xperia 5 II" },
  { series: "Xperia 5", name: "Xperia 5" },
  { series: "Xperia 10", name: "Xperia 10 VII" },
  { series: "Xperia 10", name: "Xperia 10 VI" },
  { series: "Xperia 10", name: "Xperia 10 V" },
  { series: "Xperia 10", name: "Xperia 10 IV" },
  { series: "Xperia 10", name: "Xperia 10 III" },
  { series: "Xperia 10", name: "Xperia 10 II" },
  { series: "Xperia PRO", name: "Xperia PRO-I" },
  { series: "Xperia PRO", name: "Xperia PRO" },
  { series: "Xperia Ace", name: "Xperia Ace III" },
  { series: "Xperia Ace", name: "Xperia Ace II" },
];
