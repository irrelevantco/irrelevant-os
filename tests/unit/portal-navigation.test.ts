import { it, expect } from "vitest";
import {
  cards,
  cardIndex,
  cardName,
  stepCard,
  commandURL,
  reviewURL,
  reviewIndex,
  reviewReturn,
  reviewViews,
  reviewTarget,
} from "../../src/lib/neon/command";
it("round trips each Command card and its collapsed state through a fixed portal path", () => {
  for (const index of [...cards.keys(), null]) {
    const url = new URL(commandURL(index), "https://example.invalid");
    expect(url.pathname).toBe("/portal");
    expect(cardIndex(url.searchParams.get("card"))).toBe(index);
  }
  expect(cardIndex("https://example.invalid")).toBe(0);
  expect(cardName(5)).toBe("workflows");
});
it("wraps in both directions with no restart or dead end", () => {
  for (const i of cards.keys()) {
    expect(stepCard(stepCard(i, 1), -1)).toBe(i);
    expect(stepCard(stepCard(i, -1), 1)).toBe(i);
  }
  expect(stepCard(0, -1)).toBe(5);
  expect(stepCard(5, 1)).toBe(0);
});
it("keeps the daily review step only on its matching destination", () => {
  for (const [i, view] of reviewViews.entries()) {
    const params = new URLSearchParams(reviewTarget(i).split("?")[1]);
    expect(params.get("view")).toBe(view);
    expect(reviewIndex(params.get("step"))).toBe(i);
    expect(reviewReturn(view, params.get("step"))).toBe(reviewURL(i));
    expect(reviewReturn("settings", params.get("step"))).toBeNull();
  }
  expect(reviewReturn("playbook", "-1")).toBeNull();
});
