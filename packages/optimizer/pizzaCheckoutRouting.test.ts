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

describe("Little Caesars, Panago, and Pizza 73 checkout hosts", () => {
  it("maps the live pizza checkout hosts to dining", () => {
    assert.equal(categoryForDomain("littlecaesars.ca").merchantId, "little_caesars");
    assert.equal(categoryForDomain("littlecaesars.ca").category, "dining");
    assert.equal(
      categoryForDomain("order.littlecaesars.ca").merchantId,
      "little_caesars",
    );
    assert.equal(categoryForDomain("order.littlecaesars.ca").category, "dining");
    assert.equal(categoryForDomain("www.panago.com").merchantId, "panago");
    assert.equal(categoryForDomain("www.panago.com").category, "dining");
    assert.equal(categoryForDomain("www.pizza73.com").merchantId, "pizza_73");
    assert.equal(categoryForDomain("www.pizza73.com").category, "dining");
    assert.equal(categoryForDomain("pizza73.com").category, "dining");
  });

  it("routes an $80 Little Caesars order to Simplii over Avion", () => {
    const recommendation = recommend(
      "order.littlecaesars.ca",
      ["simplii_cashback_visa", "rbc_avion_infinite"],
      80,
    );
    assert.equal(recommendation.merchant.category, "dining");
    assert.equal(recommendation.winner.cardId, "simplii_cashback_visa");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 320);
  });

  it("routes an $80 Panago order to Simplii over Avion", () => {
    const recommendation = recommend(
      "www.panago.com",
      ["simplii_cashback_visa", "rbc_avion_infinite"],
      80,
    );
    assert.equal(recommendation.merchant.category, "dining");
    assert.equal(recommendation.winner.cardId, "simplii_cashback_visa");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 320);
  });

  it("routes an $80 Pizza 73 order to Simplii over Avion", () => {
    const recommendation = recommend(
      "www.pizza73.com",
      ["simplii_cashback_visa", "rbc_avion_infinite"],
      80,
    );
    assert.equal(recommendation.merchant.category, "dining");
    assert.equal(recommendation.winner.cardId, "simplii_cashback_visa");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 320);
  });

  it("scores the default wallet at Cobalt's dining rate", () => {
    const recommendation = recommend(
      "order.littlecaesars.ca",
      ["amex_cobalt", "amex_gold", "cibc_dividend", "rbc_ion"],
      80,
    );
    assert.equal(recommendation.winner.cardId, "amex_cobalt");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 800);
  });

  it("leaves mapped pizza hosts unchanged", () => {
    assert.equal(categoryForDomain("www.pizzapizza.ca").merchantId, "pizza_pizza");
    assert.equal(categoryForDomain("www.pizzahut.ca").merchantId, "pizza_hut");
    assert.equal(categoryForDomain("www.dominos.ca").merchantId, "dominos");
    const pizzaPizza = recommend(
      "www.pizzapizza.ca",
      ["simplii_cashback_visa", "rbc_avion_infinite"],
      80,
    );
    assert.equal(pizzaPizza.winner.cardId, "simplii_cashback_visa");
    assert.equal(pizzaPizza.winner.estimatedRewardValueCents, 320);
  });
});
