import { z } from "zod";
export const brandProfileSchema = z.object({
  name: z.string().max(100),
  description: z.string().max(300),
  accent: z.string().regex(/^#[a-fA-F0-9]{6}$/),
  source_url: z.url().max(500).nullable(),
  source: z.enum(["manual", "website"]).default("website"),
  observed_at: z.iso.datetime(),
});
function luminance(hex: string) {
  const values = hex
    .slice(1)
    .match(/../g)!
    .map((v) => parseInt(v, 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * values[0] + 0.7152 * values[1] + 0.0722 * values[2];
}
export function accentInk(hex: string) {
  const light = luminance(hex),
    darkContrast = (light + 0.05) / (luminance("#0D0F0E") + 0.05),
    whiteContrast = 1.05 / (light + 0.05);
  if (darkContrast >= 4.5 && darkContrast >= whiteContrast) return "#0D0F0E";
  return whiteContrast >= 4.5 ? "#FFFFFF" : "#000000";
}
