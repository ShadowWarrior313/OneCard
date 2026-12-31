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

describe("Quesada and Edo Japan checkout hosts", () => {
  it("maps the live Quesada and Edo Japan checkout hosts to dining", () => {
    assert.equal(categoryForDomain("orders.quesada.ca").merchantId, "quesada");
    assert.equal(categoryForDomain("orders.quesada.ca").category, "dining");
    assert.equal(categoryForDomain("quesada.ca").merchantId, "quesada");
    assert.equal(categoryForDomain("order.edojapan.com").merchantId, "edo_japan");
    assert.equal(categoryForDomain("order.edojapan.com").category, "dining");
    assert.equal(categoryForDomain("www.edojapan.com").merchantId, "edo_japan");
  });

  it("routes an $80 Quesada order to Simplii over Avion", () => {
    const recommendation = recommend(
      "orders.quesada.ca",
      ["simplii_cashback_visa", "rbc_avion_infinite"],
      80,
    );
    assert.equal(recommendation.merchant.category, "dining");
    assert.equal(recommendation.winner.cardId, "simplii_cashback_visa");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 320);
  });

  it("routes an $80 Edo Japan order to Simplii over Avion", () => {
    const recommendation = recommend(
      "order.edojapan.com",
      ["simplii_cashback_visa", "rbc_avion_infinite"],
      80,
    );
    assert.equal(recommendation.merchant.category, "dining");
    assert.equal(recommendation.winner.cardId, "simplii_cashback_visa");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 320);
  });

  it("scores the default wallet at Cobalt's dining rate for Quesada", () => {
    const recommendation = recommend(
      "orders.quesada.ca",
      ["amex_cobalt", "amex_gold", "cibc_dividend", "rbc_ion"],
      80,
    );
    assert.equal(recommendation.winner.cardId, "amex_cobalt");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 800);
  });

  it("scores the default wallet at Cobalt's dining rate for Edo Japan", () => {
    const recommendation = recommend(
      "order.edojapan.com",
      ["amex_cobalt", "amex_gold", "cibc_dividend", "rbc_ion"],
      80,
    );
    assert.equal(recommendation.winner.cardId, "amex_cobalt");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 800);
  });

  it("leaves mapped dining hosts unchanged", () => {
    assert.equal(categoryForDomain("www.swisschalet.com").merchantId, "swiss_chalet");
    assert.equal(categoryForDomain("www.mcdonalds.ca").merchantId, "mcdonalds");
    const swiss = recommend(
      "www.swisschalet.com",
      ["simplii_cashback_visa", "rbc_avion_infinite"],
      80,
    );
    assert.equal(swiss.winner.cardId, "simplii_cashback_visa");
    assert.equal(swiss.winner.estimatedRewardValueCents, 320);
  });
});
