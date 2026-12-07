import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { routeTransaction } from "@onecard/rewards-engine";
import type { CardProduct, CategoryUsage, RewardCategory } from "@onecard/shared-types";
import { applyCardRewards } from "./cardRewards.ts";

function product(cardId: string, issuer: string, displayName: string): CardProduct {
  return applyCardRewards({ cardId, issuer, displayName });
}

const gold = product(
  "scotia_gold_amex",
  "Scotiabank",
  "Scotiabank Gold American Express Card",
);
const avion = product("rbc_avion_infinite", "RBC", "RBC Avion Visa Infinite Card");
const momentum = product(
  "scotia_momentum",
  "Scotiabank",
  "Scotia Momentum Visa Infinite Card",
);
const cobalt = product("amex_cobalt", "American Express", "American Express Cobalt Card");

function route(input: {
  merchantName: string;
  merchantId?: string;
  mcc: string;
  category: RewardCategory;
  cards: CardProduct[];
  usage?: CategoryUsage[];
  amount?: number;
}) {
  return routeTransaction({
    mode: "virtual_provisioning",
    transaction: {
      amount: input.amount ?? 80,
      merchantName: input.merchantName,
      merchantId: input.merchantId,
      mcc: input.mcc,
      category: input.category,
    },
    portfolio: {
      cards: input.cards,
      usage: input.usage ?? [],
      preferences: { preferCashback: false },
    },
  });
}

describe("Scotiabank Gold American Express earn grid", () => {
  it("keeps the accelerated earn on one $50,000 annual pool", () => {
    assert.equal(
      gold.rewards.some((rule) => rule.capMonthly != null),
      false,
    );
    const dining = gold.rewards.find((rule) => rule.category === "dining");
    assert.equal(dining?.multiplier, 5);
    assert.equal(dining?.capAnnual, 50000);
    assert.equal(dining?.sharedCapGroup, "scotia_gold_amex_accelerated");
    const empire = gold.rewards.find((rule) => rule.multiplier === 6);
    assert.deepEqual(empire?.merchantIds, [
      "sobeys",
      "freshco",
      "iga",
      "safeway",
      "foodland",
      "thrifty_foods",
      "voila",
    ]);
  });

  it("picks Gold over Momentum and Avion for an $80 Metro trip", () => {
    const decision = route({
      merchantName: "Metro",
      merchantId: "metro",
      mcc: "5411",
      category: "groceries",
      cards: [gold, momentum, avion],
    });
    assert.equal(decision.selectedCardId, "scotia_gold_amex");
    // 5 Scene+ points at 1¢ = $4.00. Momentum 4% is $3.20. Avion base is $1.12.
    assert.equal(decision.estimatedRewardValueCents, 400);
  });

  it("picks Gold over Momentum for an $80 Sobeys trip", () => {
    const decision = route({
      merchantName: "Sobeys",
      merchantId: "sobeys",
      mcc: "5411",
      category: "groceries",
      cards: [gold, momentum],
    });
    assert.equal(decision.selectedCardId, "scotia_gold_amex");
    // 6 Scene+ points at 1¢ = $4.80. Momentum 4% is $3.20.
    assert.equal(decision.estimatedRewardValueCents, 480);
  });

  it("picks Gold over Momentum for an $80 Voilà order", () => {
    const decision = route({
      merchantName: "Voilà",
      merchantId: "voila",
      mcc: "5411",
      category: "groceries",
      cards: [gold, momentum, avion],
    });
    assert.equal(decision.selectedCardId, "scotia_gold_amex");
    assert.equal(decision.estimatedRewardValueCents, 480);
  });

  it("still lets Cobalt win Metro groceries", () => {
    const decision = route({
      merchantName: "Metro",
      merchantId: "metro",
      mcc: "5411",
      category: "groceries",
      cards: [gold, cobalt],
    });
    assert.equal(decision.selectedCardId, "amex_cobalt");
    assert.equal(decision.estimatedRewardValueCents, 800);
  });

  it("does not take an Uber ride from Cobalt", () => {
    const decision = route({
      merchantName: "Uber",
      merchantId: "uber",
      mcc: "4121",
      category: "other",
      cards: [gold, cobalt],
    });
    // Cobalt's catalog base is 2¢. Its issuer 2× rideshare rate is not in this
    // grid, so a 3× transit rule here would recommend the worse card.
    assert.equal(decision.selectedCardId, "amex_cobalt");
    assert.equal(decision.estimatedRewardValueCents, 160);
  });

  it("keeps Cobalt ahead of Gold on Netflix and at Tim Hortons", () => {
    const netflix = route({
      merchantName: "Netflix",
      merchantId: "netflix",
      mcc: "5815",
      category: "streaming",
      cards: [gold, cobalt, avion],
    });
    assert.equal(netflix.selectedCardId, "amex_cobalt");
    assert.equal(netflix.estimatedRewardValueCents, 480);

    const dining = route({
      merchantName: "Tim Hortons",
      merchantId: "tim_hortons",
      mcc: "5814",
      category: "dining",
      cards: [gold, cobalt],
    });
    assert.equal(dining.selectedCardId, "amex_cobalt");
    assert.equal(dining.estimatedRewardValueCents, 800);
  });

  it("picks Gold at Cineplex ahead of Cobalt's base rate", () => {
    const decision = route({
      merchantName: "Cineplex",
      merchantId: "cineplex",
      mcc: "7832",
      category: "other",
      cards: [gold, cobalt],
    });
    assert.equal(decision.selectedCardId, "scotia_gold_amex");
    assert.equal(decision.estimatedRewardValueCents, 400);
  });

  it("keeps the 5× dining rate after $200 of dining spend", () => {
    const decision = route({
      merchantName: "Tim Hortons",
      merchantId: "tim_hortons",
      mcc: "5814",
      category: "dining",
      cards: [gold, avion],
      usage: [
        {
          cardId: "scotia_gold_amex",
          category: "dining",
          spendThisPeriod: 200,
          sharedCapGroup: "scotia_gold_amex_accelerated",
        },
      ],
    });
    assert.equal(decision.selectedCardId, "scotia_gold_amex");
    assert.equal(decision.estimatedRewardValueCents, 400);
  });

  it("drops to the base rate after $50,000 of accelerated spend", () => {
    const decision = route({
      merchantName: "Tim Hortons",
      merchantId: "tim_hortons",
      mcc: "5814",
      category: "dining",
      cards: [gold, avion],
      usage: [
        {
          cardId: "scotia_gold_amex",
          category: "dining",
          spendThisPeriod: 50000,
          sharedCapGroup: "scotia_gold_amex_accelerated",
        },
      ],
    });
    assert.equal(decision.selectedCardId, "rbc_avion_infinite");
    // Avion dining is 1.25× at 1.4¢ = $1.40. Gold base is 1× at 1¢ = $0.80.
    assert.equal(decision.estimatedRewardValueCents, 140);
  });

  it("does not treat a general Amazon purchase as accelerated", () => {
    const decision = route({
      merchantName: "Amazon",
      merchantId: "amazon",
      mcc: "5399",
      category: "other",
      cards: [gold, avion],
    });
    assert.equal(decision.selectedCardId, "rbc_avion_infinite");
    assert.equal(decision.estimatedRewardValueCents, 112);
  });
});
