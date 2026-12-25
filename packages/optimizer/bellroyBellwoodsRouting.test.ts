import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  categoryForDomain,
  getCardsByIds,
  recommendCard,
} from "./src/index.ts";

const wallet = getCardsByIds(["amex_cobalt", "scotia_momentum"]);

describe("Bellroy and Bellwoods hostname routing", () => {
  it("does not treat Bellroy checkout hosts as Bell bills", () => {
    for (const host of ["bellroy.com", "www.bellroy.com", "cart.bellroy.com"]) {
      const merchant = categoryForDomain(host);
      assert.equal(merchant.merchantId, "bellroy", host);
      assert.equal(merchant.category, "clothing", host);
    }
  });

  it("does not treat Bellwoods checkout hosts as Bell bills", () => {
    for (const host of [
      "bellwoodsbrewery.com",
      "www.bellwoodsbrewery.com",
      "bellwoods.beer",
    ]) {
      const merchant = categoryForDomain(host);
      assert.equal(merchant.merchantId, "bellwoods", host);
      assert.equal(merchant.category, "retail", host);
    }
  });

  it("still treats bell.ca as a Bell bill", () => {
    const merchant = categoryForDomain("www.bell.ca");
    assert.equal(merchant.merchantId, "bell");
    assert.equal(merchant.category, "recurring_bills");
  });

  it("recommends Cobalt over Momentum on an $80 Bellroy checkout", () => {
    const recommendation = recommendCard({
      hostname: "bellroy.com",
      cards: wallet,
      amount: 80,
    });
    assert.ok(recommendation);
    assert.equal(recommendation.merchant.category, "clothing");
    assert.equal(recommendation.winner.cardId, "amex_cobalt");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 160);
    assert.equal(recommendation.runnerUp?.cardId, "scotia_momentum");
    assert.equal(recommendation.runnerUp?.estimatedRewardValueCents, 80);
  });

  it("recommends Cobalt over Momentum on an $80 Bellwoods checkout", () => {
    const recommendation = recommendCard({
      hostname: "bellwoodsbrewery.com",
      cards: wallet,
      amount: 80,
    });
    assert.ok(recommendation);
    assert.equal(recommendation.merchant.category, "retail");
    assert.equal(recommendation.winner.cardId, "amex_cobalt");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 160);
    assert.equal(recommendation.runnerUp?.cardId, "scotia_momentum");
    assert.equal(recommendation.runnerUp?.estimatedRewardValueCents, 80);
  });

  it("still recommends Momentum for an $80 Bell bill", () => {
    const recommendation = recommendCard({
      hostname: "bell.ca",
      cards: wallet,
      amount: 80,
    });
    assert.ok(recommendation);
    assert.equal(recommendation.merchant.category, "recurring_bills");
    assert.equal(recommendation.winner.cardId, "scotia_momentum");
    assert.equal(recommendation.winner.estimatedRewardValueCents, 320);
  });
});
