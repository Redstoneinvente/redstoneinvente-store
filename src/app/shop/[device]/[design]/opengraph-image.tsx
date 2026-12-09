import { getDesign, getDevice, variantsFor } from "@/lib/catalog";
import { ogImage, ogSize } from "@/lib/og";

export const size = ogSize;
export const contentType = "image/png";
export const alt = "Redstoneinvente Xperia skin";

export default async function Image({ params }: { params: Promise<{ device: string; design: string }> }) {
  const { device, design } = await params;
  const d = getDevice(device);
  const g = getDesign(design);
  if (!d || !g) return ogImage({ title: "Xperia skins", subtitle: "Redstoneinvente", device: "xperia-1-vi", tones: ["#1E1E1F"] });
  return ogImage({
    title: `${g.name} skin for ${d.short}`,
    subtitle: `Cut for the ${d.name} only.`,
    device: d.art,
    tones: variantsFor(d.id, g.id).slice(0, 3).map((v) => v.tone),
  });
}
