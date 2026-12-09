import { devices as all } from "@/config/catalog";
import { policies as pol } from "@/config/store";
import { designsForDevice } from "@/lib/catalog";

export const devices = all.map((d) => ({ id: d.id, designs: designsForDevice(d.id).map((g) => g.id) }));
export const policies = Object.keys(pol);
