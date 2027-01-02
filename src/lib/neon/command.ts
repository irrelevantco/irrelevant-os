export const cards = [
  "leads",
  "drafts",
  "follow-ups",
  "content",
  "growth",
  "workflows",
] as const;
export function cardIndex(value: unknown) {
  if (value === "closed") return null;
  return Math.max(
    0,
    cards.findIndex((card) => card === value),
  );
}
export function cardName(index: number | null) {
  return index === null ? "closed" : cards[index];
}
export function stepCard(current: number, delta: number) {
  return (current + delta + cards.length) % cards.length;
}
export function commandURL(index: number | null) {
  return "/portal?view=command&card=" + cardName(index);
}

export const reviewViews = ["playbook", "outreach", "schedule"] as const;
export function reviewIndex(step: unknown) {
  return typeof step === "string" && /^[1-3]$/.test(step)
    ? Number(step) - 1
    : 0;
}
export function reviewURL(step: number) {
  return "/portal?view=workflows&card=workflows&step=" + (step + 1);
}
export function reviewTarget(index: number) {
  return (
    "/portal?view=" + reviewViews[index] + "&card=workflows&step=" + (index + 1)
  );
}
export function reviewReturn(view: string, step: unknown) {
  const index = reviewIndex(step);
  return String(index + 1) === step && reviewViews[index] === view
    ? reviewURL(index)
    : null;
}
