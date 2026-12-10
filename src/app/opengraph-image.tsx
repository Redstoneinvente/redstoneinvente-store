import { variants } from "@/config/catalog";
import { ogImage, ogSize } from "@/lib/og";

export const size = ogSize;
export const contentType = "image/png";
export const alt = "Redstoneinvente: precision-cut vinyl skins for Sony Xperia";

export default function Image() {
  return ogImage({
    title: "Precision-cut vinyl skins for Sony Xperia.",
    subtitle: "Prototype, cut for the Xperia 1 VI.",
    device: "xperia-1-vi",
    tones: variants.filter((v) => v.device === "xperia-1-vi" && v.design === "prototype").map((v) => v.tone),
  });
}
