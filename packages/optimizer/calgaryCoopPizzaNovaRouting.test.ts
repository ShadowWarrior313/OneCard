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

describe("Calgary Co-op and Pizza Nova checkout hosts", () => {
  it("maps Calgary Co-op grocery hosts and Pizza Nova dining hosts", () => {
    assert.equal(categoryForDomain("www.calgarycoop.com").merchantId, "calgary_coop");
    assert.equal(categoryForDomain("www.calgarycoop.com").category, "groceries");
    assert.equal(
      categoryForDomain("shoponline.calgarycoop.com").merchantId,
      "calgary_coop",
    );
    assert.equal(
      categoryForDomain("shoponline.calgarycoop.com").category,
      "groceries",
    );
    assert.equal(categoryForDomain("www.pizzanova.com").merchantId, "pizza_nova");
    assert.equal(categoryForDomain("www.pizzanova.com").category, "dining");
    assert.equal(categoryForDomain("pizzanova.com").category, "dining");
  });

  it("routes an $80 Calgary Co-op shop to Cobalt's grocery rate", () => {
    const recommendation = recommend(
      "shoponline.calgarycoop.com",
      ["amex_cobalt", "amex_gold", "cibc_dividend", "rbc_ion"],
      80,
    );
    assert.equal(recommendation.merchant.category, "groceries");
    assert.equal(recommendation.winner.cardId, "amex_cobalt");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 800);
  });

  it("routes Calgary Co-op grocery spend to Momentum over Avion", () => {
    const recommendation = recommend(
      "shoponline.calgarycoop.com",
      ["scotia_momentum", "rbc_avion_infinite"],
      80,
    );
    assert.equal(recommendation.winner.cardId, "scotia_momentum");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 320);
  });

  it("routes Pizza Nova dining spend to Simplii over Avion", () => {
    const recommendation = recommend(
      "www.pizzanova.com",
      ["simplii_cashback_visa", "rbc_avion_infinite"],
      80,
    );
    assert.equal(recommendation.merchant.category, "dining");
    assert.equal(recommendation.winner.cardId, "simplii_cashback_visa");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 320);
  });

  it("leaves mapped grocery, pizza, and co-op hosts unchanged", () => {
    assert.equal(categoryForDomain("www.metro.ca").merchantId, "metro");
    assert.equal(categoryForDomain("www.pizzapizza.ca").merchantId, "pizza_pizza");
    assert.equal(categoryForDomain("www.coopatlantic.ca").merchantId, "coop_atlantic");
    const metro = recommend(
      "www.metro.ca",
      ["amex_cobalt", "amex_gold", "cibc_dividend", "rbc_ion"],
      80,
    );
    assert.equal(metro.winner.cardId, "amex_cobalt");
    assert.equal(metro.winner.estimatedRewardValueCents, 800);
  });
});
