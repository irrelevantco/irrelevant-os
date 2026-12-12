import { z } from "zod";
export const brandProfileSchema = z.object({
  name: z.string().max(100),
  description: z.string().max(300),
  accent: z.string().regex(/^#[a-fA-F0-9]{6}$/),
  source_url: z.url().max(500).nullable(),
  source: z.enum(["manual", "website"]).default("website"),
  observed_at: z.iso.datetime(),
});
export function accentInk(hex: string) {
  const c = hex
    .slice(1)
    .match(/../g)
    ?.map((v) => parseInt(v, 16) / 255) ?? [0, 0, 0];
  const l = c.map((v) =>
    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  );
  const light = 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
  return (light + 0.05) / 0.05 >= 1.05 / (light + 0.05) ? "#0D0F0E" : "#FFFFFF";
}
