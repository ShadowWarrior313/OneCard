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

describe("ENMAX hosts colliding with the Max streaming rule", () => {
  it("maps ENMAX bill-pay hosts to recurring bills", () => {
    for (const hostname of [
      "enmax.com",
      "www.enmax.com",
      "myaccount.enmax.com",
    ]) {
      assert.equal(categoryForDomain(hostname).merchantId, "enmax", hostname);
      assert.equal(categoryForDomain(hostname).category, "recurring_bills", hostname);
    }
  });

  it("keeps Max and Netflix on streaming", () => {
    assert.equal(categoryForDomain("www.max.com").merchantId, "hbo_max");
    assert.equal(categoryForDomain("www.max.com").category, "streaming");
    assert.equal(categoryForDomain("www.netflix.com").merchantId, "netflix");
    assert.equal(categoryForDomain("www.rogers.com").merchantId, "rogers");
  });

  it("routes an $80 ENMAX bill to Momentum over Avion", () => {
    const recommendation = recommend(
      "myaccount.enmax.com",
      ["scotia_momentum", "rbc_avion_infinite"],
      80,
    );
    assert.equal(recommendation.merchant.category, "recurring_bills");
    assert.equal(recommendation.winner.cardId, "scotia_momentum");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 320);
  });

  it("routes an $80 ENMAX bill to TD Cash Back Infinite over Avion", () => {
    const recommendation = recommend(
      "myaccount.enmax.com",
      ["td_cashback_infinite", "rbc_avion_infinite"],
      80,
    );
    assert.equal(recommendation.winner.cardId, "td_cashback_infinite");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 240);
  });

  it("does not recommend Amex cards for an ENMAX bill", () => {
    const recommendation = recommend(
      "myaccount.enmax.com",
      ["amex_cobalt", "amex_gold", "cibc_dividend", "rbc_ion"],
      80,
    );
    assert.equal(recommendation.winner.cardId, "rbc_ion");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 112);
    assert.deepEqual(
      recommendation.decision.alternatives.map((card) => card.cardId).sort(),
      ["cibc_dividend", "rbc_ion"],
    );
  });

  it("still pays Cobalt's streaming rate on Max", () => {
    const recommendation = recommend(
      "www.max.com",
      ["amex_cobalt", "rbc_ion"],
      80,
    );
    assert.equal(recommendation.merchant.category, "streaming");
    assert.equal(recommendation.winner.cardId, "amex_cobalt");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 480);
  });
});
