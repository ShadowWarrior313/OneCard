import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getCardsByIds, recommendCard } from "./src/index.ts";

const DEFAULT_WALLET = ["amex_cobalt", "amex_gold", "cibc_dividend", "rbc_ion"];

describe("Save-On-Foods checkout", () => {
  it("pays Cobalt 5x instead of dropping Amex for the default wallet", () => {
    const cards = getCardsByIds(DEFAULT_WALLET);
    const recommendation = recommendCard({
      hostname: "www.saveonfoods.com",
      cards,
      amount: 80,
    });

    assert.ok(recommendation);
    assert.equal(recommendation.merchant.merchantId, "save_on_foods");
    assert.equal(recommendation.merchant.category, "groceries");
    assert.equal(recommendation.winner.cardId, "amex_cobalt");
    assert.equal(recommendation.winner.multiplier, 5);
    assert.equal(recommendation.winner.estimatedRewardValueCents, 800);
    assert.equal(recommendation.runnerUp?.cardId, "rbc_ion");
    assert.equal(recommendation.runnerUp?.estimatedRewardValueCents, 336);
  });

  it("still refuses Amex at Loblaws", () => {
    const cards = getCardsByIds(DEFAULT_WALLET);
    const recommendation = recommendCard({
      hostname: "www.loblaws.ca",
      cards,
      amount: 80,
    });

    assert.ok(recommendation);
    assert.equal(recommendation.merchant.merchantId, "loblaws");
    assert.notEqual(recommendation.winner.cardId, "amex_cobalt");
    assert.notEqual(recommendation.winner.cardId, "amex_gold");
    assert.equal(recommendation.winner.cardId, "rbc_ion");
  });
});
