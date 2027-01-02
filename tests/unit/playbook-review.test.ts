import { expect, it } from "vitest";
import { playbookReview } from "../../src/lib/imports/playbook";

it("holds both sides of an overlap, scheduled, hot, suppressed, incomplete and completed rows", () => {
  const row = (id: number) => ({
    id,
    business: "Shop " + id,
    city: "Town",
    phone: "",
    email: null,
    hot: false,
    suppressed: false,
    contactEvents: [],
  });
  const leads = [
    row(1),
    { ...row(2), business: "SHOP-1" },
    { ...row(3), hot: true },
    { ...row(4), suppressed: true },
    row(5),
    { ...row(6), city: "" },
    row(7),
    { ...row(8), phone: "+1 (555) 123-1234" },
  ];
  const review = playbookReview(
    { leads, doneLeads: [row(9)], scheduled: [{ leadId: 5 }] },
    [
      {
        name: "Other",
        location: "Elsewhere",
        phone: "5551231234",
        email: null,
      },
    ],
  );
  expect(review).toMatchObject({
    fileOverlap: 2,
    portalOverlap: 1,
    candidates: 1,
    hold: 8,
    unlinked: 0,
  });
  expect(JSON.stringify(review)).not.toContain("Shop");
});
