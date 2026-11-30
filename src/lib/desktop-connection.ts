import { z } from "zod";

// A portable connection contains a public key, never a session or privileged key.
export const desktopConnectionSchema = z
  .object({
    mode: z.literal("bundled"),
    supabaseUrl: z.url().refine((value) => {
      const url = new URL(value);
      return (
        !url.username &&
        !url.password &&
        url.pathname === "/" &&
        !url.search &&
        !url.hash &&
        (url.protocol === "https:" ||
          (url.protocol === "http:" &&
            ["127.0.0.1", "localhost"].includes(url.hostname)))
      );
    }),
    publishableKey: z
      .string()
      .min(20)
      .max(3000)
      .refine((key) => {
        if (key.startsWith("sb_publishable_")) return true;
        try {
          return (
            JSON.parse(
              Buffer.from(key.split(".")[1] || "", "base64url").toString(),
            ).role === "anon"
          );
        } catch {
          return false;
        }
      }, "Only publishable/anon keys may be exported."),
    operatorEmail: z.email().max(254),
  })
  .strict();

export function desktopConnectionFile(
  url: string | undefined,
  key: string | undefined,
  email: string | undefined,
) {
  const connection = desktopConnectionSchema.parse({
    mode: "bundled",
    supabaseUrl: url,
    publishableKey: key,
    operatorEmail: email,
  });
  return { format: "irrelevant-desktop-connection", version: 1, connection };
}
