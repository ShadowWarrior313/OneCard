import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CardProduct } from "@onecard/shared-types";
import { categoryForDomain, getCardById, recommendCard } from "./src/index.ts";

function cards(...ids: string[]): CardProduct[] {
  return ids.map((id) => {
    const card = getCardById(id);
    assert.ok(card, id);
    return card;
  });
}

function recommend(hostname: string, ids: string[], amount = 80) {
  const result = recommendCard({ hostname, cards: cards(...ids), amount });
  assert.ok(result, hostname);
  return result;
}

describe("Scotiabank Gold American Express checkout routing", () => {
  it("classifies Voilà without stealing neighbouring hosts", () => {
    assert.deepEqual(
      {
        category: categoryForDomain("www.voila.ca").category,
        merchantId: categoryForDomain("www.voila.ca").merchantId,
      },
      { category: "groceries", merchantId: "voila" },
    );
    assert.equal(categoryForDomain("sobeys.com").merchantId, "sobeys");
    assert.equal(categoryForDomain("olacabs.com").merchantId, "ola");
    assert.equal(categoryForDomain("ubereats.com").merchantId, "uber_eats");
    assert.equal(categoryForDomain("www.netflix.com").merchantId, "netflix");
  });

  it("pays 6× at Sobeys and Voilà instead of Momentum's 4%", () => {
    for (const host of ["www.sobeys.com", "voila.ca", "www.foodland.ca"]) {
      const result = recommend(host, ["scotia_gold_amex", "scotia_momentum"]);
      assert.equal(result.winner.cardId, "scotia_gold_amex", host);
      assert.equal(result.winner.estimatedRewardValueCents, 480, host);
    }
  });

  it("pays 5× at Metro instead of Avion's base rate", () => {
    const result = recommend("www.metro.ca", ["scotia_gold_amex", "rbc_avion_infinite"]);
    assert.equal(result.winner.cardId, "scotia_gold_amex");
    assert.equal(result.winner.estimatedRewardValueCents, 400);
  });

  it("leaves an Uber ride with Cobalt", () => {
    const result = recommend("www.uber.com", ["scotia_gold_amex", "amex_cobalt"]);
    assert.equal(result.winner.cardId, "amex_cobalt");
    assert.equal(result.winner.estimatedRewardValueCents, 160);
  });

  it("pays 3× at Netflix but still loses to Cobalt's 3×", () => {
    const result = recommend("www.netflix.com", [
      "scotia_gold_amex",
      "amex_cobalt",
      "rbc_avion_infinite",
    ]);
    assert.equal(result.winner.cardId, "amex_cobalt");
    assert.equal(result.winner.estimatedRewardValueCents, 480);
    const withoutCobalt = recommend("www.netflix.com", [
      "scotia_gold_amex",
      "rbc_avion_infinite",
    ]);
    assert.equal(withoutCobalt.winner.cardId, "scotia_gold_amex");
    assert.equal(withoutCobalt.winner.estimatedRewardValueCents, 240);
  });

  it("keeps Uber Eats on the dining rate so Cobalt still wins", () => {
    const result = recommend("www.ubereats.com", ["scotia_gold_amex", "amex_cobalt"]);
    assert.equal(result.merchant.category, "dining");
    assert.equal(result.winner.cardId, "amex_cobalt");
    assert.equal(result.winner.estimatedRewardValueCents, 800);
  });

  it("pays 5× at Cineplex instead of Cobalt's base rate", () => {
    const result = recommend("www.cineplex.com", ["scotia_gold_amex", "amex_cobalt"]);
    assert.equal(result.winner.cardId, "scotia_gold_amex");
    assert.equal(result.winner.estimatedRewardValueCents, 400);
  });

  it("leaves a general Amazon checkout on Avion", () => {
    const result = recommend("www.amazon.ca", ["scotia_gold_amex", "rbc_avion_infinite"]);
    assert.equal(result.winner.cardId, "rbc_avion_infinite");
    assert.equal(result.winner.estimatedRewardValueCents, 112);
  });
});
