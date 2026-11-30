import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isCardAcceptedAtMerchant, routeTransaction } from "@onecard/rewards-engine";
import {
  categoryForDomain,
  getCardById as optimizerCard,
  recommendCard,
} from "../../../../packages/optimizer/src/index";
import { getCardById } from "./cards";
import { AMEX_GROCERY_EXCLUSIONS, PC_GROCERY_MERCHANTS } from "./merchantPartners";

const FOOD_BASICS = {
  amount: 80,
  merchantName: "Food Basics",
  mcc: "5411",
  merchantId: "food_basics",
  category: "groceries" as const,
};

function card(id: string) {
  const found = getCardById(id);
  assert.ok(found, `missing catalog card ${id}`);
  return found;
}

describe("Food Basics routing", () => {
  it("does not treat Food Basics as a Loblaw or Amex-excluded grocer", () => {
    assert.equal(
      (PC_GROCERY_MERCHANTS as readonly string[]).includes("food_basics"),
      false,
    );
    assert.equal(
      (AMEX_GROCERY_EXCLUSIONS as readonly string[]).includes("food_basics"),
      false,
    );
    assert.equal(PC_GROCERY_MERCHANTS.includes("loblaws"), true);
    assert.equal(AMEX_GROCERY_EXCLUSIONS.includes("loblaws"), true);

    const cobalt = card("amex_cobalt");
    const pc = card("pc_world_elite_mc");
    assert.equal(isCardAcceptedAtMerchant(cobalt, "food_basics"), true);
    assert.equal(isCardAcceptedAtMerchant(cobalt, "loblaws"), false);
    assert.equal(
      cobalt.rewards.some((rule) => rule.excludedMerchantIds?.includes("food_basics")),
      false,
    );
    assert.equal(
      pc.rewards.some((rule) => rule.merchantIds?.includes("food_basics")),
      false,
    );
    assert.equal(
      pc.rewards.some((rule) => rule.merchantIds?.includes("loblaws")),
      true,
    );
  });

  it("routes an $80 Food Basics trip to Cobalt instead of PC World Elite", () => {
    const cobalt = card("amex_cobalt");
    const pc = card("pc_world_elite_mc");
    const momentum = card("scotia_momentum");
    const decision = routeTransaction({
      mode: "network_dependent",
      transaction: FOOD_BASICS,
      portfolio: {
        cards: [pc, momentum, cobalt],
        usage: [],
        preferences: { preferCashback: false },
      },
    });

    // Cobalt 5× at 2¢ is $8. PC's Loblaw bonus does not apply, so it earns 1% ($0.80).
    // Momentum's 4% grocery rate is $3.20.
    assert.equal(decision.selectedCardId, "amex_cobalt");
    assert.equal(decision.multiplier, 5);
    assert.equal(decision.estimatedRewardValueCents, 800);
  });

  it("routes Food Basics to Momentum when the wallet has no Amex", () => {
    const decision = routeTransaction({
      mode: "network_dependent",
      transaction: FOOD_BASICS,
      portfolio: {
        cards: [card("pc_world_elite_mc"), card("scotia_momentum")],
        usage: [],
        preferences: { preferCashback: false },
      },
    });

    assert.equal(decision.selectedCardId, "scotia_momentum");
    assert.equal(decision.multiplier, 4);
    assert.equal(decision.estimatedRewardValueCents, 320);
  });

  it("still pays the PC Optimum grocery rate at Loblaws, where Amex is not accepted", () => {
    const decision = routeTransaction({
      mode: "network_dependent",
      transaction: {
        amount: 80,
        merchantName: "Loblaws",
        mcc: "5411",
        merchantId: "loblaws",
        category: "groceries",
      },
      portfolio: {
        cards: [card("pc_world_elite_mc"), card("scotia_momentum"), card("amex_cobalt")],
        usage: [],
        preferences: { preferCashback: false },
      },
    });

    assert.equal(decision.selectedCardId, "pc_world_elite_mc");
    assert.equal(decision.multiplier, 4.5);
    assert.equal(decision.estimatedRewardValueCents, 360);
  });

  it("classifies foodbasics.ca as Food Basics and recommends Cobalt", () => {
    assert.deepEqual(categoryForDomain("www.foodbasics.ca").merchantId, "food_basics");
    const cobalt = optimizerCard("amex_cobalt");
    const pc = optimizerCard("pc_world_elite_mc");
    const momentum = optimizerCard("scotia_momentum");
    assert.ok(cobalt && pc && momentum);

    const recommendation = recommendCard({
      hostname: "www.foodbasics.ca",
      amount: 80,
      cards: [pc, momentum, cobalt],
    });
    assert.equal(recommendation?.decision.selectedCardId, "amex_cobalt");
    assert.equal(recommendation?.decision.estimatedRewardValueCents, 800);

    const withoutAmex = recommendCard({
      hostname: "www.foodbasics.ca",
      amount: 80,
      cards: [pc, momentum],
    });
    assert.equal(withoutAmex?.decision.selectedCardId, "scotia_momentum");
    assert.equal(withoutAmex?.decision.estimatedRewardValueCents, 320);
  });
});
