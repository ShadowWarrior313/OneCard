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

describe("Wild Wing checkout hosts", () => {
  it("maps the live order host to dining", () => {
    assert.equal(categoryForDomain("order.wildwingrestaurants.com").merchantId, "wild_wing");
    assert.equal(categoryForDomain("order.wildwingrestaurants.com").category, "dining");
    assert.equal(categoryForDomain("www.wildwingrestaurants.com").merchantId, "wild_wing");
  });

  it("routes an $80 Wild Wing order to Simplii over Avion", () => {
    const recommendation = recommend(
      "order.wildwingrestaurants.com",
      ["simplii_cashback_visa", "rbc_avion_infinite"],
      80,
    );
    assert.equal(recommendation.merchant.category, "dining");
    assert.equal(recommendation.winner.cardId, "simplii_cashback_visa");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 320);
  });

  it("scores the default wallet at Cobalt's dining rate", () => {
    const recommendation = recommend(
      "order.wildwingrestaurants.com",
      ["amex_cobalt", "amex_gold", "cibc_dividend", "rbc_ion"],
      80,
    );
    assert.equal(recommendation.winner.cardId, "amex_cobalt");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 800);
  });

  it("leaves Swiss Chalet and McDonald's unchanged", () => {
    assert.equal(categoryForDomain("www.swisschalet.com").merchantId, "swiss_chalet");
    assert.equal(categoryForDomain("www.mcdonalds.ca").merchantId, "mcdonalds");
  });
});
