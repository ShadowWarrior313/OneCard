import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  categoryForDomain,
  getCardsByIds,
  recommendCard,
} from "./src/index.ts";

describe("categoryForDomain", () => {
  it("recognizes Shaw bills and does not treat Shawarma Palace or Shaw Festival as bills", () => {
    for (const host of ["shaw.ca", "www.shaw.ca"]) {
      const merchant = categoryForDomain(host);
      assert.equal(merchant.merchantId, "shaw", host);
      assert.equal(merchant.category, "recurring_bills", host);
    }

    for (const host of [
      "shawarmapalace.ca",
      "www.shawarmapalace.ca",
      "order.shawarmapalace.ca",
      "shawarma-palace.com",
    ]) {
      const merchant = categoryForDomain(host);
      assert.equal(merchant.category, "dining", host);
      assert.equal(merchant.merchantId, "shawarma_palace", host);
    }

    for (const host of ["shawfest.com", "www.shawfest.com", "tickets.shawfest.com"]) {
      const merchant = categoryForDomain(host);
      assert.equal(merchant.category, "entertainment", host);
      assert.notEqual(merchant.merchantId, "shaw", host);
    }
  });

  it("recognizes United Airlines and does not treat United Way donations as flights", () => {
    for (const host of ["united.com", "www.united.com"]) {
      const merchant = categoryForDomain(host);
      assert.equal(merchant.merchantId, "united", host);
      assert.equal(merchant.category, "travel", host);
    }

    for (const host of ["unitedway.ca", "donate.unitedway.ca", "give.unitedway.ca"]) {
      const merchant = categoryForDomain(host);
      assert.equal(merchant.category, "other", host);
      assert.notEqual(merchant.merchantId, "united", host);
    }
  });
});

describe("recommendCard", () => {
  it("routes a Shawarma Palace checkout to Cobalt dining instead of Momentum's bill rate", () => {
    const cards = getCardsByIds(["amex_cobalt", "scotia_momentum"]);
    const result = recommendCard({
      hostname: "order.shawarmapalace.ca",
      cards,
      amount: 80,
    });
    assert.ok(result);
    assert.equal(result.merchant.category, "dining");
    assert.equal(result.winner.cardId, "amex_cobalt");
    assert.equal(result.winner.estimatedRewardValueCents, 800);
    assert.equal(result.runnerUp?.cardId, "scotia_momentum");
  });

  it("routes a Shaw Festival ticket checkout to Cobalt instead of Momentum's bill rate", () => {
    const cards = getCardsByIds(["amex_cobalt", "scotia_momentum"]);
    const result = recommendCard({
      hostname: "tickets.shawfest.com",
      cards,
      amount: 80,
    });
    assert.ok(result);
    assert.equal(result.merchant.category, "entertainment");
    assert.equal(result.winner.cardId, "amex_cobalt");
    assert.equal(result.winner.estimatedRewardValueCents, 160);
    assert.notEqual(result.winner.cardId, "scotia_momentum");
  });

  it("still routes a Shaw bill to Momentum's recurring-bill rate", () => {
    const cards = getCardsByIds(["amex_cobalt", "scotia_momentum"]);
    const result = recommendCard({ hostname: "shaw.ca", cards, amount: 80 });
    assert.ok(result);
    assert.equal(result.merchant.category, "recurring_bills");
    assert.equal(result.winner.cardId, "scotia_momentum");
    assert.equal(result.winner.estimatedRewardValueCents, 320);
  });

  it("does not spend Passport's travel rate on a United Way donation", () => {
    const cards = getCardsByIds(["amex_cobalt", "scotia_passport"]);
    const donation = recommendCard({
      hostname: "donate.unitedway.ca",
      cards,
      amount: 80,
    });
    assert.ok(donation);
    assert.equal(donation.merchant.category, "other");
    assert.equal(donation.winner.cardId, "amex_cobalt");
    assert.equal(donation.winner.estimatedRewardValueCents, 160);

    const flight = recommendCard({ hostname: "united.com", cards, amount: 80 });
    assert.ok(flight);
    assert.equal(flight.merchant.category, "travel");
    assert.equal(flight.winner.cardId, "scotia_passport");
    assert.equal(flight.winner.estimatedRewardValueCents, 240);
  });
});
