import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  categoryForDomain,
  getCardsByIds,
  recommendCard,
} from "./src/index.ts";

function recommend(hostname: string, cardIds: string[], amount: number) {
  const recommendation = recommendCard({
    hostname,
    cards: getCardsByIds(cardIds),
    amount,
  });
  assert.ok(recommendation, `expected a recommendation for ${hostname}`);
  return recommendation;
}

describe("unmapped Canadian checkout hosts", () => {
  it("maps T&T, Farm Boy, and Crave checkout hosts", () => {
    assert.equal(categoryForDomain("www.tntsupermarket.com").merchantId, "t_and_t");
    assert.equal(categoryForDomain("www.tntsupermarket.com").category, "groceries");
    assert.equal(categoryForDomain("www.farmboy.ca").merchantId, "farm_boy");
    assert.equal(categoryForDomain("www.farmboy.ca").category, "groceries");
    assert.equal(categoryForDomain("www.crave.ca").merchantId, "crave");
    assert.equal(categoryForDomain("account.crave.ca").category, "streaming");
    assert.equal(categoryForDomain("www.cravetv.ca").merchantId, "crave");
  });

  it("does not recommend declined Amex cards at T&T", () => {
    const recommendation = recommend(
      "www.tntsupermarket.com",
      ["amex_cobalt", "amex_gold", "cibc_dividend", "rbc_ion"],
      80,
    );
    assert.equal(recommendation.winner.cardId, "rbc_ion");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 336);
    assert.equal(
      recommendation.decision.alternatives.some((card) => card.cardId === "amex_cobalt"),
      false,
    );
  });

  it("routes Farm Boy grocery spend to Simplii over Avion", () => {
    const recommendation = recommend(
      "www.farmboy.ca",
      ["simplii_cashback_visa", "rbc_avion_infinite"],
      80,
    );
    assert.equal(recommendation.merchant.category, "groceries");
    assert.equal(recommendation.winner.cardId, "simplii_cashback_visa");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 160);
  });

  it("routes Crave streaming spend to Ion over Gold", () => {
    const recommendation = recommend(
      "www.crave.ca",
      ["rbc_ion", "amex_gold"],
      20,
    );
    assert.equal(recommendation.merchant.category, "streaming");
    assert.equal(recommendation.winner.cardId, "rbc_ion");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 84);
  });

  it("leaves mapped grocery, dining, and streaming hosts unchanged", () => {
    assert.equal(categoryForDomain("www.metro.ca").merchantId, "metro");
    assert.equal(categoryForDomain("www.mcdonalds.ca").merchantId, "mcdonalds");
    assert.equal(categoryForDomain("www.netflix.com").merchantId, "netflix");
    const metro = recommend(
      "www.metro.ca",
      ["amex_cobalt", "amex_gold", "cibc_dividend", "rbc_ion"],
      80,
    );
    assert.equal(metro.winner.cardId, "amex_cobalt");
  });
});
