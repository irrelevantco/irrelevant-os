import { load } from "cheerio";
import { brandProfileSchema } from "./brand";
export function extractBrandProfile(html: string, url: string) {
  const $ = load(html);
  const name = (
    $("meta[property='og:site_name']").attr("content") ||
    $("title").first().text()
  )
    .trim()
    .slice(0, 100);
  const description = (
    $("meta[name='description']").attr("content") ||
    $("meta[property='og:description']").attr("content") ||
    ""
  )
    .trim()
    .slice(0, 300);
  const theme = $("meta[name='theme-color']").attr("content")?.trim();
  const accent = theme && /^#[a-fA-F0-9]{6}$/.test(theme) ? theme : "#D4F34A";
  const socials = [
    ...new Set(
      $("a[href]")
        .toArray()
        .flatMap((el) => {
          try {
            const u = new URL($(el).attr("href")!, url);
            return u.protocol === "https:" &&
              !u.username &&
              !u.password &&
              /^(www\.)?(instagram\.com|facebook\.com|linkedin\.com|youtube\.com|tiktok\.com|x\.com)$/.test(
                u.hostname,
              )
              ? [u.href.slice(0, 500)]
              : [];
          } catch {
            return [];
          }
        }),
    ),
  ].slice(0, 5);
  return {
    brand: brandProfileSchema.parse({
      name,
      description,
      accent,
      source_url: url,
      observed_at: new Date().toISOString(),
    }),
    socials,
  };
}
