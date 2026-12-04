import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { categoryForDomain, getCardsByIds, recommendCard } from "./index.ts";

describe("categoryForDomain bell substring", () => {
  it("treats Taco Bell as dining, not a Bell phone bill", () => {
    for (const host of ["tacobell.ca", "www.tacobell.com", "order.tacobell.ca"]) {
      const merchant = categoryForDomain(host);
      assert.equal(merchant.category, "dining", host);
      assert.equal(merchant.merchantId, "taco_bell", host);
    }
  });

  it("still recognizes Bell Canada bill pay", () => {
    for (const host of ["bell.ca", "www.bell.ca", "mybell.ca"]) {
      const merchant = categoryForDomain(host);
      assert.equal(merchant.category, "recurring_bills", host);
      assert.equal(merchant.merchantId, "bell", host);
    }
  });

  it("does not treat Bellagio or Campbell's as Bell telecom", () => {
    const bellagio = categoryForDomain("www.bellagio.com");
    assert.equal(bellagio.category, "travel");
    assert.equal(bellagio.merchantId, "bellagio");

    const campbells = categoryForDomain("www.campbells.com");
    assert.notEqual(campbells.merchantId, "bell");
    assert.notEqual(campbells.category, "recurring_bills");
  });
});

describe("recommendCard Taco Bell", () => {
  it("picks Cobalt over Momentum on an $80 Taco Bell checkout", () => {
    const cards = getCardsByIds(["amex_cobalt", "scotia_momentum"]);
    const recommendation = recommendCard({
      hostname: "www.tacobell.ca",
      cards,
      amount: 80,
    });
    assert.ok(recommendation);
    assert.equal(recommendation.merchant.category, "dining");
    assert.equal(recommendation.decision.selectedCardId, "amex_cobalt");
    // 5× MR at 2¢ = $8.00. Momentum's 4% bill rate must not win.
    assert.equal(recommendation.winner.estimatedRewardValueCents, 800);
  });
});
