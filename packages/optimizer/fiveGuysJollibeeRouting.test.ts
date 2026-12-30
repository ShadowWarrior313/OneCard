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

describe("Five Guys and Jollibee checkout hosts", () => {
  it("maps the live Five Guys and Jollibee checkout hosts to dining", () => {
    assert.equal(categoryForDomain("order.fiveguys.com").merchantId, "five_guys");
    assert.equal(categoryForDomain("order.fiveguys.com").category, "dining");
    assert.equal(categoryForDomain("www.fiveguys.ca").merchantId, "five_guys");
    assert.equal(
      categoryForDomain("fiveguys.order-online.ai").merchantId,
      "five_guys",
    );
    assert.equal(
      categoryForDomain("ca.jollibeefoods.com").merchantId,
      "jollibee",
    );
    assert.equal(categoryForDomain("ca.jollibeefoods.com").category, "dining");
    assert.equal(categoryForDomain("www.jollibeefoods.com").merchantId, "jollibee");
  });

  it("routes an $80 Five Guys order to Simplii over Avion", () => {
    const recommendation = recommend(
      "order.fiveguys.com",
      ["simplii_cashback_visa", "rbc_avion_infinite"],
      80,
    );
    assert.equal(recommendation.merchant.category, "dining");
    assert.equal(recommendation.winner.cardId, "simplii_cashback_visa");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 320);
  });

  it("routes an $80 Jollibee order to Simplii over Avion", () => {
    const recommendation = recommend(
      "ca.jollibeefoods.com",
      ["simplii_cashback_visa", "rbc_avion_infinite"],
      80,
    );
    assert.equal(recommendation.merchant.category, "dining");
    assert.equal(recommendation.winner.cardId, "simplii_cashback_visa");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 320);
  });

  it("scores the default wallet at Cobalt's dining rate for Five Guys", () => {
    const recommendation = recommend(
      "order.fiveguys.com",
      ["amex_cobalt", "amex_gold", "cibc_dividend", "rbc_ion"],
      80,
    );
    assert.equal(recommendation.winner.cardId, "amex_cobalt");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 800);
  });

  it("does not recommend Amex at Jollibee checkout", () => {
    const recommendation = recommend(
      "ca.jollibeefoods.com",
      ["amex_cobalt", "amex_gold", "cibc_dividend", "rbc_ion"],
      80,
    );
    assert.equal(recommendation.merchant.merchantId, "jollibee");
    assert.notEqual(recommendation.winner.cardId, "amex_cobalt");
    assert.notEqual(recommendation.winner.cardId, "amex_gold");
    assert.equal(recommendation.winner.cardId, "rbc_ion");
  });

  it("leaves mapped dining hosts unchanged", () => {
    assert.equal(categoryForDomain("order.swisschalet.com").merchantId, "swiss_chalet");
    assert.equal(categoryForDomain("www.mcdonalds.ca").merchantId, "mcdonalds");
    const swiss = recommend(
      "order.swisschalet.com",
      ["simplii_cashback_visa", "rbc_avion_infinite"],
      80,
    );
    assert.equal(swiss.winner.cardId, "simplii_cashback_visa");
    assert.equal(swiss.winner.estimatedRewardValueCents, 320);
  });
});
