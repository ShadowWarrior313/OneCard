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

describe("Thai Express, Mucho Burrito, BarBurrito, and White Spot checkout hosts", () => {
  it("maps the live checkout hosts to dining", () => {
    assert.equal(categoryForDomain("orders.thaiexpress.ca").merchantId, "thai_express");
    assert.equal(categoryForDomain("orders.thaiexpress.ca").category, "dining");
    assert.equal(categoryForDomain("thaiexpress.ca").merchantId, "thai_express");
    assert.equal(categoryForDomain("orders.muchoburrito.com").merchantId, "mucho_burrito");
    assert.equal(categoryForDomain("orders.muchoburrito.com").category, "dining");
    assert.equal(categoryForDomain("muchoburrito.com").merchantId, "mucho_burrito");
    assert.equal(categoryForDomain("barburrito.givex.com").merchantId, "barburrito");
    assert.equal(categoryForDomain("barburrito.givex.com").category, "dining");
    assert.equal(categoryForDomain("www.barburrito.ca").merchantId, "barburrito");
    assert.equal(categoryForDomain("whitespot.xdineapp.com").merchantId, "white_spot");
    assert.equal(categoryForDomain("whitespot.xdineapp.com").category, "dining");
    assert.equal(categoryForDomain("www.whitespot.ca").merchantId, "white_spot");
  });

  it("routes an $80 Thai Express order to Simplii over Avion", () => {
    const recommendation = recommend(
      "orders.thaiexpress.ca",
      ["simplii_cashback_visa", "rbc_avion_infinite"],
      80,
    );
    assert.equal(recommendation.merchant.category, "dining");
    assert.equal(recommendation.winner.cardId, "simplii_cashback_visa");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 320);
  });

  it("routes an $80 Mucho Burrito order to Simplii over Avion", () => {
    const recommendation = recommend(
      "orders.muchoburrito.com",
      ["simplii_cashback_visa", "rbc_avion_infinite"],
      80,
    );
    assert.equal(recommendation.merchant.category, "dining");
    assert.equal(recommendation.winner.cardId, "simplii_cashback_visa");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 320);
  });

  it("routes an $80 BarBurrito order to Simplii over Avion", () => {
    const recommendation = recommend(
      "barburrito.givex.com",
      ["simplii_cashback_visa", "rbc_avion_infinite"],
      80,
    );
    assert.equal(recommendation.merchant.category, "dining");
    assert.equal(recommendation.winner.cardId, "simplii_cashback_visa");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 320);
  });

  it("routes an $80 White Spot order to Simplii over Avion", () => {
    const recommendation = recommend(
      "whitespot.xdineapp.com",
      ["simplii_cashback_visa", "rbc_avion_infinite"],
      80,
    );
    assert.equal(recommendation.merchant.category, "dining");
    assert.equal(recommendation.winner.cardId, "simplii_cashback_visa");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 320);
  });

  it("scores the default wallet at Cobalt's dining rate on these hosts", () => {
    for (const hostname of [
      "orders.thaiexpress.ca",
      "orders.muchoburrito.com",
      "barburrito.givex.com",
      "whitespot.xdineapp.com",
    ]) {
      const recommendation = recommend(
        hostname,
        ["amex_cobalt", "amex_gold", "cibc_dividend", "rbc_ion"],
        80,
      );
      assert.equal(recommendation.winner.cardId, "amex_cobalt");
      assert.equal(recommendation.winner.estimatedRewardValueCents, 800);
    }
  });

  it("leaves mapped dining hosts and the shared UEAT payment host unchanged", () => {
    assert.equal(categoryForDomain("www.swisschalet.com").merchantId, "swiss_chalet");
    assert.equal(categoryForDomain("www.mcdonalds.ca").merchantId, "mcdonalds");
    assert.equal(categoryForDomain("payment.ueat.io").category, "other");
    const swiss = recommend(
      "www.swisschalet.com",
      ["simplii_cashback_visa", "rbc_avion_infinite"],
      80,
    );
    assert.equal(swiss.winner.cardId, "simplii_cashback_visa");
    assert.equal(swiss.winner.estimatedRewardValueCents, 320);
  });
});
